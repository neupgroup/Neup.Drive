import { logger } from '@neup/logica/logger';
import { NextRequest, NextResponse } from 'next/server';

type LoggerErrorPayload = {
  error?: unknown;
  context?: Record<string, unknown>;
};

/*
 * Accepts browser-side errors and sends them through Logica on the server,
 * where Next.js can read the logger credentials from the process environment.
 */
export async function POST(request: NextRequest) {
  try {
    const payload = await request.json() as LoggerErrorPayload;
    if (!payload || typeof payload !== 'object' || payload.error === undefined) {
      return NextResponse.json({
        status: false,
        error: { code: 'invalid_error_payload', description: 'An error payload is required.' },
      }, { status: 400 });
    }

    const response = await logger.error({
      error: payload.error,
      context: payload.context,
    });

    if (!response.ok) {
      console.error('[logger-route] Logica rejected a browser error report.', response.status, response.body);
      return NextResponse.json({
        status: false,
        error: { code: 'logger_rejected', description: 'Logica rejected the error report.' },
      }, { status: 502 });
    }

    return NextResponse.json({ status: true, result: { logged: true } });
  } catch (error) {
    console.error('[logger-route] Could not log a browser error report.', error);
    return NextResponse.json({
      status: false,
      error: { code: 'logger_unavailable', description: 'The error report could not be sent to Logica.' },
    }, { status: 500 });
  }
}
