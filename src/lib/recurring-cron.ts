import { db } from '@/db'
import {
  recurringInvoices,
  invoices,
  approvalRequests,
  activities,
  clients,
  organizations,
  integrations,
} from '@/db/schema'
import { eq, lte, and, sql } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import {
  calculateNextInvoiceDate,
  calculateDueDate,
  formatBillingPeriod,
  substituteVariables,
  LineItem,
} from './recurring-invoices'
import { sendEmail } from './email'
import { log } from './logger'

/**
 * Billing period key used for idempotency on
 * invoices_idempotency_idx (organizationId, recurringInvoiceId, billingPeriod).
 *
 * Monthly/quarterly/yearly use YYYY-MM keyed to the cycle start; weekly and
 * biweekly cycles can cross a month boundary, so YYYY-MM would collide with
 * the next cycle's invoice (the unique index would then block the second
 * generation). Those include the cycle start date.
 */
export function formatCycleBillingPeriod(cycleDate: Date, scheduleType: string): string {
  if (scheduleType === 'weekly' || scheduleType === 'biweekly') {
    return `${formatBillingPeriod(cycleDate)}-w${cycleDate.toISOString().slice(0, 10)}`
  }
  return formatBillingPeriod(cycleDate)
}

/**
 * Send an auto-send invoice to the client via Resend.
 * Marks the invoice `sent` only when Resend actually accepted the email,
 * or when demo mode simulated the send. Otherwise marks it `failed`.
 */
async function deliverAutoSendInvoice(
  inv: typeof invoices.$inferSelect,
  clientName: string,
  clientEmail: string,
  orgId: string,
): Promise<void> {
  const result = await sendEmail({
    to: clientEmail,
    subject: `Invoice ${inv.invoiceNumber}`,
    text:
      `Hi ${clientName},\n\n` +
      `Please find invoice ${inv.invoiceNumber} for $${(Number(inv.amount) / 100).toFixed(2)}.\n` +
      `It is due on ${new Date(inv.dueDate).toLocaleDateString()}.\n\n` +
      (inv.customerMessage ? `${inv.customerMessage}\n\n` : '') +
      `Thank you,\nFinance Operations Team`,
  })

  if (result.success) {
    await db.update(invoices)
      .set({ status: 'sent', syncLastError: null })
      .where(eq(invoices.id, inv.id))
    await db.insert(activities).values({
      organizationId: orgId,
      type: result.simulated ? 'email_simulated' : 'email_sent',
      description: `Auto-sent recurring invoice ${inv.invoiceNumber} to ${clientName}`,
      metadata: JSON.stringify({ invoiceId: inv.id, simulated: result.simulated === true }),
    })
  } else {
    await db.update(invoices)
      .set({ status: 'failed', syncLastError: result.error })
      .where(eq(invoices.id, inv.id))
    await db.insert(activities).values({
      organizationId: orgId,
      type: 'email_failed',
      description: `Failed to auto-send recurring invoice ${inv.invoiceNumber}: ${result.error}`,
      metadata: JSON.stringify({ invoiceId: inv.id, error: result.error }),
    })
  }
}

// ────────────────────────────────────────────────────────────
// Main loop
// ────────────────────────────────────────────────────────────

/**
 * Generate invoices for every due recurring-invoice config in an org.
 * Idempotent: pre-check + unique index on
 * (organizationId, recurringInvoiceId, billingPeriod) + onConflictDoNothing.
 */
export async function processRecurringInvoices(orgId: string): Promise<void> {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1)
  if (!org) return

  const plan = org.plan
  // Recurring automation is available to paid plans and active trials.
  if (plan !== 'pro' && plan !== 'enterprise' && plan !== 'trial') return

  const now = new Date()
  const dueConfigs = await db
    .select()
    .from(recurringInvoices)
    .where(
      and(
        eq(recurringInvoices.organizationId, orgId),
        eq(recurringInvoices.status, 'active'),
        lte(recurringInvoices.nextInvoiceDate, now),
      ),
    )

  log.info('recurring.scan_started', { orgId, meta: { dueConfigs: dueConfigs.length } })

  for (const config of dueConfigs) {
    try {
      await processOneRecurringInvoice(orgId, config)
    } catch (err) {
      // One bad config must not block the rest of the org's cycles.
      log.error('recurring.config_failed', { orgId, meta: { recurringInvoiceId: config.id } }, err)
    }
  }

  log.info('recurring.scan_complete', { orgId, meta: { dueConfigs: dueConfigs.length } })
}

/**
 * Process a single due recurring-invoice config.
 */
