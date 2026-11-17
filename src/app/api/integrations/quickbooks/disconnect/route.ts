import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { integrations } from '@/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  try {
    const { orgId } = await request.json();

    if (!orgId) {
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 });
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
      }).where(eq(integrations.id, existing.id));
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('QuickBooks disconnect error:', error);
    return NextResponse.json({ error: error.message || 'Disconnect failed' }, { status: 500 });
  }
}
