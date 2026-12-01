import { logger } from '@neup/logica/logger';
/*
::neup.documentation::trash-operation-route
::api POST /bridge/api.v1/trash/operation
::title Trash Operation Route
::owner Neup Drive

Handles trash-specific restore, restore-to, and permanent delete operations for
Drive and WebDisk items.

::param filefolder_id
::location body

The trashed `filefolder` record to mutate.

::param action
::location body

The requested trash operation: `restore`, `restore_to`, or
`delete_permanently`.

::details

Permanent deletes now ignore stale `previous_mode` metadata, treat a missing
CDN trash object as a logged `FILE_NOT_FOUND` condition, still remove the
related database rows, and return the generic team-notified message when
restore targets are missing on the CDN.

::end
*/
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@neup/core/database/prisma';

import { createExpiringOperationPayload, createSignedCdnToken, encodeSignedCdnToken } from '@/lib/cdn-token';
import { prisma } from '@neup/core/database/prisma';
import { buildFileFolderActivityUpdate, isDirectoryDetails, webdiskStoredAs } from '@/lib/filefolder';
import { assertSafePathSegment, isMissingCdnFileError, isReservedWebdiskRootFolder, normalizeInternalPath } from '@/lib/bridge-api';
import { ErrorType, GENERIC_ERROR_MESSAGE } from '@/lib/error-types';

type TrashOperationAction = 'restore' | 'restore_to' | 'delete_permanently';
type TrashDestinationType = 'drive' | 'assets' | 'signed';

interface TrashOperationRequest {
  filefolder_id?: string;
  action?: TrashOperationAction;
  destination_type?: TrashDestinationType;
  destination_path?: string;
}

const PRIVATE_KEY = process.env.UPLOAD_SECRET_PRIVATE_KEY || '';
const CDN_BASE_URL = (process.env.CDN_BASE_URL || process.env.NEXT_PUBLIC_CDN_BASE_URL || process.env.CDN_HOST || 'https://neupcdn.com').replace(/\/$/, '');
const CDN_OPERATION_BASE = getCdnOperationBase();

function getCdnOperationBase() {
  const explicit = process.env.CDN_OPERATION_URL;
  if (!explicit) return `${CDN_BASE_URL}/operate`;

  try {
    const url = new URL(explicit);
    if (url.pathname.endsWith('/operation') || url.pathname.endsWith('/operate')) {
      return `${url.origin}/operate`;
    }
    return `${url.origin}${url.pathname.replace(/\/$/, '')}`;
  } catch {
    return explicit.replace(/\/$/, '');
  }
}

function getDetails(details: Prisma.JsonValue): Prisma.JsonObject {
  return details && typeof details === 'object' && !Array.isArray(details) ? details : {};
}

function normalizeDestinationType(value?: string): TrashDestinationType {
  const safeType = assertSafePathSegment((value || 'drive').trim(), 'destination_type') as TrashDestinationType;
  if (!['drive', 'assets', 'signed'].includes(safeType)) {
    throw new Error('Invalid destination_type');
  }
  return safeType;
}

function buildStoragePath(owner: string, folderType: TrashDestinationType, filename: string, internalPath?: string) {
  const normalizedPath = normalizeInternalPath(internalPath);
  return path.posix.join(owner, folderType, normalizedPath, filename);
}

function replacePathPrefix(value: string, sourcePrefix: string, destinationPrefix: string) {
  if (value === sourcePrefix) return destinationPrefix;
  if (!value.startsWith(`${sourcePrefix}/`)) return value;
  return `${destinationPrefix}${value.slice(sourcePrefix.length)}`;
}