async function processOneRecurringInvoice(
  orgId: string,
  config: typeof recurringInvoices.$inferSelect,
): Promise<void> {
  // ── Load client for substitution and routing ──
  const [client] = await db.select().from(clients).where(eq(clients.id, config.clientId)).limit(1)
  if (!client) return
  const clientName = client.name

  // ── Compute billing period (idempotency key) ──
  const billingPeriod = formatCycleBillingPeriod(
    config.nextInvoiceDate,
    config.scheduleType,
  )

  // ── Idempotency pre-check ──
  const existing = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(
        eq(invoices.organizationId, orgId),
        eq(invoices.recurringInvoiceId, config.id),
        eq(invoices.billingPeriod, billingPeriod),
      ),
    )
    .limit(1)
  if (existing.length > 0) {
    // Already generated this cycle — just advance the schedule so the
    // config doesn't retry the same period forever, then move on.
    await advanceScheduleOnly(config)
    log.info('recurring.duplicate_skipped', {
      orgId,
      meta: { recurringInvoiceId: config.id, billingPeriod },
    })
    return
  }

  // ── Dates ──
  const issueDate = new Date()
  const dueDate = calculateDueDate(issueDate, config.paymentTerms)

  // ── Line items ──
  let lineItemsRaw: LineItem[] = []
  try {
    lineItemsRaw = JSON.parse(config.lineItems)
  } catch {
    lineItemsRaw = []
  }

  const context = {
    billingPeriod,
    clientName,
    companyName: client.company || client.name,
    invoiceDate: issueDate,
    dueDate,
  }
  const lineItems = lineItemsRaw.map((li) => ({
    ...li,
    description: li.description ? substituteVariables(li.description, context) : li.description,
  }))
  const notes = config.notes ? substituteVariables(config.notes, context) : null
  const customerMessage = config.customerMessage
    ? substituteVariables(config.customerMessage, context)
    : null

  // ── Identifiers ──
  const invoiceNumber = `INV-${issueDate.toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + 9000 * Math.random())}`
  const invoiceId = randomUUID()

  // ── Insert + advance schedule atomically ──
  await db.transaction(async (tx) => {
    await tx.insert(invoices).values({
      id: invoiceId,
      organizationId: orgId,
      clientId: config.clientId,
      recurringInvoiceId: config.id,
      billingPeriod,
      invoiceNumber,
      currency: config.currency,
      lineItems: JSON.stringify(lineItems),
      subtotal: config.subtotal,
      tax: config.tax,
      discount: config.discount,
      amount: config.total,
      notes,
      customerMessage,
      issueDate,
      dueDate,
      status: 'created_locally',
      sendMethod: config.autoSend ? 'SYSTEM' : 'USER',
    })

    const nextInvoiceDate = calculateNextInvoiceDate(
      config.nextInvoiceDate,
      config.scheduleType,
      config.scheduleDay,
      config.timezone,
    )
    await tx
      .update(recurringInvoices)
      .set({ nextInvoiceDate, lastGeneratedDate: new Date() })
      .where(eq(recurringInvoices.id, config.id))
  })

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'RECURRING_INVOICE_GENERATED',
    description: `Generated recurring invoice ${invoiceNumber} for ${clientName} for period ${billingPeriod}`,
    metadata: JSON.stringify({ invoiceId, recurringInvoiceId: config.id }),
  })

  log.info('recurring.invoice_generated', {
    orgId,
    meta: { invoiceId, invoiceNumber, billingPeriod, total: config.total, autoSend: config.autoSend },
  })

  // ── Delivery routing (QB push, then auto-send / approval fallback) ──
  await routeGeneratedInvoice(invoiceId, orgId, config)
}

/**
 * Advance the schedule without generating (used when this cycle's invoice
 * already exists — e.g. after a crash between insert and schedule update).
 */
async function advanceScheduleOnly(
  config: typeof recurringInvoices.$inferSelect,
): Promise<void> {
  const nextInvoiceDate = calculateNextInvoiceDate(
    config.nextInvoiceDate,
    config.scheduleType,
    config.scheduleDay,
    config.timezone,
  )
  await db
    .update(recurringInvoices)
    .set({ nextInvoiceDate })
    .where(eq(recurringInvoices.id, config.id))
}

// ────────────────────────────────────────────────────────────
// Delivery routing + QuickBooks push
// ────────────────────────────────────────────────────────────

/**
 * Push a generated invoice to QuickBooks. On success the invoice becomes
 * `ready_for_review` + synced; auto-send invoices are then emailed, and
 * SYSTEM invoices without a client email get an approval request instead.
 */
