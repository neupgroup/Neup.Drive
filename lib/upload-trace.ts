import { logger } from '@neup/logica/logger';

export async function logUploadTrace(onPage: string, message: string, context: Record<string, unknown> = {}) {
    const lowerMessage = message.toLowerCase();
    if (!lowerMessage.includes('failed') && !lowerMessage.includes('error')) return;
    if (
        !process.env.NEXT_PUBLIC_NEUP_LOGGER_ID?.trim() ||
        !process.env.NEXT_PUBLIC_NEUP_LOGGER_INGEST_KEY?.trim()
    ) return;

    try {
        await logger.type('UPLOAD_TRACE').data({ onPage, message, ...context }).log();
    } catch {
        // Logging failures are intentionally swallowed to avoid recursive logging.
    }
}
