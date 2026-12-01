import { logger } from '@neup/logica/logger';
import { getCookie } from '@neup/core/helpers/cookie';
import { getBaseUrl } from '@neup/logica/baseurl';
import { headers } from 'next/headers';

export type SignedInAccountInfo = {
  accountId: string;
  displayName: string | null;
  displayImage: string | null;
  neupid: string | null;
};

/** Checks the verified request identity and loads its profile for signed-in UI. */
export async function getSignedInAccountInfo(): Promise<SignedInAccountInfo | null> {
  const [authToken, requestHeaders] = await Promise.all([getCookie('auth'), headers()]);
  const verifiedAccountId = requestHeaders.get('x-account-id')?.trim() || null;
  const verifiedNeupid = requestHeaders.get('x-neupid')?.trim() || null;
  const token = authToken?.trim();

  if (token) {
    try {
      const appId = process.env.NEUP_APP_ID?.trim() || process.env.neup_app_id?.trim();
      const response = await fetch(`${getBaseUrl('neupid')}/bridge/api.v1/accounts/lookup`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-auth': token,
        },
        body: JSON.stringify({
          ...(appId ? { appId } : {}),
          fields: ['accountId', 'displayName', 'displayImage', 'neupid'],
        }),
        cache: 'no-store',
      });
      const body = await response.json().catch(() => null) as {
        success?: boolean;
        profile?: {
          accountId?: string | null;
          displayName?: string | null;
          displayImage?: string | null;
          neupid?: string | null;
        };
      } | null;
      const profile = body?.profile;

      if (
        response.ok &&
        body?.success &&
        profile?.accountId &&
        (!verifiedAccountId || profile.accountId === verifiedAccountId)
      ) {
        return {
          accountId: verifiedAccountId || profile.accountId,
          displayName: profile.displayName || null,
          displayImage: profile.displayImage || null,
          neupid: profile.neupid || verifiedNeupid,
        };
      }
    } catch (error) {
      await Promise.resolve().then(() => logger.error({ error: (error instanceof Error ? { name: (error).name, message: (error).message, stack: (error).stack } : { message: String(error) }), context: { source: 'signed-in-account-profile' } })).catch(() => {});
    }
  }

  if (!verifiedAccountId) return null;

  return {
    accountId: verifiedAccountId,
    displayName: null,
    displayImage: null,
    neupid: verifiedNeupid,
  };
}
