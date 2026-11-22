import { describe, expect, it } from 'vitest'
import {
  canAutoSendRecurringInvoice,
  isInvoiceSendable,
  isQuickBooksInvoiceLink,
} from '@/lib/approval-safety'

describe('isInvoiceSendable', () => {
  it.each(['sent', 'overdue'])(
    'permits a positive-balance reminder for %s invoices',
    (status) => expect(isInvoiceSendable('send_payment_reminder', status, 12500)).toBe(true),
  )

  it.each(['draft', 'paid', 'voided', 'disputed', 'failed', 'ready_for_review', 'syncing'])(
    'blocks reminder dispatch for %s invoices',
    (status) => expect(isInvoiceSendable('send_payment_reminder', status, 12500)).toBe(false),
  )

  it('permits only ready-for-review invoices for invoice dispatch', () => {
    expect(isInvoiceSendable('send_invoice', 'ready_for_review', 12500)).toBe(true)
    expect(isInvoiceSendable('send_invoice', 'sent', 12500)).toBe(false)
    expect(isInvoiceSendable('send_invoice', 'email_sending', 12500)).toBe(false)
  })

  it.each([0, -1, 0.5, Number.NaN])('blocks invalid invoice amounts: %s', (amount) => {
    expect(isInvoiceSendable('send_invoice', 'ready_for_review', amount)).toBe(false)
  })

  it('blocks unknown approval action types', () => {
    expect(isInvoiceSendable('unknown', 'sent', 12500)).toBe(false)
  })
})

describe('recurring invoice email authorization', () => {
  const validLink = 'https://app.qbo.intuit.com/app/invoice?txnId=123'

  it('accepts HTTPS QuickBooks-hosted invoice links only', () => {
    expect(isQuickBooksInvoiceLink(validLink)).toBe(true)
    expect(isQuickBooksInvoiceLink('http://app.qbo.intuit.com/invoice')).toBe(false)
    expect(isQuickBooksInvoiceLink('https://example.com/invoice')).toBe(false)
    expect(isQuickBooksInvoiceLink('javascript:alert(1)')).toBe(false)
  })

  it('requires opt-in, a prior real human-approved send, the same recipient, and a valid link', () => {
    const base = {
      autoSendEnabled: true,
      hasPriorHumanApprovedSend: true,
      approvedRecipient: 'client@example.com',
      currentRecipient: 'CLIENT@example.com',
      invoiceLink: validLink,
    }
    expect(canAutoSendRecurringInvoice(base)).toBe(true)
    expect(canAutoSendRecurringInvoice({ ...base, autoSendEnabled: false })).toBe(false)
    expect(canAutoSendRecurringInvoice({ ...base, hasPriorHumanApprovedSend: false })).toBe(false)
    expect(canAutoSendRecurringInvoice({ ...base, currentRecipient: 'other@example.com' })).toBe(false)
    expect(canAutoSendRecurringInvoice({ ...base, invoiceLink: null })).toBe(false)
    // Demo-mode simulated sends do not create the required real-approval marker.
    expect(canAutoSendRecurringInvoice({ ...base, hasPriorHumanApprovedSend: false })).toBe(false)
  })
})
