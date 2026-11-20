import { describe, expect, it } from 'vitest'
import { isInvoiceSendable } from '@/lib/approval-safety'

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
  })

  it.each([0, -1, 0.5, Number.NaN])('blocks invalid invoice amounts: %s', (amount) => {
    expect(isInvoiceSendable('send_invoice', 'ready_for_review', amount)).toBe(false)
  })

  it('blocks unknown approval action types', () => {
    expect(isInvoiceSendable('unknown', 'sent', 12500)).toBe(false)
  })
})
