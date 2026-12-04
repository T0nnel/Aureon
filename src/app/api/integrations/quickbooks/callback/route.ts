import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/db';
import { integrations } from '@/db/schema';
import { encryptToken } from '@/lib/integrations/crypto';
import { eq, and } from 'drizzle-orm';
import { trackEvent } from '@/lib/analytics';
import { getAuthenticatedUserAndOrg } from '@/utils/auth';
import { exchangeAuthorizationCode } from '@/lib/integrations/intuit';

export async function GET(request: NextRequest) {
  const appOrigin = getPublicAppOrigin();
  if (!appOrigin) {
    return NextResponse.json({ error: 'Public application URL is missing or invalid' }, { status: 500 });
  }

  try {
    const clientId = process.env.QUICKBOOKS_CLIENT_ID;
    const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET;
    const redirectUri = process.env.QUICKBOOKS_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      return NextResponse.json({ error: 'QuickBooks configuration is missing' }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const stateBase64 = searchParams.get('state');
    const realmId = searchParams.get('realmId'); // QuickBooks Company ID
    const error = searchParams.get('error');

    if (error) {
      console.error('QuickBooks OAuth Error:', error);
      return redirectToIntegrations(appOrigin, 'error', 'oauth_denied');
    }

    if (!code || !stateBase64 || !realmId) {
      return redirectToIntegrations(appOrigin, 'error', 'invalid_callback');
    }

    // Decode state
    let state: { orgId: string; nonce: string };
    try {
      const statePayload = Buffer.from(stateBase64, 'base64').toString('utf8');
      state = JSON.parse(statePayload);
    } catch {
      return redirectToIntegrations(appOrigin, 'error', 'invalid_state');
    }

    // Verify the CSRF nonce against the cookie set during the connect flow
    const cookieNonce = request.cookies.get('qb_oauth_nonce')?.value;
    if (!cookieNonce || !state.nonce) {
      return redirectToIntegrations(appOrigin, 'error', 'csrf_missing_nonce');
    }
    // Use timing-safe comparison to prevent timing attacks
    const nonceA = Buffer.from(cookieNonce);
    const nonceB = Buffer.from(state.nonce);
    if (nonceA.length !== nonceB.length || !crypto.timingSafeEqual(nonceA, nonceB)) {
      console.error('[QB OAuth] CSRF nonce mismatch — possible CSRF attack');
      const response = redirectToIntegrations(appOrigin, 'error', 'csrf_nonce_mismatch');
      response.cookies.delete('qb_oauth_nonce');
      return response;
    }

    const { orgId } = state;
    if (!orgId) {
      const response = redirectToIntegrations(appOrigin, 'error', 'missing_org');
      response.cookies.delete('qb_oauth_nonce');
      return response;
    }

    // The signed-in user must belong to the organization named in the state.
    const authData = await getAuthenticatedUserAndOrg();
    if (!authData?.user || authData.organizationId !== orgId || !['owner', 'admin'].includes(authData.role || '')) {
      const response = redirectToIntegrations(appOrigin, 'error', 'unauthorized');
      response.cookies.delete('qb_oauth_nonce');
      return response;
    }

    // Exchange code for tokens (endpoint from Intuit's discovery document).
    let tokenData;
    try {
      tokenData = await exchangeAuthorizationCode(code, redirectUri);
    } catch (exchangeError) {
      const response = redirectToIntegrations(appOrigin, 'error', 'token_exchange_failed');
      response.cookies.delete('qb_oauth_nonce');
      void exchangeError; // already logged with intuit_tid inside exchangeAuthorizationCode
      return response;
    }
    const { access_token, refresh_token, expires_in } = tokenData;

    const expiresAt = new Date(Date.now() + expires_in * 1000);

    // Store in database
    const encryptedAccess = encryptToken(access_token);
    const encryptedRefresh = encryptToken(refresh_token);

    // Check if integration already exists for this org and provider
    const existing = await db.query.integrations.findFirst({
      where: and(eq(integrations.organizationId, orgId), eq(integrations.provider, 'quickbooks'))
    });

    if (existing) {
      await db.update(integrations).set({
        externalAccountId: realmId,
        accessTokenEncrypted: encryptedAccess,
        refreshTokenEncrypted: encryptedRefresh,
        tokenExpiresAt: expiresAt,
        status: 'connected',
        lastSyncStatus: null,
        lastSyncError: null,
        updatedAt: new Date()
      }).where(eq(integrations.id, existing.id));
    } else {
      await db.insert(integrations).values({
        organizationId: orgId,
        provider: 'quickbooks',
        status: 'connected',
        externalAccountId: realmId,
        accessTokenEncrypted: encryptedAccess,
        refreshTokenEncrypted: encryptedRefresh,
        tokenExpiresAt: expiresAt
      });
    }

    trackEvent('QUICKBOOKS_CONNECTED', { organizationId: orgId });

    // Redirect user back to integrations page to trigger initial sync
    const response = redirectToIntegrations(appOrigin, 'success', 'quickbooks_connected');
    response.cookies.delete('qb_oauth_nonce');
    return response;

  } catch (error) {
    console.error('QuickBooks callback error:', error);
    return redirectToIntegrations(appOrigin, 'error', 'internal_error');
  }
}

function getPublicAppOrigin(): URL | null {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!configuredUrl) return null;

  try {
    const origin = new URL(configuredUrl);
    if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) return null;
    if (process.env.NODE_ENV === 'production' && origin.protocol !== 'https:') return null;
    return origin;
  } catch {
    return null;
  }
}

function redirectToIntegrations(origin: URL, key: 'error' | 'success', value: string): NextResponse {
  const target = new URL('/dashboard/settings/integrations', origin);
  target.searchParams.set(key, value);
  return NextResponse.redirect(target);
}
