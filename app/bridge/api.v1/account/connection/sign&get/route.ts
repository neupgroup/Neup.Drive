import { logger } from '@neup/logica/logger';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { logica } from '@neup/logica';
function signJwt(payload: object, secret: string, expiresInSeconds = 3600) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + expiresInSeconds;
  const full = { ...payload, iat, exp };

  const encoded = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const headerB = encoded(header);
  const payloadB = encoded(full);
  const sig = crypto.createHmac('sha256', secret).update(`${headerB}.${payloadB}`).digest('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${headerB}.${payloadB}.${sig}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { appId, appSecret } = body || {};

    if (!appId || !appSecret) {
      return NextResponse.json({ error: 'Missing appId or appSecret' }, { status: 400 });
    }

    // Validate application credentials
    if (appId !== process.env.NEUP_APP_ID || appSecret !== process.env.NEUP_APP_SECRET) {
      return NextResponse.json({ error: 'Invalid app credentials' }, { status: 401 });
    }

    // Only allow internal or partnership party. In this simplified implementation
    // treat NEUP_APP_ID as internal/partnership allowed. Real implementation
    // should check application metadata.

    // Read the account token from the API authentication header.
    const authToken = request.headers.get('x-auth')?.trim();
    if (!authToken) return NextResponse.json({ error: 'Missing x-auth header' }, { status: 401 });

    const lookupResponse = await logica.account.lookup.current.get(authToken, [
      'accountId',
      'connectionId',
      'displayName',
      'displayImage',
      'neupid',
    ]);

    if (!lookupResponse.ok || !lookupResponse.body.success || !lookupResponse.body.accountId) {
      return NextResponse.json({ error: 'Invalid x-auth token' }, { status: 401 });
    }

    // Build response shape (filter fields if empty)
    const occurredAt = new Date().toISOString();
    const accountObj: any = {
      id: lookupResponse.body.accountId,
      connectionId: lookupResponse.body.connectionId ?? null,
    };
    if (lookupResponse.body.neupid) accountObj.neupid = lookupResponse.body.neupid;
    // isMinor unknown - default to false
    accountObj.isMinor = false;

    const profile: any = {};
    if (lookupResponse.body.displayName) profile.displayName = lookupResponse.body.displayName;
    if (lookupResponse.body.displayImage) profile.displayImage = lookupResponse.body.displayImage;

    // Create a signed token for the account
    const jwtSecret = process.env.NEUP_APP_SECRET || process.env.UPLOAD_SECRET_PRIVATE_KEY || 'fallback_secret';
    const token = signJwt({ sub: lookupResponse.body.accountId, appId }, jwtSecret);

    const response: any = {
      success: true,
      appId,
      occurredAt,
      account: accountObj,
      token,
    };

    if (Object.keys(profile).length) response.profile = profile;

    return NextResponse.json(response);
  } catch (error) {
    await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { route: '/bridge/api.v1/account/connection/sign&get' } })).catch(() => {});
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ error: 'method_not_allowed' }, { status: 405 });
}