async function handleDriveTrashOperation(params: {
  filefolder: NonNullable<Awaited<ReturnType<typeof prisma.fileFolder.findUnique>>>;
  details: Prisma.JsonObject;
  currentPath: string;
  action: TrashOperationAction;
  destinationType?: TrashDestinationType;
  destinationPath?: string;
}) {
  const rows = isDirectoryDetails(params.filefolder.details)
    ? await prisma.fileFolder.findMany({
        where: {
          owner: params.filefolder.owner,
          OR: [
            { path: params.currentPath },
            { path: { startsWith: `${params.currentPath}/` } },
          ],
        },
        orderBy: { created_on: 'asc' },
      })
    : [params.filefolder];

  if (params.action === 'delete_permanently') {
    await prisma.fileFolder.deleteMany({
      where: {
        owner: params.filefolder.owner,
        OR: [
          { path: params.currentPath },
          { path: { startsWith: `${params.currentPath}/` } },
        ],
      },
    });

    return {
      success: true as const,
      action: params.action,
      metadata_only: true,
    };
  }

  const finalPath = params.destinationPath || params.currentPath;
  const now = new Date();
  const activityAction = 'restored' as const;

  await prisma.$transaction([
    ...rows.map((row) => {
      const rowDetails = getDetails(row.details);
      const rowFinalPath = isDirectoryDetails(params.filefolder.details)
        ? typeof rowDetails.previous_path === 'string' && rowDetails.previous_path && params.action === 'restore'
          ? rowDetails.previous_path
          : replacePathPrefix(row.path, params.currentPath, finalPath)
        : finalPath;
      const {
        deleted_on: _deletedOn,
        deletes_in: _deletesIn,
        trash_path: _trashPath,
        ...restoredDetails
      } = rowDetails as Record<string, unknown>;
      const activityUpdate = buildFileFolderActivityUpdate({
        currentActivity: row.last_activity,
        action: activityAction,
        at: now,
        details: {
          path: rowFinalPath,
          previous_path: row.path,
          folder_type: params.destinationType || 'drive',
        },
      });

      return prisma.fileFolder.update({
        where: { id: row.id },
        data: {
          path: rowFinalPath,
          type: params.destinationType || 'drive',
          stored_as: params.destinationType || 'drive',
          details: {
            ...restoredDetails,
            mode: 'drive',
            folder_type: params.destinationType || 'drive',
            previous_mode: '.trash',
            previous_path: row.path,
            status: 'VERIFIED',
          },
          last_activity: activityUpdate.last_activity,
          lastActivityOn: activityUpdate.lastActivityOn,
          totalActivity: activityUpdate.totalActivity,
        },
      });
    }),
  ]);

  return {
    success: true as const,
    action: params.action,
    metadata_only: true,
    destination_path: finalPath,
  };
}