async function routeGeneratedInvoice(
  invoiceId: string,
  orgId: string,
  config: typeof recurringInvoices.$inferSelect,
): Promise<void> {
  try {
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1)
    if (!inv) return

    const integration = await db.query.integrations.findFirst({
      where: and(
        eq(integrations.organizationId, orgId),
        eq(integrations.provider, 'quickbooks'),
      ),
    })
    if (!integration || !integration.accessTokenEncrypted || !integration.externalAccountId) {
      throw new Error('QuickBooks integration missing or incomplete')
    }
    if (!config.quickbooksCustomerId) {
      throw new Error('QuickBooks customer mapping missing')
    }

    await db.update(invoices)
      .set({ syncStatus: 'syncing', status: 'syncing' })
      .where(eq(invoices.id, invoiceId))

    const { decryptToken } = await import('@/lib/integrations/crypto')
    const accessToken = decryptToken(integration.accessTokenEncrypted)
    const { QuickBooksProvider } = await import('@/lib/integrations/providers/quickbooks')
    const qb = new QuickBooksProvider(accessToken, integration.externalAccountId)

    const lineItemsRaw = JSON.parse(inv.lineItems || '[]')

    const qbInvoiceData = {
      CustomerRef: {
        value: config.quickbooksCustomerId
      },
      DocNumber: inv.invoiceNumber,
      TxnDate: inv.issueDate.toISOString().split('T')[0],
      DueDate: inv.dueDate.toISOString().split('T')[0],
      Line: lineItemsRaw.map((li: LineItem) => ({
        Description: li.description,
        Amount: (li.quantity * li.unitPrice) / 100, // convert back to dollars for QB API
        DetailType: "SalesItemLineDetail",
        SalesItemLineDetail: {
          Qty: li.quantity,
          UnitPrice: li.unitPrice / 100
        }
      })),
      CustomerMemo: {
        value: inv.customerMessage || ""
      }
    }

    const qbInvoice = await qb.createInvoice(qbInvoiceData)

    await db.update(invoices)
      .set({
        externalId: qbInvoice.Id,
        externalProvider: 'quickbooks',
        status: 'ready_for_review',
        syncStatus: 'synced',
        syncLastError: null,
      })
      .where(eq(invoices.id, invoiceId))

    // ── Post-sync delivery ──
    const [client] = await db.select().from(clients).where(eq(clients.id, inv.clientId)).limit(1)
    const clientName = client?.name || 'Client'
    const clientEmail = client?.email || ''

    if (inv.sendMethod !== 'USER' && clientEmail) {
      // Auto-send: actually deliver via Resend before marking 'sent'.
      await deliverAutoSendInvoice(inv, clientName, clientEmail, orgId)
    } else {
      // SYSTEM without a client email (or manual): queue for review.
      if (inv.sendMethod === 'SYSTEM' && !clientEmail) {
        await db.update(invoices)
          .set({ status: 'ready_for_review' })
          .where(eq(invoices.id, invoiceId))
      }

      const { buildFollowUpPayload } = await import('@/lib/follow-up')
      const payload = buildFollowUpPayload({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientId: inv.clientId,
        clientName,
        clientEmail,
        amountFormatted: `$${(Number(inv.amount) / 100).toFixed(2)}`,
        daysOverdue: 0,
        subject: `Invoice ${inv.invoiceNumber} Ready for Review`,
        body: clientEmail
          ? `Your recurring invoice for ${clientName} is ready to be sent.`
          : `Your recurring invoice for ${clientName} was generated but the client has no email on file. Please add an email to send it.`,
        reasoning: 'Generated from recurring invoice configuration.',
        urgencyLevel: 'gentle' as const,
      })
      const idempotencyKey = `recurring_approval_${inv.id}`

      await db.insert(approvalRequests).values({
        id: randomUUID(),
        organizationId: orgId,
        actionType: 'send_invoice',
        status: 'pending',
        idempotencyKey,
        payload: JSON.stringify(payload),
      }).onConflictDoNothing({ target: approvalRequests.idempotencyKey })
    }
  } catch (err) {
    log.error('recurring.qb_push_failed', { orgId, meta: { invoiceId } }, err)
    await db.update(invoices).set({
      syncStatus: 'failed',
      status: 'failed',
      syncLastError: err instanceof Error ? err.message : 'Unknown QuickBooks sync error',
      syncAttemptCount: sql`sync_attempt_count + 1`
    }).where(eq(invoices.id, invoiceId))
  }
}
