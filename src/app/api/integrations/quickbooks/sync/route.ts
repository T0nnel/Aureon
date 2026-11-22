import { NextResponse } from 'next/server';
import { syncQuickBooksOrganization } from '@/lib/integrations/sync/quickbooks-sync';
import { getOrganizationId } from '@/utils/auth';

export async function POST() {
  try {
    const orgId = await getOrganizationId();

    if (!orgId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await syncQuickBooksOrganization(orgId);

    // Conceptually trigger Financial Intelligence engine and recommendations generation here
    // Example: await runFinancialIntelligence(orgId);
    
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('QuickBooks manual sync error:', error);
    const message = error instanceof Error ? error.message : 'Sync failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
