/** Only these invoice states may be used for the corresponding approved send action. */
export function isInvoiceSendable(actionType: string, status: string, amountCents: number): boolean {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return false
  const normalizedStatus = status.toLowerCase()
  if (actionType === 'send_payment_reminder') {
    return normalizedStatus === 'sent' || normalizedStatus === 'overdue'
  }
  if (actionType === 'send_invoice') return normalizedStatus === 'ready_for_review'
  return false
}

export function isQuickBooksInvoiceLink(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    return url.protocol === 'https:' && (
      host === 'intuit.com' || host.endsWith('.intuit.com') ||
      host === 'quickbooks.com' || host.endsWith('.quickbooks.com')
    )
  } catch {
    return false
  }
}

export function canAutoSendRecurringInvoice(input: {
  autoSendEnabled: boolean
  hasPriorHumanApprovedSend: boolean
  approvedRecipient: string | null | undefined
  currentRecipient: string | null | undefined
  invoiceLink: unknown
}): boolean {
  return input.autoSendEnabled &&
    input.hasPriorHumanApprovedSend &&
    Boolean(input.approvedRecipient?.trim()) &&
    input.approvedRecipient!.trim().toLowerCase() === input.currentRecipient?.trim().toLowerCase() &&
    isQuickBooksInvoiceLink(input.invoiceLink)
}
