import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { invoices, clients, approvalRequests, organizations } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { generateAndPersistRecommendations } from '@/lib/recommendation-engine'
import { Invoice, Client } from '@/lib/financial-intelligence'
import { aiEngine } from '@/lib/ai/openai'
import { buildFollowUpPayload } from '@/lib/follow-up'
import { syncQuickBooksOrganization } from '@/lib/integrations/sync/quickbooks-sync'
import { processRecurringInvoices } from '@/lib/recurring-cron'
import { runSubscriptionSweep } from '@/lib/billing-sweep'
import { log } from '@/lib/logger'
import { pingHeartbeat } from '@/lib/heartbeat'
import { purgeOldPageViews } from '@/lib/visitor-stats'

/**
 * Scheduled scan: QuickBooks sync → recurring invoice generation →
 * overdue follow-up approvals → Nova recommendations.
 *
 * Auth: `Authorization: Bearer ${CRON_SECRET}` (Vercel Cron standard)
 * or legacy `x-nova-secret` header (kept for the Nova microservice).
 *
 * Scale notes:
 * - Orgs are processed one at a time with per-org error isolation: one
 *   failing org no longer aborts the whole scan.
 * - Batch-capable via ?cursor=<offset>: a scheduler can loop
 *   `GET /api/cron/scan?cursor=N` while `nextCursor` is non-null instead of
 *   one unbounded request over every organization.
 */

const ORG_BATCH_SIZE = 10
const MAX_MS = 50_000 // stay under typical 60s serverless limits

export async function POST(request: NextRequest) {
  return handleScan(request)
}

export async function GET(request: NextRequest) {
  return handleScan(request)
}

