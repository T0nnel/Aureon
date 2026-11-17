import { describe, it, expect } from 'vitest'
import {
  calculateLineItems,
  calculateNextInvoiceDate,
  calculateDueDate,
  formatBillingPeriod,
  substituteVariables,
  LineItem,
} from '@/lib/recurring-invoices'

const item = (over: Partial<LineItem> = {}): LineItem => ({
  description: 'Line item',
  quantity: 1,
  unitPrice: 10000,
  taxRate: 0,
  discount: 0,
  ...over,
})

describe('calculateLineItems (money math, cents)', () => {
  it('computes a simple single line item', () => {
    const result = calculateLineItems([item({ quantity: 2, unitPrice: 1500 })])
    expect(result).toEqual({ subtotal: 3000, discount: 0, tax: 0, total: 3000 })
  })

  it('applies discount before tax', () => {
    // 100.00 - 10% = 90.00, tax 8% of 90.00 = 7.20 -> total 97.20
    const result = calculateLineItems([item({ discount: 10, taxRate: 8 })])
    expect(result.subtotal).toBe(10000)
    expect(result.discount).toBe(1000)
    expect(result.tax).toBe(720)
    expect(result.total).toBe(9720)
  })

  it('rounds tax per line item to the nearest cent', () => {
    // 3 x 33.33 = 99.99, tax 7.5% = 7.49925 -> rounds to 750 cents
    const result = calculateLineItems([item({ quantity: 3, unitPrice: 3333, taxRate: 7.5 })])
    expect(result.subtotal).toBe(9999)
    expect(result.tax).toBe(750)
    expect(result.total).toBe(10749)
  })

  it('sums multiple items independently', () => {
    const result = calculateLineItems([
      item({ quantity: 1, unitPrice: 5000 }),
      item({ quantity: 2, unitPrice: 2500, taxRate: 10 }),
    ])
    expect(result.subtotal).toBe(10000)
    expect(result.tax).toBe(500)
    expect(result.total).toBe(10500)
  })

  it('returns zeros for an empty invoice', () => {
    expect(calculateLineItems([])).toEqual({ subtotal: 0, discount: 0, tax: 0, total: 0 })
  })

  it('clamps total non-negative with a 100% discount', () => {
    const result = calculateLineItems([item({ discount: 100, taxRate: 20 })])
    expect(result.total).toBe(0)
  })
})

describe('calculateNextInvoiceDate', () => {
  it('advances monthly and clamps to month length (Jan 31 -> Feb 28)', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2026, 0, 31)), 'monthly', 31, 'UTC')
    expect(next.toISOString()).toBe(new Date(Date.UTC(2026, 1, 28)).toISOString())
  })

  it('keeps scheduleDay for normal months', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2026, 0, 15)), 'monthly', 15, 'UTC')
    expect(next.getUTCMonth()).toBe(1)
    expect(next.getUTCDate()).toBe(15)
  })

  it('advances weekly by 7 days', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2026, 4, 4)), 'weekly', null, 'UTC')
    expect(next.toISOString()).toBe(new Date(Date.UTC(2026, 4, 11)).toISOString())
  })

  it('advances biweekly by 14 days', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2026, 4, 4)), 'biweekly', null, 'UTC')
    expect(next.toISOString()).toBe(new Date(Date.UTC(2026, 4, 18)).toISOString())
  })

  it('advances quarterly with day clamping (Jan 31 -> Apr 30)', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2026, 0, 31)), 'quarterly', 31, 'UTC')
    expect(next.toISOString()).toBe(new Date(Date.UTC(2026, 3, 30)).toISOString())
  })

  it('advances yearly across a leap year (Feb 29 2028 -> Feb 28 2029)', () => {
    const next = calculateNextInvoiceDate(new Date(Date.UTC(2028, 1, 29)), 'yearly', 29, 'UTC')
    expect(next.toISOString()).toBe(new Date(Date.UTC(2029, 1, 28)).toISOString())
  })

  it('does not mutate the input date', () => {
    const current = new Date(Date.UTC(2026, 0, 15))
    calculateNextInvoiceDate(current, 'monthly', 15, 'UTC')
    expect(current.getUTCDate()).toBe(15)
    expect(current.getUTCMonth()).toBe(0)
  })
})

describe('calculateDueDate', () => {
  const issue = new Date(Date.UTC(2026, 0, 1))

  it.each([
    ['net_7', 7],
    ['net_14', 14],
    ['net_30', 30],
    ['net_60', 60],
  ])('adds %i days for %s', (terms, days) => {
    const due = calculateDueDate(issue, terms)
    expect(due.toISOString()).toBe(new Date(Date.UTC(2026, 0, 1 + days)).toISOString())
  })

  it('returns the issue date for unknown terms', () => {
    expect(calculateDueDate(issue, 'due_on_receipt').toISOString()).toBe(issue.toISOString())
  })
})

describe('formatBillingPeriod', () => {
  it('zero-pads single digit months', () => {
    expect(formatBillingPeriod(new Date(Date.UTC(2026, 4, 9)))).toBe('2026-05')
  })

  it('handles December', () => {
    expect(formatBillingPeriod(new Date(Date.UTC(2026, 11, 1)))).toBe('2026-12')
  })
})

describe('substituteVariables', () => {
  it('replaces all supported tokens', () => {
    const result = substituteVariables(
      'Hi {{client_name}}, {{company_name}} billing {{billing_period}}, invoice {{invoice_date}} due {{due_date}}',
      {
        billingPeriod: '2026-05',
        clientName: 'Acme Corp',
        invoiceDate: new Date(Date.UTC(2026, 4, 1)),
        dueDate: new Date(Date.UTC(2026, 4, 31)),
        companyName: 'Aureon',
      },
    )
    expect(result).toContain('Hi Acme Corp')
    expect(result).toContain('Aureon billing 2026-05')
    expect(result).not.toContain('{{')
  })

  it('leaves unknown tokens untouched', () => {
    const result = substituteVariables('{{unknown_token}}', {
      billingPeriod: '2026-05',
      clientName: 'x',
      invoiceDate: new Date(),
      dueDate: new Date(),
      companyName: 'y',
    })
    expect(result).toBe('{{unknown_token}}')
  })
})
