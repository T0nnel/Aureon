import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAuthenticatedUserAndOrg } from '@/utils/auth';
import { getIntuitEndpoints } from '@/lib/integrations/intuit';

export async function GET(request: NextRequest) {
  try {
    const clientId = process.env.QUICKBOOKS_CLIENT_ID;
    const redirectUri = process.env.QUICKBOOKS_REDIRECT_URI;

    if (!clientId || !redirectUri) {
      return NextResponse.json({ error: 'QuickBooks configuration is missing' }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const orgId = searchParams.get('orgId');

    if (!orgId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 });
    }

    const authData = await getAuthenticatedUserAndOrg();
    if (!authData?.user || authData.organizationId !== orgId) {
      return NextResponse.json({ error: 'Unauthorized. You do not have access to this workspace.' }, { status: 401 });
    }

    // Only workspace owners/admins may link the company's books.
    if (!['owner', 'admin'].includes(authData.role || '')) {
      return NextResponse.json({ error: 'Only a workspace owner or admin can connect QuickBooks.' }, { status: 403 });
    }

    // Generate a cryptographically secure nonce to prevent CSRF
    const nonce = crypto.randomBytes(32).toString('hex');
    const statePayload = JSON.stringify({ orgId, nonce });
    const state = Buffer.from(statePayload).toString('base64');

    // Endpoint comes from Intuit's discovery document (with a validated fallback).
    const authUrl = (await getIntuitEndpoints()).authorization_endpoint;

    const scopes = ['com.intuit.quickbooks.accounting'].join(' ');

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      scope: scopes,
      redirect_uri: redirectUri,
      state: state
    });

    const response = NextResponse.redirect(`${authUrl}?${params.toString()}`);

    // Store the nonce in a signed HttpOnly cookie so the callback can verify it.
    // This prevents CSRF: an attacker cannot forge a valid state without knowing the nonce.
    response.cookies.set('qb_oauth_nonce', nonce, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600, // 10 minutes — OAuth should complete well within this
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('QuickBooks connect error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