async function handleScan(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const cursorParam = request.nextUrl.searchParams.get('cursor')
  const cursor = cursorParam ? Math.max(0, parseInt(cursorParam, 10) || 0) : 0
  const invocationId = randomUUID()

  try {
    log.info('cron.scan_started', { requestId: invocationId, meta: { cursor } })

    // Housekeeping: drop visitor analytics older than the retention window (first batch only).
    if (cursor === 0) {
      await purgeOldPageViews().catch((err) => log.warn('cron.page_views_purge_failed', { requestId: invocationId, meta: { error: err instanceof Error ? err.message : String(err) } }))
    }

    // Subscription sweep first: enforcement (past_due / downgrades) must be
    // applied before this batch's invoice generation runs against plan limits.
    const sweep = await runSubscriptionSweep()
    if (sweep.changed > 0 || sweep.truncated) {
      log.info('cron.subscription_sweep', {
        requestId: invocationId,
        meta: { scanned: sweep.scanned, changed: sweep.changed, actions: sweep.actions, truncated: sweep.truncated },
      })
    }

    const orgs = await db
      .select({ id: organizations.id })
      .from(organizations)
      .orderBy(organizations.id)
      .limit(ORG_BATCH_SIZE)
      .offset(cursor)

    if (orgs.length === 0) {
      await pingHeartbeat(true, { processed: 0, errors: 0 })
      return NextResponse.json({ message: 'Scan complete.', processed: 0, nextCursor: null })
    }

    const startedAt = Date.now()
    let totalProcessed = 0
    const orgErrors: { orgId: string; error: string }[] = []
    let nextCursor: number | null = cursor + orgs.length

    for (const { id: orgId } of orgs) {
      // Soft time budget: stop early and report a resume cursor rather than
      // risk the invocation being killed mid-flight.
      if (Date.now() - startedAt > MAX_MS) break

      try {
        const created = await scanOrganization(orgId)
        totalProcessed += created
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        console.error(`[cron] Scan failed for org ${orgId}:`, error)
        orgErrors.push({ orgId, error: message })
      }
    }

    // If we broke out on the time budget, resume from where we stopped.
    const processedCount = totalProcessed >= 0 && orgErrors.length < orgs.length
      ? orgs.length - orgErrors.length
      : 0
    if (processedCount < orgs.length) {
      nextCursor = cursor + processedCount
    }

    log.info('cron.scan_complete', {
      requestId: invocationId,
      meta: {
        cursor,
        processed: totalProcessed,
        orgsScanned: processedCount,
        nextCursor,
        errors: orgErrors.length,
        billingSweep: {
          scanned: sweep.scanned,
          changed: sweep.changed,
          truncated: sweep.truncated,
        },
      },
    })

    // Dead-man switch: a successful (or per-org-degraded but handled) run
    // still pings success — the monitor alerts on SILENCE, not on errors.
    await pingHeartbeat(true, { processed: totalProcessed, errors: orgErrors.length })

    return NextResponse.json({
      message: `Scan batch complete. Created ${totalProcessed} approvals.`,
      processed: totalProcessed,
      orgsScanned: processedCount,
      nextCursor,
      orgErrors,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    log.error('cron.scan_failed', { requestId: invocationId, meta: { cursor } }, error)
    await pingHeartbeat(false)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

function isAuthorized(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET
  const novaSecret = process.env.NOVA_AI_SECRET

  const authHeader = request.headers.get('authorization') || ''
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true

  const legacySecret = request.headers.get('x-nova-secret')
  if (novaSecret && legacySecret && legacySecret === novaSecret) return true

  return false
}

async function scanOrganization(orgId: string): Promise<number> {
  let created = 0

  // Auto-sync QuickBooks if connected
  // Poll QuickBooks at most every N minutes (webhooks give real-time updates); keeps API usage low.
  try {
    const minInterval = Number(process.env.QUICKBOOKS_SYNC_INTERVAL_MINUTES) || 30
    await syncQuickBooksOrganization(orgId, { minIntervalMinutes: minInterval })
  } catch (error) {
    const expected =
      error instanceof Error &&
      ['QuickBooksNotConnectedError', 'QuickBooksReconnectRequiredError'].includes(error.name)
    if (!expected) log.error('cron.qb_sync_failed', { orgId }, error)
  }

  // Process recurring invoices
  try {
    await processRecurringInvoices(orgId)
  } catch (error) {
    log.error('cron.recurring_process_failed', { orgId }, error)
  }

  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1)
  if (!org) return 0

  const allInvoices = await db.select().from(invoices).where(eq(invoices.organizationId, orgId))
  const allClients = await db.select().from(clients).where(eq(clients.organizationId, orgId))
  const clientById = new Map(allClients.map((c) => [c.id, c]))

  const pendingApprovals = await db
    .select()
    .from(approvalRequests)
    .where(eq(approvalRequests.organizationId, orgId))

  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]

  for (const invoice of allInvoices) {
    if (invoice.status === 'paid' || invoice.status === 'draft') continue

    const dueDate = new Date(invoice.dueDate)
    const isOverdue = today > dueDate

    if (isOverdue && invoice.status !== 'overdue') {
      await db.update(invoices)
        .set({ status: 'overdue' })
        .where(eq(invoices.id, invoice.id))
    }

    if (!isOverdue) continue

    const alreadyPending = pendingApprovals.some((r) => {
      if (r.status !== 'pending') return false
      try {
        const payload = JSON.parse(r.payload || '{}')
        return payload.invoiceId === invoice.id
      } catch {
        return false
      }
    })
    if (alreadyPending) continue

    const client = clientById.get(invoice.clientId)
    if (!client) continue

    const diffDays = Math.max(
      1,
      Math.ceil(Math.abs(today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)),
    )

    let urgency: 'gentle' | 'firm' | 'urgent' | 'final' = 'gentle'
    if (diffDays > 21) urgency = 'urgent'
    else if (diffDays > 7) urgency = 'firm'

    const followUp = await aiEngine.generateInvoiceFollowUp({
      clientName: client.name,
      clientCompany: client.company,
      clientEmail: client.email,
      invoiceNumber: invoice.invoiceNumber,
      amountFormatted: `$${(Number(invoice.amount) / 100).toFixed(2)} ${invoice.currency}`,
      dueDate: dueDate.toLocaleDateString(),
      daysOverdue: diffDays,
      urgency,
      customRules: org.novaCustomRules ?? '',
      whiteLabel: org.whiteLabelEmails ?? false,
    })

    const payload = buildFollowUpPayload({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      amountFormatted: `$${(Number(invoice.amount) / 100).toFixed(2)}`,
      daysOverdue: diffDays,
      subject: followUp.subject,
      body: followUp.body,
      reasoning: followUp.reasoning,
      urgencyLevel: followUp.urgencyLevel,
    })

    const idempotencyKey = `invoice_${invoice.id}_overdue_followup_${todayStr}`

    await db.insert(approvalRequests).values({
      id: randomUUID(),
      organizationId: orgId,
      actionType: 'send_payment_reminder',
      status: 'pending',
      idempotencyKey,
      payload: JSON.stringify(payload),
    }).onConflictDoNothing({ target: approvalRequests.idempotencyKey })

    created++
  }

  const typedInvoices: Invoice[] = allInvoices.map((i) => ({
    id: i.id,
    clientId: i.clientId,
    amount: i.amount,
    issueDate: new Date(i.issueDate),
    dueDate: new Date(i.dueDate),
    status: i.status,
    invoiceNumber: i.invoiceNumber,
    paidAt: i.paidAt ? new Date(i.paidAt) : null,
  }))
  const typedClients: Client[] = allClients.map((c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
  }))

  await generateAndPersistRecommendations(orgId, typedInvoices, typedClients)

  return created
}
