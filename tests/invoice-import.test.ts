import { describe, expect, it } from 'vitest'
import { validateInvoiceImport } from '@/lib/invoice-import'

describe('validateInvoiceImport', () => {
  it('normalizes valid data, amount, status, currency, and whitespace in headers', () => {
    const { rows, issues } = validateInvoiceImport([{
      ' invoice number ': 'INV-2048',
      'Client Name': 'Northstar Studio',
      'Client Email': 'finance@northstar.example',
      Amount: '$1,250.75',
      Currency: 'usd',
      'Issue Date': '2026-01-02',
      'Due Date': '2099-02-02',
      Status: 'sent',
    }])

    expect(issues).toEqual([])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      invoiceNumber: 'INV-2048',
      clientName: 'Northstar Studio',
      clientEmail: 'finance@northstar.example',
      amount: 125075,
      currency: 'USD',
      status: 'sent',
    })
  })

  it('does not import rows with missing or invalid required fields', () => {
    const { rows, issues } = validateInvoiceImport([{
      'Invoice Number': 'INV-BAD',
      'Client Name': '',
      Amount: 'not money',
      'Issue Date': 'not a date',
      'Due Date': '',
      Currency: 'US dollars',
      Status: 'waiting',
    }])

    expect(rows).toEqual([])
    expect(issues).toHaveLength(1)
    expect(issues[0].rowNumber).toBe(2)
    expect(issues[0].message).toContain('Client Name is required.')
    expect(issues[0].message).toContain('Amount must be at least $0.01 and within the supported range.')
    expect(issues[0].message).toContain('Issue Date must be a valid date.')
    expect(issues[0].message).toContain('Due Date must be a valid date.')
    expect(issues[0].message).toContain('CSV imports currently support USD only.')
    expect(issues[0].message).toContain('Status must be draft')
  })

  it('rejects duplicate invoice numbers and due dates before issue dates', () => {
    const source = {
      'Invoice Number': 'INV-DUP',
      'Client Name': 'Northstar Studio',
      Amount: '25',
      'Issue Date': '2026-03-05',
      'Due Date': '2026-03-01',
    }
    const { rows, issues } = validateInvoiceImport([source, source])

    expect(rows).toEqual([])
    expect(issues).toHaveLength(2)
    expect(issues[0].message).toContain('earlier than Issue Date')
    expect(issues[1].message).toContain('appears more than once')
  })

  it('marks old sent invoices overdue and rejects empty files', () => {
    const { rows, issues } = validateInvoiceImport([{
      'Invoice Number': 'INV-OLD',
      'Client Name': 'Northstar Studio',
      Amount: '25',
      'Issue Date': '2000-01-01',
      'Due Date': '2000-02-01',
      Status: 'sent',
    }])
    expect(issues).toEqual([])
    expect(rows[0].status).toBe('overdue')
    expect(validateInvoiceImport([]).issues[0].message).toContain('no invoice rows')
  })
})
