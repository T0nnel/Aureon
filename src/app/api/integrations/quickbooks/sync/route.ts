import { NextRequest, NextResponse } from 'next/server';
import { syncQuickBooksOrganization } from '@/lib/integrations/sync/quickbooks-sync';
import { getOrganizationId } from '@/utils/auth';

export async function POST(request: NextRequest) {
  try {
    const orgId = await getOrganizationId();

    if (!orgId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await syncQuickBooksOrganization(orgId);

    // Conceptually trigger Financial Intelligence engine and recommendations generation here
    // Example: await runFinancialIntelligence(orgId);
    
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('QuickBooks manual sync error:', error);
    return NextResponse.json({ error: error.message || 'Sync failed' }, { status: 500 });
  }
}
