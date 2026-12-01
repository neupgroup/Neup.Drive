import { logger } from '@neup/logica/logger';
import { NextRequest, NextResponse } from 'next/server';

import { prisma } from '@neup/core/database/prisma';
import { getAuthenticatedBridgeOwner, getDetails, isActiveFileDetails } from '@/lib/bridge-api';
import { isDirectoryMimeType } from '@/lib/filefolder';

export async function GET(request: NextRequest) {
    try {
        const owner = await resolveDriveOwner(request);
        if (!owner) {
            return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
        }

        const files = await prisma.fileFolder.findMany({
            where: {
                owner,
                stored_as: 'drive',
            },
            select: {
                size: true,
                details: true,
            },
        });

        let bytesUsed = 0;
        let fileCount = 0;
        let folderCount = 0;

        for (const file of files) {
            if (!isActiveFileDetails(file.details)) continue;

            const details = getDetails(file.details);
            const isFolder = isDirectoryMimeType(typeof details.mimeType === 'string' ? details.mimeType : null);

            if (isFolder) {
                folderCount += 1;
                continue;
            }

            fileCount += 1;
            bytesUsed += Number(file.size);
        }

        return NextResponse.json({
            success: true,
            account_id: owner,
            storage: {
                bytes_used: bytesUsed,
                file_count: fileCount,
                folder_count: folderCount,
                item_count: fileCount + folderCount,
            },
        });
    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: 'bridge/api.v1/drive/status' } })).catch(() => {});
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

async function resolveDriveOwner(request: NextRequest) {
    const authenticatedOwner = await getAuthenticatedBridgeOwner(request);
    if (authenticatedOwner) return authenticatedOwner;

    const requestedOwner = request.nextUrl.searchParams.get('account_id') || request.nextUrl.searchParams.get('owner');
    return requestedOwner?.trim() || null;
}
import { logica } from '@neup/logica';
