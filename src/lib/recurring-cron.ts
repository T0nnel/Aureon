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
import { eq, lte, and, sql, inArray, desc } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import {
  calculateNextInvoiceDate,
  calculateDueDate,
  formatBillingPeriod,
  substituteVariables,
  LineItem,
} from './recurring-invoices'
import { log } from './logger'
import { sendEmail } from './email'
import { buildInvoiceEmail } from './invoice-email'
import { canAutoSendRecurringInvoice, isQuickBooksInvoiceLink } from './approval-safety'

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
      // A stored autoSend flag cannot authorize delivery by itself. The approval
      // action enables it only after the first real human-reviewed send succeeds.
      sendMethod: 'USER',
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

  // ── Delivery routing (QuickBooks push, then human approval) ──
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

/** Push to QuickBooks, then review the first send or gate later automation. */
async function routeGeneratedInvoice(
  invoiceId: string,
  orgId: string,
  config: typeof recurringInvoices.$inferSelect,
): Promise<void> {
  try {
    const [inv] = await db.select().from(invoices).where(
      and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId)),
    ).limit(1)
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

    let quickBooksInvoiceId: string
    if (inv.externalId && inv.externalProvider === 'quickbooks') {
      // Recover after a prior create succeeded but hosted-link retrieval failed.
      // Never create another remote invoice when we already persisted its ID.
      quickBooksInvoiceId = inv.externalId
    } else {
      if (inv.externalId || inv.externalProvider) {
        throw new Error('Invoice is already linked to a different external provider; refusing QuickBooks write.')
      }
      const qbInvoice = await qb.createInvoice(qbInvoiceData, inv.id)
      quickBooksInvoiceId = qbInvoice.Id
      // Persist the remote identity immediately. If the next API call fails,
      // retries can retrieve its link instead of creating a second invoice.
      await db.update(invoices)
        .set({
          externalId: quickBooksInvoiceId,
          externalProvider: 'quickbooks',
          syncStatus: 'syncing',
          updatedAt: new Date(),
        })
        .where(and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId)))
    }

    const invoiceUrl = await qb.getInvoiceLink(quickBooksInvoiceId)
    if (!isQuickBooksInvoiceLink(invoiceUrl)) {
      throw new Error('QuickBooks did not return a hosted invoice link. Check that online invoice payments are enabled before sending.')
    }

    await db.update(invoices)
      .set({
        externalId: quickBooksInvoiceId,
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

    const approvedRecipient = await getPriorApprovedRecurringRecipient(orgId, config.id)
    const autoSendAllowed = canAutoSendRecurringInvoice({
      autoSendEnabled: config.autoSend,
      hasPriorHumanApprovedSend: approvedRecipient !== null,
      approvedRecipient: approvedRecipient?.recipient,
      currentRecipient: clientEmail,
      invoiceLink: invoiceUrl,
    })

    if (autoSendAllowed && clientEmail) {
      await sendRecurringInvoiceAutomatically({
        orgId,
        invoiceId: inv.id,
        clientName,
        clientEmail,
        invoiceNumber: inv.invoiceNumber,
        amountCents: Number(inv.amount),
        currency: inv.currency,
        dueDate: inv.dueDate,
        invoiceUrl,
      })
      return
    }

    {
      const { buildFollowUpPayload } = await import('@/lib/follow-up')
      const payload = buildFollowUpPayload({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientId: inv.clientId,
        clientName,
        clientEmail,
        invoiceUrl,
        amountFormatted: `$${(Number(inv.amount) / 100).toFixed(2)}`,
        daysOverdue: 0,
        subject: `Invoice ${inv.invoiceNumber} Ready for Review`,
        body: clientEmail
          ? `Hello ${clientName},\n\nInvoice ${inv.invoiceNumber} for ${(Number(inv.amount) / 100).toFixed(2)} ${inv.currency} is ready for your review. It is due on ${new Date(inv.dueDate).toLocaleDateString()}. Please use the payment instructions shown on your invoice. If you have already paid, please disregard this message.\n\nThank you,\nFinance team`
          : `Invoice ${inv.invoiceNumber} was generated, but no customer email is on file. Add and verify the recipient before creating a customer message.`,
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


async function getPriorApprovedRecurringRecipient(
  orgId: string,
  recurringInvoiceId: string,
): Promise<{ recipient: string | null } | null> {
  const requests = await db.select({ payload: approvalRequests.payload })
    .from(approvalRequests)
    .where(and(
      eq(approvalRequests.organizationId, orgId),
      eq(approvalRequests.actionType, 'send_invoice'),
      eq(approvalRequests.status, 'sent'),
    ))
    .orderBy(desc(approvalRequests.createdAt))
    .limit(250)

  const approvedPayloads: Array<{ invoiceId: string; clientEmail: string | null }> = []
  for (const request of requests) {
    try {
      const payload = JSON.parse(request.payload || '{}') as Record<string, unknown>
      if (payload.deliveryMode !== 'human-approved' || typeof payload.invoiceId !== 'string') continue
      approvedPayloads.push({
        invoiceId: payload.invoiceId,
        clientEmail: typeof payload.clientEmail === 'string' ? payload.clientEmail : null,
      })
    } catch {
      // Ignore malformed historic payloads; they cannot authorize automation.
    }
  }

  const candidateIds = [...new Set(approvedPayloads.map((payload) => payload.invoiceId))]
  if (candidateIds.length === 0) return null

  const priorInvoices = await db.select({ id: invoices.id })
    .from(invoices)
    .where(and(
      eq(invoices.organizationId, orgId),
      eq(invoices.recurringInvoiceId, recurringInvoiceId),
      inArray(invoices.id, candidateIds),
    ))
  const matchingIds = new Set(priorInvoices.map((invoice) => invoice.id))
  const approvedPayload = approvedPayloads.find((payload) => matchingIds.has(payload.invoiceId))
  return approvedPayload ? { recipient: approvedPayload.clientEmail } : null
}

async function sendRecurringInvoiceAutomatically(input: {
  orgId: string
  invoiceId: string
  clientName: string
  clientEmail: string
  invoiceNumber: string
  amountCents: number
  currency: string
  dueDate: Date
  invoiceUrl: string
}): Promise<void> {
  const claim = await db.update(invoices)
    .set({ status: 'email_sending' })
    .where(and(
      eq(invoices.id, input.invoiceId),
      eq(invoices.organizationId, input.orgId),
      eq(invoices.status, 'ready_for_review'),
    ))
    .returning({ id: invoices.id })
  if (claim.length === 0) return

  try {
    const email = buildInvoiceEmail({
      clientName: input.clientName,
      invoiceNumber: input.invoiceNumber,
      amountFormatted: new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: input.currency,
      }).format(input.amountCents / 100),
      dueDate: input.dueDate.toLocaleDateString('en-US'),
      invoiceLink: input.invoiceUrl,
    })
    const result = await sendEmail({ to: input.clientEmail, ...email })
    if (!result.success) throw new Error(result.error || 'Email provider did not confirm delivery.')

    const sentInvoice = await db.update(invoices)
      .set({ status: 'sent', syncLastError: null })
      .where(and(
        eq(invoices.id, input.invoiceId),
        eq(invoices.organizationId, input.orgId),
        eq(invoices.status, 'email_sending'),
      ))
      .returning({ id: invoices.id })
    if (sentInvoice.length === 0) {
      throw new Error('Invoice state changed after provider dispatch; reconcile before retrying.')
    }

    try {
      await db.insert(activities).values({
        organizationId: input.orgId,
        type: 'email_sent',
        description: `${result.simulated ? 'Simulated' : 'Sent'} recurring invoice #${input.invoiceNumber} to ${input.clientName}`,
        metadata: JSON.stringify({ invoiceId: input.invoiceId, invoiceNumber: input.invoiceNumber, clientEmail: input.clientEmail }),
      })
    } catch (activityError) {
      console.error('Recurring invoice email succeeded but activity logging failed:', activityError)
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown email delivery error'
    await db.update(invoices)
      .set({
        status: 'failed',
        syncStatus: 'synced',
        syncLastError: `Invoice email failed or is uncertain; reconcile delivery before retrying. ${message}`,
      })
      .where(and(
        eq(invoices.id, input.invoiceId),
        eq(invoices.organizationId, input.orgId),
        eq(invoices.status, 'email_sending'),
      ))
    await db.insert(activities).values({
      organizationId: input.orgId,
      type: 'email_failed',
      description: `Recurring invoice email failed or is uncertain for Invoice #${input.invoiceNumber}; reconcile before retrying.`,
      metadata: JSON.stringify({ invoiceId: input.invoiceId, invoiceNumber: input.invoiceNumber, error: message }),
    })
  }
}
