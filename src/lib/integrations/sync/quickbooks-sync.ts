import { db } from '@/db';
import { integrations, clients, invoices } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  withQuickBooks,
  QuickBooksReconnectRequiredError,
  QuickBooksNotConnectedError,
} from '../quickbooks-auth';
import { QuickBooksApiError } from '../providers/quickbooks';
import { trackEvent } from '@/lib/analytics';
import { log } from '@/lib/logger';

export interface QuickBooksSyncResult {
  success: true;
  clientsSynced: number;
  invoicesSynced: number;
  /** True when a recent sync made this run unnecessary. */
  skipped?: boolean;
}

export interface QuickBooksSyncOptions {
  /** Skip if the last successful sync is newer than this (used by the frequent scheduler to limit API calls). */
  minIntervalMinutes?: number;
}

/** Concurrent triggers (webhook + cron + button) share ONE running sync per organization. */
const inflight = new Map<string, Promise<QuickBooksSyncResult>>();

export function syncQuickBooksOrganization(
  organizationId: string,
  opts: QuickBooksSyncOptions = {},
): Promise<QuickBooksSyncResult> {
  const existing = inflight.get(organizationId);
  if (existing) return existing;
  const promise = runSync(organizationId, opts).finally(() => inflight.delete(organizationId));
  inflight.set(organizationId, promise);
  return promise;
}

function summarize(error: unknown): string {
  if (error instanceof QuickBooksApiError || error instanceof QuickBooksReconnectRequiredError) return error.message;
  return (error instanceof Error ? error.message : 'Sync failed').slice(0, 300);
}

async function runSync(organizationId: string, opts: QuickBooksSyncOptions): Promise<QuickBooksSyncResult> {
  const current = await db.query.integrations.findFirst({
    where: and(eq(integrations.organizationId, organizationId), eq(integrations.provider, 'quickbooks')),
  });

  if (
    opts.minIntervalMinutes &&
    current?.status === 'connected' &&
    current.lastSyncStatus === 'success' &&
    current.lastSyncedAt &&
    Date.now() - current.lastSyncedAt.getTime() < opts.minIntervalMinutes * 60_000
  ) {
    return { success: true, clientsSynced: 0, invoicesSynced: 0, skipped: true };
  }

  try {
    return await withQuickBooks(organizationId, async (qb, integration) => {
      await db.update(integrations).set({ status: 'syncing' }).where(eq(integrations.id, integration.id));

      // Fetch QuickBooks data (all pages)
      const companyInfo = await qb.getCompanyInfo();
      const qbCustomers = await qb.getCustomers();
      const qbInvoices = await qb.getInvoices();

      if (companyInfo && companyInfo.CompanyName) {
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

      return { success: true as const, clientsSynced: qbCustomers.length, invoicesSynced: updatedInvoicesCount };
    });
  } catch (error) {
    // Not connected / needs reconnect: state is already recorded, nothing else to write.
    if (error instanceof QuickBooksNotConnectedError || error instanceof QuickBooksReconnectRequiredError) throw error;

    log.error('qbo.sync_failed', { orgId: organizationId }, error);
    await db
      .update(integrations)
      .set({
        status: 'connected', // stays connected; the error is shown to the customer
        lastSyncStatus: 'error',
        lastSyncError: summarize(error),
        updatedAt: new Date(),
      })
      .where(and(eq(integrations.organizationId, organizationId), eq(integrations.provider, 'quickbooks')));
    throw error;
  }
}
