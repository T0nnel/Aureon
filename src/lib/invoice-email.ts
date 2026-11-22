import { isQuickBooksInvoiceLink } from './approval-safety'

export function buildInvoiceEmail(input: {
  clientName: string
  invoiceNumber: string
  amountFormatted: string
  dueDate: string
  invoiceLink: string
}) {
  if (!isQuickBooksInvoiceLink(input.invoiceLink)) {
    throw new Error('A valid QuickBooks invoice link is required before sending.')
  }

  return {
    subject: `Invoice ${input.invoiceNumber}`,
    text: [
      `Hello ${input.clientName},`,
      '',
      `Your invoice ${input.invoiceNumber} for ${input.amountFormatted} is ready. It is due on ${input.dueDate}.`,
      '',
      'View and pay your invoice:',
      input.invoiceLink,
      '',
      'Thank you,',
      'Finance team',
    ].join('\n'),
  }
}
