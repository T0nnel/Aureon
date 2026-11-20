'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/utils/permissions'
import { db } from '@/db'
import { approvalRequests, activities, invoices, clients } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { parseFollowUpPayload } from '@/lib/follow-up'
import { isInvoiceSendable } from '@/lib/approval-safety'

export async function approveRequestAction(requestId: string, editedBody?: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  const [req] = await db
    .select()
    .from(approvalRequests)
    .where(and(eq(approvalRequests.id, requestId), eq(approvalRequests.organizationId, orgId)))
    .limit(1)

  if (!req) throw new Error('Request not found')

  const parsed = parseFollowUpPayload(req.payload)
  const payload = {
    ...parsed,
    body: editedBody?.trim() ? editedBody : parsed.body,
  }

  const claimed = await db.update(approvalRequests)
    .set({
      status: 'approved',
      payload: JSON.stringify(payload),
      snoozedUntil: null,
    })
    .where(and(
      eq(approvalRequests.id, requestId),
      eq(approvalRequests.organizationId, orgId),
      eq(approvalRequests.status, 'pending'),
    ))
    .returning({ id: approvalRequests.id })
  if (claimed.length === 0) return { success: false, error: 'This request is no longer pending.' }

  const finalSubject = payload.subject || `Invoice #${payload.invoiceNumber}`
  const finalBody = payload.body || 'Please pay your invoice.'

  try {
    const clientEmail = payload.clientEmail
    if (!clientEmail) throw new Error('Client email address is missing.')

    const [invoice] = await db.select().from(invoices).where(and(
      eq(invoices.id, payload.invoiceId),
      eq(invoices.organizationId, orgId),
    )).limit(1)
    if (!invoice) throw new Error('Invoice no longer exists in this workspace.')
    if (!isInvoiceSendable(req.actionType, invoice.status, invoice.amount)) {
      throw new Error('Invoice state or amount is not eligible for sending; review it again.')
    }
    const [client] = await db.select().from(clients).where(and(
      eq(clients.id, invoice.clientId),
      eq(clients.organizationId, orgId),
    )).limit(1)
    if (!client?.email || client.email.trim().toLowerCase() !== clientEmail.trim().toLowerCase()) {
      throw new Error('The client recipient changed or is unavailable; create a fresh review.')
    }
    if (payload.amountFormatted !== `$${(Number(invoice.amount) / 100).toFixed(2)}`) {
      throw new Error('Invoice amount changed since this draft; create a fresh review.')
    }

    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)

    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
      console.log('DEMO MODE: Simulated sending email to', payload.clientEmail)
    } else {
      const { error: resendError } = await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || 'Nova from Aureon <nova@aureon.ai>',
        to: clientEmail,
        subject: finalSubject,
        text: finalBody,
      })

      if (resendError) {
        throw new Error(resendError.message)
      }
    }

    await db.update(approvalRequests)
      .set({ status: 'sent' })
      .where(and(
        eq(approvalRequests.id, requestId),
        eq(approvalRequests.organizationId, orgId),
        eq(approvalRequests.status, 'approved'),
      ))

    await db.insert(activities).values({
      organizationId: orgId,
      type: 'email_sent',
      description: `Sent payment reminder for Invoice #${payload.invoiceNumber} to ${payload.clientName}`,
      metadata: JSON.stringify(payload),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown network error'
    console.error('Failed to send approved email; request requires reconciliation.')

    await db.update(approvalRequests)
      .set({ status: 'failed' })
      .where(and(
        eq(approvalRequests.id, requestId),
        eq(approvalRequests.organizationId, orgId),
        eq(approvalRequests.status, 'approved'),
      ))

    await db.insert(activities).values({
      organizationId: orgId,
      type: 'email_failed',
      description: `Email dispatch failed or is uncertain for Invoice #${payload.invoiceNumber}; manual reconciliation required.`,
      metadata: JSON.stringify({ requestId, invoiceId: payload.invoiceId, error: message }),
    })
    revalidatePath('/dashboard/approvals')
    return { success: false, error: 'Email dispatch failed or could not be confirmed. Do not retry until reconciled.' }
  }

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function rejectRequestAction(requestId: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  const updated = await db.update(approvalRequests)
    .set({ status: 'rejected', snoozedUntil: null })
    .where(and(
      eq(approvalRequests.id, requestId),
      eq(approvalRequests.organizationId, orgId),
      eq(approvalRequests.status, 'pending'),
    ))
    .returning({ id: approvalRequests.id })
  if (updated.length === 0) return { success: false, error: 'This request is no longer pending.' }

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'action_rejected',
    description: `Rejected proposed AI action #${requestId.substring(0, 8)}`,
  })

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function snoozeRequestAction(requestId: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  const snoozedUntil = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)

  const updated = await db.update(approvalRequests)
    .set({
      status: 'pending',
      snoozedUntil,
    })
    .where(and(
      eq(approvalRequests.id, requestId),
      eq(approvalRequests.organizationId, orgId),
      eq(approvalRequests.status, 'pending'),
    ))
    .returning({ id: approvalRequests.id })
  if (updated.length === 0) return { success: false, error: 'This request is no longer pending.' }

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'action_snoozed',
    description: `Snoozed proposed AI reminder until ${snoozedUntil.toLocaleDateString()}`,
  })

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')
  return { success: true }
}
