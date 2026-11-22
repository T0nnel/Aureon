import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/db';
import { integrations } from '@/db/schema';
import { encryptToken } from '@/lib/integrations/crypto';
import { eq, and } from 'drizzle-orm';
import { trackEvent } from '@/lib/analytics';

export async function GET(request: NextRequest) {
  const appOrigin = getPublicAppOrigin();
  if (!appOrigin) {
    return NextResponse.json({ error: 'Public application URL is missing or invalid' }, { status: 500 });
  }

  try {
    const clientId = process.env.QUICKBOOKS_CLIENT_ID;
    const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET;
    const redirectUri = process.env.QUICKBOOKS_REDIRECT_URI;
    const environment = process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox';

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

    // Exchange code for tokens
    const tokenUrl = environment === 'sandbox'
      ? 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer'
      : 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

    const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const tokenResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${authHeader}`
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri
      })
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token exchange failed:', errorData);
      return redirectToIntegrations(appOrigin, 'error', 'token_exchange_failed');
    }

    const tokenData = await tokenResponse.json();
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
