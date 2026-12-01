import { logger } from '@neup/logica/logger';

/** Sends an application error to the Neup logger without causing a second error if logging is unavailable. */
export async function logApplicationError(
  error: unknown,
  context: Record<string, unknown> = {},
) {
  const loggerId = process.env.NEXT_PUBLIC_NEUP_LOGGER_ID?.trim();
  const ingestKey = process.env.NEXT_PUBLIC_NEUP_LOGGER_INGEST_KEY?.trim();
  if (!loggerId || !ingestKey) return;

  const errorDetails = error instanceof Error
    ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      }
    : { message: typeof error === 'string' ? error : 'Unknown application error' };

  try {
    await logger
      .type('error')
      .data({ ...context, error: errorDetails })
      .log();
  } catch {
    // Avoid falling back to console logging or masking the original application flow.
  }
}

/** Sends non-error application events to the Neup logger without console output. */
export async function logApplicationEvent(
  eventType: string,
  data: Record<string, unknown>,
) {
  const loggerId = process.env.NEXT_PUBLIC_NEUP_LOGGER_ID?.trim();
  const ingestKey = process.env.NEXT_PUBLIC_NEUP_LOGGER_INGEST_KEY?.trim();
  if (!loggerId || !ingestKey) return;

  try {
    await logger.type(eventType).data(data).log();
  } catch {
    // Avoid falling back to console logging or masking the original application flow.
  }
}
