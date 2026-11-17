'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/utils/permissions'
import { db } from '@/db'
import { approvalRequests, activities } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { parseFollowUpPayload } from '@/lib/follow-up'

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

  await db.update(approvalRequests)
    .set({
      status: 'approved',
      payload: JSON.stringify(payload),
      snoozedUntil: null,
    })
    .where(eq(approvalRequests.id, requestId))

  const finalSubject = payload.subject || `Invoice #${payload.invoiceNumber}`
  const finalBody = payload.body || 'Please pay your invoice.'

  try {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)

    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
      console.log('DEMO MODE: Simulated sending email to', payload.clientEmail)
    } else {
      const clientEmail = payload.clientEmail
      if (!clientEmail) {
        throw new Error('Client email address is missing.')
      }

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
      .where(eq(approvalRequests.id, requestId))

    await db.insert(activities).values({
      organizationId: orgId,
      type: 'email_sent',
      description: `Sent payment reminder for Invoice #${payload.invoiceNumber} to ${payload.clientName}`,
      metadata: JSON.stringify(payload),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown network error'
    console.error('Failed to send email via Resend:', error)

    await db.update(approvalRequests)
      .set({ status: 'failed' })
      .where(eq(approvalRequests.id, requestId))

    await db.insert(activities).values({
      organizationId: orgId,
      type: 'email_failed',
      description: `Failed to send email for Invoice #${payload.invoiceNumber}. Reason: ${message}`,
      metadata: JSON.stringify(payload),
    })
  }

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function rejectRequestAction(requestId: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  await db.update(approvalRequests)
    .set({ status: 'rejected', snoozedUntil: null })
    .where(and(eq(approvalRequests.id, requestId), eq(approvalRequests.organizationId, orgId)))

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

  await db.update(approvalRequests)
    .set({
      status: 'pending',
      snoozedUntil,
    })
    .where(and(eq(approvalRequests.id, requestId), eq(approvalRequests.organizationId, orgId)))

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'action_snoozed',
    description: `Snoozed proposed AI reminder until ${snoozedUntil.toLocaleDateString()}`,
  })

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard')
  return { success: true }
}
