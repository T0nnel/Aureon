export type CsvInvoiceRow = Record<string, unknown>

export type NormalizedInvoiceRow = {
  rowNumber: number
  invoiceNumber: string
  clientName: string
  clientEmail: string | null
  amount: number
  currency: string
  issueDate: Date
  dueDate: Date
  status: 'draft' | 'sent' | 'paid' | 'overdue'
}

export type InvoiceImportIssue = {
  rowNumber: number
  message: string
}

export type InvoiceImportPreview = {
  rows: NormalizedInvoiceRow[]
  issues: InvoiceImportIssue[]
}

function cell(row: CsvInvoiceRow, label: string): string {
  const key = Object.keys(row).find((candidate) => candidate.trim().toLowerCase() === label.toLowerCase())
  const value = key ? row[key] : ''
  return value == null ? '' : String(value).trim()
}

function parseDate(value: string): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function validateInvoiceImport(input: CsvInvoiceRow[]): InvoiceImportPreview {
  const rows: NormalizedInvoiceRow[] = []
  const issues: InvoiceImportIssue[] = []
  const seenInvoiceNumbers = new Set<string>()

  input.forEach((source, index) => {
    const rowNumber = index + 2 // Header row is row 1.
    const invoiceNumber = cell(source, 'Invoice Number')
    const clientName = cell(source, 'Client Name')
    const clientEmail = cell(source, 'Client Email')
    const rawAmount = cell(source, 'Amount').replace(/[$,\s]/g, '')
    const amount = Number(rawAmount)
    const currency = (cell(source, 'Currency') || 'USD').toUpperCase()
    const issueDate = parseDate(cell(source, 'Issue Date'))
    const dueDate = parseDate(cell(source, 'Due Date'))
    const rawStatus = (cell(source, 'Status') || 'sent').toLowerCase()
    const rowIssues: string[] = []

    if (!invoiceNumber) rowIssues.push('Invoice Number is required.')
    if (invoiceNumber.length > 80) rowIssues.push('Invoice Number must be 80 characters or fewer.')
    if (!clientName) rowIssues.push('Client Name is required.')
    if (clientName.length > 200) rowIssues.push('Client Name must be 200 characters or fewer.')
    const amountCents = Math.round(amount * 100)
    if (!rawAmount || !Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountCents) || amountCents < 1) rowIssues.push('Amount must be at least $0.01 and within the supported range.')
    if (!issueDate) rowIssues.push('Issue Date must be a valid date.')
    if (!dueDate) rowIssues.push('Due Date must be a valid date.')
    if (issueDate && dueDate && dueDate < issueDate) rowIssues.push('Due Date cannot be earlier than Issue Date.')
    if (currency !== 'USD') rowIssues.push('CSV imports currently support USD only.')
    if (clientEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail) || clientEmail.length > 254)) rowIssues.push('Client Email must be a valid email address of 254 characters or fewer.')
    if (!['draft', 'sent', 'paid', 'overdue'].includes(rawStatus)) {
      rowIssues.push('Status must be draft, sent, overdue, or paid.')
    }
    if (invoiceNumber) {
      const normalized = invoiceNumber.toLocaleLowerCase()
      if (seenInvoiceNumbers.has(normalized)) rowIssues.push(`Invoice Number “${invoiceNumber}” appears more than once in this file.`)
      seenInvoiceNumbers.add(normalized)
    }

    if (rowIssues.length > 0) {
      issues.push({ rowNumber, message: rowIssues.join(' ') })
      return
    }

    const status = rawStatus as NormalizedInvoiceRow['status']
    rows.push({
      rowNumber,
      invoiceNumber,
      clientName,
      clientEmail: clientEmail || null,
      amount: amountCents,
      currency,
      issueDate: issueDate!,
      dueDate: dueDate!,
      status: status === 'sent' && dueDate! < new Date() ? 'overdue' : status,
    })
  })

  if (input.length === 0) issues.push({ rowNumber: 0, message: 'The CSV contains no invoice rows.' })
  return { rows, issues }
}
