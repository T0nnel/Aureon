'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/utils/permissions'
import { db } from '@/db'
import { invoices, clients, aiAgents, aiTasks, approvalRequests, activities, paymentPromises, organizations } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { aiEngine } from '@/lib/ai/openai'
import { buildFollowUpPayload } from '@/lib/follow-up'
import { assertCanAddInvoices } from '@/lib/plans.server'

export async function createInvoiceAction(formData: FormData) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager', 'member'])

  const clientId = String(formData.get('clientId') || '').trim()
  const invoiceNumber = String(formData.get('invoiceNumber') || '').trim()
  const amountDollars = Number(formData.get('amount'))
  const currency = String(formData.get('currency') || 'USD').toUpperCase()
  const dueDateStr = String(formData.get('dueDate') || '').trim()
  const status = String(formData.get('status') || 'sent')

  if (!clientId || !invoiceNumber || !dueDateStr || !Number.isFinite(amountDollars) || amountDollars <= 0 || !Number.isSafeInteger(Math.round(amountDollars * 100)) || Math.round(amountDollars * 100) < 1) {
    throw new Error('Enter a client, invoice number, amount greater than $0, and due date.')
  }
  if (invoiceNumber.length > 80) throw new Error('Invoice number must be 80 characters or fewer.')
  if (currency !== 'USD') throw new Error('Aureon currently records manual invoices in USD.')
  if (!['draft', 'sent', 'paid'].includes(status)) throw new Error('Choose a valid invoice status.')

  const [client] = await db.select({ id: clients.id }).from(clients).where(
    and(eq(clients.id, clientId), eq(clients.organizationId, orgId)),
  ).limit(1)
  if (!client) throw new Error('Choose a client in your workspace.')

  const duplicate = await db.select({ id: invoices.id }).from(invoices).where(
    and(eq(invoices.organizationId, orgId), eq(invoices.invoiceNumber, invoiceNumber)),
  ).limit(1)
  if (duplicate.length > 0) throw new Error('That invoice number already exists in this workspace.')

  const amountCents = Math.round(amountDollars * 100)
  const dueDate = new Date(dueDateStr)
  if (Number.isNaN(dueDate.getTime())) throw new Error('Enter a valid due date.')
  const issueDate = new Date()

  let computedStatus = status
  if (dueDate < new Date() && status !== 'paid' && status !== 'draft') {
    computedStatus = 'overdue'
  }

  if (computedStatus !== 'paid') {
    await assertCanAddInvoices(orgId, 1)
  }

  const [newInv] = await db.insert(invoices).values({
    organizationId: orgId,
    clientId,
    invoiceNumber,
    amount: amountCents,
    currency,
    issueDate,
    dueDate,
    status: computedStatus,
    paidAt: computedStatus === 'paid' ? new Date() : null,
  }).returning()

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'invoice_created',
    description: `Created invoice #${invoiceNumber} for $${amountDollars.toFixed(2)} (${computedStatus})`,
  })

  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/approvals')
  return { success: true, invoice: newInv }
}

export async function updateInvoiceStatusAction(invoiceId: string, status: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])
  if (!['draft', 'sent', 'overdue', 'paid'].includes(status)) {
    throw new Error('Choose a valid invoice status.')
  }

  const [existing] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId)))
    .limit(1)

  if (!existing) throw new Error('Invoice not found')

  if (existing.status === 'paid' && status !== 'paid') {
    await assertCanAddInvoices(orgId, 1)
  }

  await db.update(invoices)
    .set({
      status,
      paidAt: status === 'paid' ? (existing.paidAt ?? new Date()) : null,
    })
    .where(and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId)))

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'invoice_status_updated',
    description: `Updated invoice status to ${status}`,
  })

  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function deleteInvoiceAction(invoiceId: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  await db.delete(invoices).where(
    and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId))
  )

  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function addPaymentPromiseAction(invoiceId: string, clientId: string, amount: number, expectedDateStr: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager', 'member'])

  if (!Number.isInteger(amount) || amount < 1) throw new Error('Enter a valid promised payment amount.')
  const expectedPaymentDate = new Date(expectedDateStr)
  if (!expectedDateStr || Number.isNaN(expectedPaymentDate.getTime())) throw new Error('Enter a valid expected payment date.')
  const [invoice] = await db.select({ clientId: invoices.clientId }).from(invoices).where(
    and(eq(invoices.id, invoiceId), eq(invoices.organizationId, orgId)),
  ).limit(1)
  if (!invoice || invoice.clientId !== clientId) throw new Error('Choose an invoice and client in your workspace.')

  await db.insert(paymentPromises).values({
    organizationId: orgId,
    invoiceId,
    clientId,
    amount,
    expectedPaymentDate,
    status: 'waiting'
  })

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'payment_promise_added',
    description: `Logged a payment promise for invoice to be paid by ${expectedDateStr}`,
  })

  revalidatePath('/dashboard/invoices')
  return { success: true }
}

