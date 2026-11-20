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
