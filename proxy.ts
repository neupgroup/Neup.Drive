import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { buildPublicAppUrl } from '@neup/core/helpers/link/url';
import { account } from '@neup/logica/account';

/**
 * proxy.ts — Next.js Edge Middleware
 *
 * auth cookie is the Neup account JWT signed with NEUP_AUTH_PUBLIC_KEY (RS256).
 *
 * Rules:
 *   1. /bridge/webhook.v1/* → pass through; webhook routes validate x-auth themselves
 *   2. /bridge/api.v1/*     → require and forward a valid x-auth token
 *   3. Static/_next         → always pass through
 *   4. All other app routes require a full authenticated session:
 *                        - valid JWT, aid present, nid present, no guest flag
 *                        → redirect to the documented handshake grant flow on failure
 */

// ---------------------------------------------------------------------------
// JWT payload
// ---------------------------------------------------------------------------

type JwtPayload = {
  aid?: string;
  sid?: string;
  skey?: string;
  nid?: string;
  guest?: number;
};

async function verifyJwt(token: string): Promise<JwtPayload | null> {
  const verification = await account.auth.verify(token);
  if (!verification.valid) return null;

  return {
    aid: typeof verification.payload.aid === 'string' ? verification.payload.aid : undefined,
    sid: typeof verification.payload.sid === 'string' ? verification.payload.sid : undefined,
    skey: typeof verification.payload.skey === 'string' ? verification.payload.skey : undefined,
    nid: typeof verification.payload.nid === 'string' ? verification.payload.nid : undefined,
    guest: verification.payload.guest === true ? 1 : verification.payload.guest === false ? 0 : verification.payload.guest,
  };
}

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

const NEUPID_BASE = 'https://neupgroup.com/account';

// ---------------------------------------------------------------------------
// Redirect helpers
// ---------------------------------------------------------------------------

function redirectToNeupStart(request: NextRequest, pathname: string): NextResponse {
  const dest = new URL(`${NEUPID_BASE}/auth/start`);
  const redirectTarget = buildPublicAppUrl(request, `${pathname}${request.nextUrl.search}`);
  if (redirectTarget) {
    dest.searchParams.set('authenticatesTo', redirectTarget);
  }
  return NextResponse.redirect(dest);
}

function hasAuthenticatedSession(payload: JwtPayload | null): payload is JwtPayload & { aid: string; nid: string } {
  return Boolean(payload?.aid && payload.nid && payload.guest !== 1);
}

// ---------------------------------------------------------------------------
// Proxy (middleware entry point)
// ---------------------------------------------------------------------------

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const basePath = request.nextUrl.basePath;
  const routePathname = basePath && pathname.startsWith(`${basePath}/`)
    ? pathname.slice(basePath.length)
    : pathname;

  // Attach pathname for downstream server components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-next-pathname', routePathname);

  const pass = () => NextResponse.next({ request: { headers: requestHeaders } });

  // ── 1. Webhooks validate their dedicated shared x-auth secret in-route ──
  if (routePathname.startsWith('/bridge/webhook.v1/')) {
    return pass();
  }

  // ── 2. API routes require x-auth, supplied directly or from the auth cookie ─
  if (routePathname.startsWith('/bridge/api.v1/')) {
    const raw = request.headers.get('x-auth')?.trim() || request.cookies.get('auth')?.value?.trim();
    const payload = raw ? await verifyJwt(raw) : null;
    if (!raw || !payload) {
      return NextResponse.json({ success: false, error: { code: 'authentication_required', description: 'A valid x-auth token is required.' } }, { status: 401 });
    }
    if (!hasAuthenticatedSession(payload)) {
      return NextResponse.json({ success: false, error: { code: 'authentication_required', description: 'A valid x-auth token is required.' } }, { status: 401 });
    }
    requestHeaders.set('x-auth', raw);
    requestHeaders.set('x-account-id', payload.aid);
    if (payload.nid) requestHeaders.set('x-neupid', payload.nid);
    return pass();
  }

  // ── 3. Other bridge routes pass through ─────────────────────────────────
  if (routePathname.startsWith('/bridge')) return pass();

  // ── 4. Static assets — always pass through ──────────────────────────────
  if (
    routePathname.startsWith('/_next') ||
    routePathname === '/favicon.ico' ||
    routePathname.startsWith('/.well-known')
  ) {
    return pass();
  }

  // ── 5. HTTPS enforcement ─────────────────────────────────────────────────
  const proto = request.headers.get('x-forwarded-proto');
  const isSecure = proto === 'https' || request.nextUrl.protocol === 'https:';
  if (!isSecure) {
    const dest = new URL('https://neupgroup.com/account/auth/unsecure');
    dest.searchParams.set('redirectsTo', buildPublicAppUrl(request, `${pathname}${request.nextUrl.search}`));
    return NextResponse.redirect(dest);
  }

  // ── 6. Device block ──────────────────────────────────────────────────────
  if (request.cookies.has('device_block') && pathname !== '/auth/blocked') {
    return NextResponse.redirect(new URL('/auth/blocked', request.url));
  }

  // ── Read and verify the auth JWT ─────────────────────────────────────────
  const raw = request.cookies.get('auth')?.value;
  const payload = raw ? await verifyJwt(raw.trim()) : null;

  // Forward the verified account ID downstream so server components can use
  // it without re-parsing the JWT (signature already verified here).
  if (payload?.aid) {
    requestHeaders.set('x-account-id', payload.aid);
  }
  if (payload?.nid) {
    requestHeaders.set('x-neupid', payload.nid);
  }

  // ── 5. All app routes require a full authenticated session ───────────────
  if (!hasAuthenticatedSession(payload)) {
    return redirectToNeupStart(request, pathname);
  }

  return pass();
}

export const config = {
  matcher: [
    '/((?!_next(?:/.*)?|robots\\.txt$|sitemap\\.xml$|sitemap(?:/.*)?|favicon\\.ico$|humans\\.txt$|\\.well-known(?:/.*)?).*)',
  ],
};