async function callCdnOperation(action: 'move' | 'delete', token: string) {
  const response = await fetch(`${CDN_OPERATION_BASE}/${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-file-operation-token': token,
    },
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data?.success) {
    const message = data?.error || data?.message || `CDN operation failed with ${response.status}`;
    const error = new Error(message) as Error & { status?: number; code?: string };
    error.status = response.status;
    error.code = typeof data?.error === 'string' ? data.error : undefined;
    throw error;
  }

  return data as { success: true; action: 'move' | 'delete'; path?: string; destination_path?: string; deleted_path?: string };
}

async function registerMissingTrashFileError(params: {
  attemptedBy: string;
  sourcePath: string;
  destinationPath?: string;
  attemptedAction: TrashOperationAction;
  filefolderId: string;
  suppressConsole?: boolean;
}) {
  const error = new Error('file_not_found');
  (error as Error & { code?: string }).code = ErrorType.FILE_NOT_FOUND;

  await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: 'app/bridge/api.v1/trash/operation/route.ts' } })).catch(() => {});
}

export async function POST(request: NextRequest) {
  let body: TrashOperationRequest | undefined;

  try {
    if (!PRIVATE_KEY) {
      return NextResponse.json({ error: 'Server configuration error: Missing private key' }, { status: 500 });
    }

    body = await request.json();
    if (!body?.filefolder_id || !body.action) {
      return NextResponse.json({ error: 'filefolder_id and action are required' }, { status: 400 });
    }

    if (!['restore', 'restore_to', 'delete_permanently'].includes(body.action)) {
      return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
    }

    const filefolder = await prisma.fileFolder.findUnique({
      where: { id: body.filefolder_id },
    });

    if (!filefolder || getDetails(filefolder.details).status !== 'TRASHED') {
      return NextResponse.json({ error: 'Trash item not found' }, { status: 404 });
    }

    const details = getDetails(filefolder.details);
    const previousMode = typeof details.previous_mode === 'string' ? details.previous_mode : '';
    const previousPath = typeof details.previous_path === 'string' ? details.previous_path : '';
    const currentPath = filefolder.path;
    const fileName = filefolder.name;
    const isDriveBacked = previousMode === 'drive' || typeof details.storage_path === 'string';

    let destinationType: TrashDestinationType | undefined;
    let destinationPath: string | undefined;
    let action: 'move' | 'delete' = 'move';

    if (body.action === 'restore') {
      if (!previousMode || !previousPath) {
        return NextResponse.json({ error: 'File cannot be restored' }, { status: 409 });
      }
      destinationType = normalizeDestinationType(previousMode);
      destinationPath = previousPath;
    } else if (body.action === 'restore_to') {
      destinationType = normalizeDestinationType(body.destination_type);
      const destinationInternalPath = normalizeInternalPath(body.destination_path);
      if (isReservedWebdiskRootFolder(destinationType, destinationInternalPath)) {
        return NextResponse.json({ error: 'The "signed" folder name is reserved at the top level of assets' }, { status: 400 });
      }
      destinationPath = buildStoragePath(filefolder.owner, destinationType, fileName, destinationInternalPath);
    } else {
      action = 'delete';
    }

    if (isDriveBacked) {
      if ((body.action === 'restore' || body.action === 'restore_to') && destinationType !== 'drive') {
        return NextResponse.json({ error: 'Drive trash items can only be restored into Drive' }, { status: 400 });
      }

      const result = await handleDriveTrashOperation({
        filefolder,
        details,
        currentPath,
        action: body.action,
        destinationType,
        destinationPath,
      });

      return NextResponse.json(result, { status: 200 });
    }

    const signedToken = createSignedCdnToken(createExpiringOperationPayload({
      action,
      account_id: filefolder.owner,
      account_folder: filefolder.owner,
      folder_type: '.trash',
      path: currentPath,
      destination_path: destinationPath,
      method: 'POST',
    }, action === 'delete' ? 60 : undefined), PRIVATE_KEY);

    let cdnResult;
    if (action === 'delete') {
      try {
        cdnResult = await callCdnOperation(action, encodeSignedCdnToken(signedToken));
      } catch (error) {
        if (!isMissingCdnFileError(error)) throw error;
        await registerMissingTrashFileError({
          attemptedBy: filefolder.owner,
          sourcePath: currentPath,
          attemptedAction: body.action,
          filefolderId: filefolder.id,
        });
        cdnResult = {
          success: true as const,
          action,
          path: currentPath,
          deleted_path: currentPath,
        };
      }

      await prisma.fileFolder.delete({
        where: { id: filefolder.id },
      });

      return NextResponse.json({ success: true, action: body.action, cdn: cdnResult }, { status: 200 });
    }

    try {
      cdnResult = await callCdnOperation(action, encodeSignedCdnToken(signedToken));
    } catch (error) {
      if (!isMissingCdnFileError(error)) throw error;
      await registerMissingTrashFileError({
        attemptedBy: filefolder.owner,
        sourcePath: currentPath,
        destinationPath,
        attemptedAction: body.action,
        filefolderId: filefolder.id,
        suppressConsole: true,
      });

      return NextResponse.json({
        error: GENERIC_ERROR_MESSAGE,
        type: ErrorType.FILE_NOT_FOUND,
      }, { status: 500 });
    }

    const finalPath = cdnResult.destination_path || destinationPath || currentPath;
    const {
      deleted_on: _deletedOn,
      deletes_in: _deletesIn,
      trash_path: _trashPath,
      ...restoredDetails
    } = details as Record<string, unknown>;
    const activityUpdate = buildFileFolderActivityUpdate({
      currentActivity: filefolder.last_activity,
      action: 'restored',
      details: {
        path: finalPath,
        previous_path: currentPath,
        folder_type: destinationType,
      },
    });

    const nextStoredAs = destinationType === 'drive' ? 'drive' : webdiskStoredAs(destinationType);

    const updated = await prisma.fileFolder.update({
      where: { id: filefolder.id },
      data: {
        path: finalPath,
        type: nextStoredAs,
        stored_as: nextStoredAs,
        details: {
          ...restoredDetails,
          mode: destinationType === 'drive' ? 'drive' : 'webdisk',
          folder_type: destinationType,
          previous_mode: '.trash',
          previous_path: currentPath,
          status: 'VERIFIED',
        },
        last_activity: activityUpdate.last_activity,
        lastActivityOn: activityUpdate.lastActivityOn,
        totalActivity: activityUpdate.totalActivity,
      },
    });

    return NextResponse.json({
      success: true,
      action: body.action,
      file: {
        id: updated.id,
        path: updated.path,
        stored_as: updated.stored_as,
      },
      cdn: cdnResult,
    }, { status: 200 });
  } catch (error) {
    await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: '/bridge/api.v1/trash/operation' } })).catch(() => {});
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
import { logica } from '@neup/logica';
