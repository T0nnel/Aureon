import { db } from '@/db';
import { integrations, clients, invoices } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { QuickBooksProvider, refreshQuickBooksToken } from '../providers/quickbooks';
import { decryptToken, encryptToken } from '../crypto';
import { trackEvent } from '@/lib/analytics';

export async function syncQuickBooksOrganization(organizationId: string) {
  // Load Integration
  const integration = await db.query.integrations.findFirst({
    where: and(eq(integrations.organizationId, organizationId), eq(integrations.provider, 'quickbooks'))
  });

  if (!integration || !integration.accessTokenEncrypted || !integration.refreshTokenEncrypted || !integration.externalAccountId) {
    throw new Error('QuickBooks integration not found or incomplete');
  }

  let accessToken = decryptToken(integration.accessTokenEncrypted);
  let refreshToken = decryptToken(integration.refreshTokenEncrypted);

  // Check Token Expiry
  if (integration.tokenExpiresAt && new Date() >= new Date(integration.tokenExpiresAt.getTime() - 5 * 60000)) {
    // Refresh Token if Needed (refresh 5 mins before expiry)
    try {
      const refreshed = await refreshQuickBooksToken(refreshToken);
      accessToken = refreshed.access_token;
      refreshToken = refreshed.refresh_token;
      const expiresAt = new Date(Date.now() + refreshed.expires_in * 1000);

      await db.update(integrations).set({
        accessTokenEncrypted: encryptToken(accessToken),
        refreshTokenEncrypted: encryptToken(refreshToken),
        tokenExpiresAt: expiresAt,
        updatedAt: new Date()
      }).where(eq(integrations.id, integration.id));
    } catch {
      const message = 'Failed to refresh QuickBooks token. Integration expired.';
      await db.update(integrations).set({
        status: 'expired',
        lastSyncStatus: 'error',
        lastSyncError: message,
        updatedAt: new Date()
      }).where(eq(integrations.id, integration.id));
      throw new Error(message);
    }
  }

  await db.update(integrations).set({ status: 'syncing' }).where(eq(integrations.id, integration.id));

  try {
    const qb = new QuickBooksProvider(accessToken, integration.externalAccountId);

    // Fetch QuickBooks Data
    const companyInfo = await qb.getCompanyInfo();
    const qbCustomers = await qb.getCustomers();
    const qbInvoices = await qb.getInvoices();
    // const qbPayments = await qb.getPayments(); // Implement if needed to map partial payments, keeping simple for now

    // Update Company Name if available
    if (typeof companyInfo?.CompanyName === 'string' && companyInfo.CompanyName) {
      await db.update(integrations).set({ externalCompanyName: companyInfo.CompanyName }).where(eq(integrations.id, integration.id));
    }

    // Upsert Clients
    const clientMap = new Map<string, string>(); // Maps QB Customer ID to Aureon Client ID

    for (const qbC of qbCustomers) {
      const existingClient = await db.query.clients.findFirst({
        where: and(
          eq(clients.organizationId, organizationId),
          eq(clients.externalProvider, 'quickbooks'),
          eq(clients.externalId, qbC.externalId)
        )
      });

      if (existingClient) {
        await db.update(clients).set({
          name: qbC.name,
          email: qbC.email,
          company: qbC.company,
          status: qbC.status,
          externalUpdatedAt: qbC.externalUpdatedAt,
          syncSource: 'quickbooks'
        }).where(eq(clients.id, existingClient.id));
        clientMap.set(qbC.externalId, existingClient.id);
      } else {
        const [newClient] = await db.insert(clients).values({
          organizationId: organizationId,
          name: qbC.name,
          email: qbC.email,
          company: qbC.company,
          status: qbC.status,
          externalId: qbC.externalId,
          externalProvider: 'quickbooks',
          externalUpdatedAt: qbC.externalUpdatedAt,
          syncSource: 'quickbooks'
        }).returning({ id: clients.id });
        clientMap.set(qbC.externalId, newClient.id);
      }
    }

    // Upsert Invoices
    let updatedInvoicesCount = 0;
    for (const qbI of qbInvoices) {
      const aureonClientId = clientMap.get(qbI.clientId);
      if (!aureonClientId) continue; // Skip if we didn't import the client

      const existingInvoice = await db.query.invoices.findFirst({
        where: and(
          eq(invoices.organizationId, organizationId),
          eq(invoices.externalProvider, 'quickbooks'),
          eq(invoices.externalId, qbI.externalId)
        )
      });

      if (existingInvoice) {
        await db.update(invoices).set({
          clientId: aureonClientId,
          invoiceNumber: qbI.invoiceNumber,
          amount: qbI.amount,
          currency: qbI.currency,
          issueDate: qbI.issueDate,
          dueDate: qbI.dueDate,
          paidAt: qbI.paidAt,
          status: qbI.status,
          externalUpdatedAt: qbI.externalUpdatedAt,
          syncSource: 'quickbooks'
        }).where(eq(invoices.id, existingInvoice.id));
        updatedInvoicesCount++;
      } else {
        await db.insert(invoices).values({
          organizationId: organizationId,
          clientId: aureonClientId,
          invoiceNumber: qbI.invoiceNumber,
          amount: qbI.amount,
          currency: qbI.currency,
          issueDate: qbI.issueDate,
          dueDate: qbI.dueDate,
          paidAt: qbI.paidAt,
          status: qbI.status,
          externalId: qbI.externalId,
          externalProvider: 'quickbooks',
          externalUpdatedAt: qbI.externalUpdatedAt,
          syncSource: 'quickbooks'
        });
        updatedInvoicesCount++;
      }
    }

    // Update Sync Timestamp
    await db.update(integrations).set({
      status: 'connected',
      lastSyncedAt: new Date(),
      lastSyncStatus: 'success',
      lastSyncError: null,
      updatedAt: new Date()
    }).where(eq(integrations.id, integration.id));

    trackEvent('QUICKBOOKS_SYNC_COMPLETED', { organizationId, clientsSynced: qbCustomers.length, invoicesSynced: updatedInvoicesCount });
    if (updatedInvoicesCount > 0) {
      trackEvent('ONBOARDING_COMPLETED', { organizationId });
      trackEvent('AHA_MOMENT_REACHED', { organizationId, trigger: 'quickbooks_sync' });
    }

    return {
      success: true,
      clientsSynced: qbCustomers.length,
      invoicesSynced: updatedInvoicesCount
    };

  } catch (error: unknown) {
    console.error('QuickBooks sync failed:', error);
    const message = error instanceof Error ? error.message : 'QuickBooks sync failed';
    await db.update(integrations).set({
      status: 'connected',
      lastSyncStatus: 'error',
      lastSyncError: message,
      updatedAt: new Date()
    }).where(eq(integrations.id, integration.id));

    throw error;
  }
}
