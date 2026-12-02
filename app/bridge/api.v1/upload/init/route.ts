import { logger } from '@neup/logica/logger';
import { NextRequest, NextResponse } from 'next/server';

import {
    BRIDGE_PRIVATE_KEY,
    createBridgeUploadInit,
    getDuplicateWebdiskFilename,
    getAuthenticatedBridgeOwner,
    getParam,
    isReservedWebdiskRootFolder,
    normalizeFolderType,
} from '@/lib/bridge-api';
import type { UploadInitRequest } from '@/lib/upload-types';
import { findOwnedWebdiskBucket } from '@/lib/webdisk-bucket';
function getBodyValue(body: Partial<UploadInitRequest> & Record<string, unknown>, name: string) {
    const value = body[name];
    return typeof value === 'string' ? value : undefined;
}

function getBodyNumber(body: Partial<UploadInitRequest> & Record<string, unknown>, name: string) {
    const value = body[name];
    return typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
}

export async function GET(request: NextRequest) {
    try {
        if (!BRIDGE_PRIVATE_KEY) {
            return NextResponse.json({ error: 'Server configuration error: Missing private key' }, { status: 500 });
        }

        const owner = await getAuthenticatedBridgeOwner(request);
        if (!owner) {
            return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
        }
        const fileId = getParam(request, 'file_id') || crypto.randomUUID();
        const filename = getParam(request, 'filename');
        const sizeValue = getParam(request, 'size');
        const mime = getParam(request, 'mime') || getParam(request, 'content_type') || 'application/octet-stream';
        const fileHash = getParam(request, 'file_hash') || getParam(request, 'hash');
        const folderType = getParam(request, 'folder_type') || getParam(request, 'type');
        const internalPath = getParam(request, 'path') || getParam(request, 'folder_path');
        const normalizedFolderType = normalizeFolderType(folderType);
        const bucketSlug = getParam(request, 'bucket');
        const bucket = bucketSlug ? await findOwnedWebdiskBucket(bucketSlug, owner) : null;
        if (bucketSlug && (!bucket || normalizedFolderType === 'drive')) {
            return NextResponse.json({ error: 'Bucket not found' }, { status: 404 });
        }
        if (isReservedWebdiskRootFolder(normalizedFolderType, internalPath)) {
            return NextResponse.json({ error: 'The "signed" folder name is reserved at the top level of assets' }, { status: 400 });
        }

        const size = Number(sizeValue);
        if (!filename || !sizeValue || !Number.isFinite(size) || size <= 0 || !fileHash) {
            return NextResponse.json({
                error: 'filename, size, and file_hash are required',
            }, { status: 400 });
        }

        if (normalizedFolderType !== 'drive') {
            const duplicate = await getDuplicateWebdiskFilename({
                owner,
                folderType: normalizedFolderType,
                filename,
                internalPath,
                bucketId: bucket?.id,
            });
            if (duplicate) {
                return NextResponse.json({
                    success: false,
                    code: 'duplicate_webdisk_filename',
                    error: `A file named "${filename}" already exists in this WebDisk folder.`,
                    filename,
                    suggested_filename: duplicate.suggestedFilename,
                }, { status: 409 });
            }
        }

        const response = await createBridgeUploadInit({
            owner,
            fileId,
            filename,
            size,
            mime,
            fileHash,
            folderType: normalizedFolderType,
            internalPath,
            bucketId: bucket?.id,
        });

        return NextResponse.json({
            success: true,
            token: response.signed_upload_token,
            ...response,
        });
    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: 'bridge/api.v1/upload/init', method: 'GET' } })).catch(() => {});
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    let body: Record<string, unknown> = {};

    try {
        if (!BRIDGE_PRIVATE_KEY) {
            return NextResponse.json({ error: 'Server configuration error: Missing private key' }, { status: 500 });
        }

        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
        }

        const owner = await getAuthenticatedBridgeOwner(request);
        if (!owner) {
            return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
        }
        const fileId = getBodyValue(body, 'file_id') || crypto.randomUUID();
        const filename = getBodyValue(body, 'filename');
        const size = getBodyNumber(body, 'size');
        const mime = getBodyValue(body, 'mime') || getBodyValue(body, 'content_type') || 'application/octet-stream';
        const fileHash = getBodyValue(body, 'file_hash') || getBodyValue(body, 'hash');
        const folderType = getParam(request, 'folder_type') || getParam(request, 'type') || getBodyValue(body, 'folder_type') || getBodyValue(body, 'type');
        const internalPath = getParam(request, 'path') || getParam(request, 'folder_path') || getBodyValue(body, 'path') || getBodyValue(body, 'folder_path');
        const normalizedFolderType = normalizeFolderType(folderType);
        const bucketSlug = getParam(request, 'bucket') || getBodyValue(body, 'bucket');
        const bucket = bucketSlug ? await findOwnedWebdiskBucket(bucketSlug, owner) : null;
        if (bucketSlug && (!bucket || normalizedFolderType === 'drive')) {
            return NextResponse.json({ error: 'Bucket not found' }, { status: 404 });
        }
        if (isReservedWebdiskRootFolder(normalizedFolderType, internalPath)) {
            return NextResponse.json({ error: 'The "signed" folder name is reserved at the top level of assets' }, { status: 400 });
        }

        if (!filename || !Number.isFinite(size) || size <= 0 || !fileHash) {
            return NextResponse.json({
                error: 'filename, size, and file_hash are required',
            }, { status: 400 });
        }

        if (normalizedFolderType !== 'drive') {
            const duplicate = await getDuplicateWebdiskFilename({
                owner,
                folderType: normalizedFolderType,
                filename,
                internalPath,
                bucketId: bucket?.id,
            });
            if (duplicate) {
                return NextResponse.json({
                    success: false,
                    code: 'duplicate_webdisk_filename',
                    error: `A file named "${filename}" already exists in this WebDisk folder.`,
                    filename,
                    suggested_filename: duplicate.suggestedFilename,
                }, { status: 409 });
            }
        }

        const response = await createBridgeUploadInit({
            owner,
            fileId,
            filename,
            size,
            mime,
            fileHash,
            folderType: normalizedFolderType,
            internalPath,
            bucketId: bucket?.id,
        });

        return NextResponse.json({
            success: true,
            token: response.signed_upload_token,
            ...response,
        });
    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: 'bridge/api.v1/upload/init', method: 'POST' } })).catch(() => {});
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
