import { logger } from '@neup/logica/logger';
import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@neup/core/database/prisma';
import { prisma } from '@neup/core/database/prisma';
import { buildFileFolderActivityUpdate, createFileFolderLog } from '@/lib/filefolder';
/*
::neup.documentation::upload-callback-route
::api POST /bridge/webhook.v1/upload/callback
::title Upload Callback Route
::owner Neup Drive

::public

Accepts the CDN verification callback and finalizes pending upload metadata.

::response 200

The callback was accepted and processed.

::response 400

The callback payload is missing required metadata.

::private

Drive uploads resolve the owning `filefolder` by `details.storage_path` because
the visible drive path is stored separately from the randomized file location.

::private end

::end
*/
export async function POST(request: NextRequest) {
    try {
        const expectedAuth = process.env.UPLOAD_WEBHOOK_SECRET?.trim();
        const providedAuth = request.headers.get('x-auth')?.trim();
        if (!expectedAuth || !providedAuth || !hasValidWebhookAuth(providedAuth, expectedAuth)) {
            return NextResponse.json(
                { success: false, error: { code: 'unauthorized', description: 'A valid x-auth header is required.' } },
                { status: 401 }
            );
        }

        const body = await request.json();
        const { upload_session_id, file_hash, status, metadata } = body;
        const metadataPath = typeof metadata?.path === 'string' ? metadata.path : undefined;

        await Promise.resolve().then(() => logger.type('upload-webhook-received').data({
            upload_session_id,
            status,
            file_hash
        }).log()).catch(() => {});

        if (!metadataPath) {
            return NextResponse.json(
                { error: 'Missing metadata.path' },
                { status: 400 }
            );
        }

        // Verify the callback source (e.g., check shared secret or signature)
        // const signature = request.headers.get('x-callback-signature');
        // if (!verifySignature(signature, body)) return NextResponse.json({ error: 'Invalid signature' }, { status: 403 });

        if (status === 'verified') {
            await updateFileFolderCallbackState(metadataPath, 'VERIFIED', file_hash, upload_session_id, body);

            return NextResponse.json({ success: true });
        } else {
            await Promise.resolve().then(() => logger.error({ error: (new Error('Upload file verification failed') instanceof Error ? { name: (new Error('Upload file verification failed')).name, message: (new Error('Upload file verification failed')).message, stack: (new Error('Upload file verification failed')).stack } : { message: String(new Error('Upload file verification failed')) }), context: {
                route: '/bridge/webhook.v1/upload/callback',
                uploadSessionId: typeof upload_session_id === 'string' ? upload_session_id : null,
            } })).catch(() => {});
            await updateFileFolderCallbackState(metadataPath, 'FAILED', file_hash, upload_session_id, body);
            return NextResponse.json({ success: true }); // Acknowledge receipt even for failures
        }

    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: '/bridge/webhook.v1/upload/callback' } })).catch(() => {});
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// Compares webhook credentials in constant time without leaking length differences.
function hasValidWebhookAuth(providedAuth: string, expectedAuth: string) {
    const providedDigest = createHash('sha256').update(providedAuth).digest();
    const expectedDigest = createHash('sha256').update(expectedAuth).digest();
    return timingSafeEqual(providedDigest, expectedDigest);
}

async function updateFileFolderCallbackState(
    metadataPath: string,
    status: 'VERIFIED' | 'FAILED',
    fileHash: string,
    uploadSessionId: string,
    callbackResponse: Prisma.InputJsonValue,
) {
    try {
        const filefolder = await prisma.fileFolder.findFirst({
            where: {
                OR: [
                    { path: metadataPath },
                    {
                        details: {
                            path: ['storage_path'],
                            equals: metadataPath,
                        },
                    },
                ],
            },
            orderBy: { created_on: 'desc' },
        });

        if (!filefolder) {
            await Promise.resolve().then(() => logger.error({ error: (new Error('Filefolder record not found for upload callback') instanceof Error ? { name: (new Error('Filefolder record not found for upload callback')).name, message: (new Error('Filefolder record not found for upload callback')).message, stack: (new Error('Filefolder record not found for upload callback')).stack } : { message: String(new Error('Filefolder record not found for upload callback')) }), context: {
                route: '/bridge/webhook.v1/upload/callback',
            } })).catch(() => {});
            return;
        }

        const existingDetails = filefolder.details && typeof filefolder.details === 'object' && !Array.isArray(filefolder.details)
            ? filefolder.details
            : {};
        const activityUpdate = status === 'VERIFIED'
            ? buildFileFolderActivityUpdate({
                currentActivity: filefolder.last_activity,
                action: 'changed',
                details: {
                    path: metadataPath,
                    upload_session_id: uploadSessionId,
                },
            })
            : null;

        await prisma.fileFolder.update({
            where: { id: filefolder.id },
            data: {
                details: {
                    ...existingDetails,
                    status,
                    file_hash: fileHash,
                    upload_session_id: uploadSessionId,
                    storage_path: typeof existingDetails.storage_path === 'string' ? existingDetails.storage_path : metadataPath,
                    callback_response: callbackResponse,
                },
                ...(activityUpdate ? {
                    last_activity: activityUpdate.last_activity,
                    lastActivityOn: activityUpdate.lastActivityOn,
                    totalActivity: activityUpdate.totalActivity,
                } : {}),
            },
        });

        await createFileFolderLog({
            filefolderId: filefolder.id,
            action: 'upload',
            details: {
                status,
                callback_response: callbackResponse,
            },
            doneBy: filefolder.owner,
        });
    } catch (error) {
        await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: '/bridge/webhook.v1/upload/callback', operation: 'update-filefolder-state' } })).catch(() => {});
    }
}