export async function runNovaScanAction() {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  // Get or seed Nova agent
  let [agent] = await db.select().from(aiAgents).where(and(eq(aiAgents.organizationId, orgId), eq(aiAgents.name, 'Nova'))).limit(1)
  if (!agent) {
    const [newAgent] = await db.insert(aiAgents).values({
      organizationId: orgId,
      name: 'Nova',
      role: 'AI Finance Assistant',
      configuration: JSON.stringify({ tone: 'professional' }),
      status: 'active',
    }).returning()
    agent = newAgent
  }

  // Fetch org to get custom rules
  const org = await db.query.organizations.findFirst({
    where: eq(organizations.id, orgId)
  })

  // Find all unpaid or overdue invoices
  const unpaidInvoices = await db
    .select({
      invoice: invoices,
      client: clients,
    })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .where(and(eq(invoices.organizationId, orgId)))

  const now = new Date()
  let generatedCount = 0

  const pendingRequests = await db.select().from(approvalRequests).where(
    and(
      eq(approvalRequests.organizationId, orgId),
      eq(approvalRequests.status, 'pending')
    )
  )

  const activePromises = await db.select().from(paymentPromises).where(
    and(
      eq(paymentPromises.organizationId, orgId),
      eq(paymentPromises.status, 'waiting')
    )
  )

  for (const { invoice: inv, client } of unpaidInvoices) {
    if (inv.status === 'paid' || inv.status === 'draft') continue

    const dueDate = new Date(inv.dueDate)
    const diffTime = now.getTime() - dueDate.getTime()
    const daysOverdue = Math.floor(diffTime / (1000 * 60 * 60 * 24))

    if (daysOverdue > 0 && inv.status !== 'overdue') {
      await db.update(invoices).set({ status: 'overdue' }).where(eq(invoices.id, inv.id))
    }

    let urgency: 'gentle' | 'firm' | 'urgent' | 'final' = 'gentle'
    if (daysOverdue > 21) urgency = 'urgent'
    else if (daysOverdue > 7) urgency = 'firm'

    const promise = activePromises.find(p => p.invoiceId === inv.id)
    let isPromiseBroken = false
    if (promise && promise.expectedPaymentDate < now && inv.status !== 'paid') {
      isPromiseBroken = true
      urgency = 'urgent' // Escalate urgency if promise is broken
    }

    const alreadyPending = pendingRequests.some((r) => {
      try {
        const payload = JSON.parse(r.payload || '{}')
        return payload.invoiceId === inv.id
      } catch {
        return false
      }
    })

    if (!alreadyPending) {
      const followUp = await aiEngine.generateInvoiceFollowUp({
        clientName: client.name,
        clientCompany: client.company,
        clientEmail: client.email,
        invoiceNumber: inv.invoiceNumber,
        amountFormatted: `$${(inv.amount / 100).toFixed(2)} ${inv.currency}`,
        dueDate: dueDate.toLocaleDateString(),
        daysOverdue: Math.max(0, daysOverdue),
        urgency: isPromiseBroken ? 'urgent' : urgency,
        customNote: isPromiseBroken ? `The client explicitly promised to pay this by ${promise!.expectedPaymentDate.toLocaleDateString()} but failed to do so. Mention this broken promise.` : undefined,
        customRules: org?.novaCustomRules ?? '',
        whiteLabel: org?.whiteLabelEmails ?? false,
      })

      const [aiTask] = await db.insert(aiTasks).values({
        organizationId: orgId,
        agentId: agent.id,
        type: 'generate_invoice_follow_up',
        status: 'completed',
        input: JSON.stringify({ invoiceId: inv.id, clientName: client.name }),
        output: JSON.stringify(followUp),
      }).returning()

      const payload = buildFollowUpPayload({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientId: client.id,
        clientName: client.name,
        clientEmail: client.email,
        amountFormatted: `$${(inv.amount / 100).toFixed(2)}`,
        daysOverdue: Math.max(0, daysOverdue),
        subject: followUp.subject,
        body: followUp.body,
        reasoning: followUp.reasoning,
        urgencyLevel: followUp.urgencyLevel,
      })

      await db.insert(approvalRequests).values({
        organizationId: orgId,
        taskId: aiTask.id,
        actionType: 'send_payment_reminder',
        payload: JSON.stringify(payload),
        status: 'pending',
      })

      pendingRequests.push({ payload: JSON.stringify(payload) } as typeof pendingRequests[number])
      generatedCount++
    }
  }

  // Log activity
  await db.insert(activities).values({
    organizationId: orgId,
    agentId: agent.id,
    type: 'nova_scan_executed',
    description: `Nova scanned ${unpaidInvoices.length} invoices and prepared ${generatedCount} follow-up approval drafts`,
  })

  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')

  return { success: true, count: generatedCount }
}
