import { NextResponse } from 'next/server';
import { db } from '@/db';
import { integrations } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { getAuthenticatedUserAndOrg } from '@/utils/auth';

export async function POST() {
  try {
    const authData = await getAuthenticatedUserAndOrg();
    const orgId = authData?.organizationId;
    if (!orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['owner', 'admin'].includes(authData.role || '')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existing = await db.query.integrations.findFirst({
      where: and(eq(integrations.organizationId, orgId), eq(integrations.provider, 'quickbooks'))
    });

    if (existing) {
      await db.update(integrations).set({
        status: 'disconnected',
        accessTokenEncrypted: null,
        refreshTokenEncrypted: null,
        tokenExpiresAt: null,
        updatedAt: new Date()
      }).where(and(
        eq(integrations.id, existing.id),
        eq(integrations.organizationId, orgId),
        eq(integrations.provider, 'quickbooks'),
      ));
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('QuickBooks disconnect error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Disconnect failed' }, { status: 500 });
  }
}
