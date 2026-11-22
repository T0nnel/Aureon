import { isQuickBooksInvoiceLink } from './approval-safety'

export type FollowUpPayload = {
  invoiceId: string
  invoiceNumber: string
  clientId?: string
  clientName: string
  clientEmail: string | null
  invoiceUrl?: string
  amountFormatted: string
  daysOverdue: number
  subject: string
  body: string
  reasoning: string
  urgencyLevel: string
}

export function buildFollowUpPayload(input: FollowUpPayload): FollowUpPayload {
  return {
    invoiceId: input.invoiceId,
    invoiceNumber: input.invoiceNumber,
    clientId: input.clientId,
    clientName: input.clientName,
    clientEmail: input.clientEmail ?? null,
    invoiceUrl: isQuickBooksInvoiceLink(input.invoiceUrl) ? input.invoiceUrl : undefined,
    amountFormatted: input.amountFormatted,
    daysOverdue: input.daysOverdue,
    subject: input.subject,
    body: input.body,
    reasoning: input.reasoning,
    urgencyLevel: input.urgencyLevel,
  }
}

export function parseFollowUpPayload(raw: string | null): FollowUpPayload {
  let data: Record<string, unknown> = {}
  try {
    data = JSON.parse(raw || '{}') as Record<string, unknown>
  } catch {
    data = {}
  }

  const draft =
    data.draft && typeof data.draft === 'object'
      ? (data.draft as Record<string, unknown>)
      : {}

  return {
    invoiceId: String(data.invoiceId ?? ''),
    invoiceNumber: String(data.invoiceNumber ?? ''),
    clientId: data.clientId ? String(data.clientId) : undefined,
    clientName: String(data.clientName ?? 'Client'),
    clientEmail: (data.clientEmail as string | null) ?? null,
    invoiceUrl: isQuickBooksInvoiceLink(data.invoiceUrl) ? data.invoiceUrl : undefined,
    amountFormatted: String(data.amountFormatted ?? ''),
    daysOverdue: Number(data.daysOverdue ?? 0),
    subject: String(data.subject || draft.subject || `Invoice #${data.invoiceNumber ?? ''}`),
    body: String(data.body || draft.body || ''),
    reasoning: String(data.reasoning || draft.reasoning || ''),
    urgencyLevel: String(data.urgencyLevel || draft.urgency_level || ''),
  }
}

export function isApprovalSnoozed(
  request: { status: string | null; snoozedUntil?: Date | string | null },
  now = new Date(),
) {
  if (!request.snoozedUntil) return false
  return new Date(request.snoozedUntil).getTime() > now.getTime()
}

export function isApprovalPendingAction(
  request: { status: string | null; snoozedUntil?: Date | string | null },
  now = new Date(),
) {
  if (request.status !== 'pending' && request.status !== 'snoozed') return false
  return !isApprovalSnoozed(request, now)
}
