import { logger } from '@neup/logica/logger';
import { NextRequest, NextResponse } from 'next/server';

import {
    BRIDGE_PRIVATE_KEY,
    createBridgeFileUrl,
    getAuthenticatedBridgeOwner,
    getBridgeOwner,
    getDetails,
    getFolderType,
    getParam,
    getRequestDeviceIp,
    isActiveFileDetails,
    normalizeFolderType,
} from '@/lib/bridge-api';
import { prisma } from '@neup/core/database/prisma';
import { isDirectoryMimeType, webdiskStoredAs } from '@/lib/filefolder';
import { findOwnedWebdiskBucket, webdiskBucketPath } from '@/lib/webdisk-bucket';

export async function GET(request: NextRequest) {
    try {
        const authenticatedOwner = await getAuthenticatedBridgeOwner(request);
        const owner = authenticatedOwner || getBridgeOwner(request);
        const requestedType = getParam(request, 'folder_type') || getParam(request, 'type');
        if (requestedType === 'shared') {
            if (!authenticatedOwner) {
                return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
            }
            return NextResponse.json({ success: true, owner, folder_type: 'shared', files: [] });
        }
        const folderType = normalizeFolderType(requestedType);
        const bucketSlug = getParam(request, 'bucket');
        if (bucketSlug && !authenticatedOwner) {
            return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
        }
        const bucket = bucketSlug
            ? await findOwnedWebdiskBucket(bucketSlug, owner)
            : null;
        if (bucketSlug && !bucket) {
            return NextResponse.json({ success: false, error: 'Bucket not found' }, { status: 404 });
        }
        if (folderType !== 'assets' && !BRIDGE_PRIVATE_KEY) {
            return NextResponse.json({ error: 'Server configuration error: Missing private key' }, { status: 500 });
        }

        const storedAs = folderType === 'drive' ? 'drive' : webdiskStoredAs(folderType);
        const tokenOptions = {
            deviceIp: getRequestDeviceIp(request),
            userAgent: request.headers.get('user-agent') || '',
        };
        const limitValue = Number(getParam(request, 'limit') || 100);
        const limit = Number.isFinite(limitValue) ? Math.min(Math.max(limitValue, 1), 500) : 100;

        const files = await prisma.fileFolder.findMany({
            where: {
                owner,
                stored_as: storedAs,
            },
            orderBy: { created_on: 'desc' },
            take: limit,
        });

        const expectedPrefix = bucket
            ? `${owner}/${webdiskBucketPath(bucket.id)}/${folderType}`
            : `${owner}/${folderType}`;
        const visibleFiles = files.filter((file) => {
            if (!isActiveFileDetails(file.details)) return false;

            const cleanPath = file.path.replace(/^\/+/, '');
            return cleanPath === expectedPrefix || cleanPath.startsWith(`${expectedPrefix}/`);
        });

        return NextResponse.json({
            success: true,
            owner,
            folder_type: folderType,
            files: visibleFiles.map((file) => {
                const details = getDetails(file.details);
                return {
                    id: file.id,
                    name: file.name,
                    path: file.path,
                    type: isDirectoryMimeType(typeof details.mimeType === 'string' ? details.mimeType : null)
                        ? 'folder'
                        : typeof details.mimeType === 'string' ? details.mimeType : 'application/octet-stream',
                    stored_as: file.stored_as,
                    folder_type: getFolderType(file),
                    size: Number(file.size),
                    status: typeof details.status === 'string' ? details.status : 'PENDING',
                    created_on: file.created_on,
                    updated_on: file.updated_on,
                    url: createBridgeFileUrl(file, 'view', tokenOptions),
                    details,
                };
            }),
        });
    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: 'bridge/api.v1/list' } })).catch(() => {});
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
import { logica } from '@neup/logica';
