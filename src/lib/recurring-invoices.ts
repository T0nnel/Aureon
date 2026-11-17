// Domain types for the recurring invoice engine.
// These are plain interfaces (not DB row types) so the engine stays decoupled
// from Drizzle and can be unit-tested without a database.

export interface RecurringInvoiceConfig {
  id: string
  organizationId: string
  clientId: string
  title: string
  status: 'active' | 'paused' | 'cancelled' | 'completed'
  scheduleType: 'monthly' | 'weekly' | 'biweekly' | 'quarterly' | 'yearly' | 'custom'
  scheduleDay: number | null
  startDate: Date
  endDate: Date | null
  timezone: string
  currency: string
  lineItems: string // JSON array
  subtotal: number
  tax: number
  discount: number
  total: number
  paymentTerms: string
  notes: string | null
  customerMessage: string | null
  autoSend: boolean
  quickbooksCustomerId: string | null
  nextInvoiceDate: Date
  lastGeneratedDate: Date | null
}

export interface Invoice {
  id: string
  organizationId: string
  clientId: string
  invoiceNumber: string
  amount: number
  status: string
}

export interface Organization {
  id: string
  plan: string | null
}

export interface Client {
  id: string
  name: string
}

export interface LineItem {
  description: string
  quantity: number
  unitPrice: number
  taxRate: number
  discount: number
}

/**
 * Deterministic variable substitution
 */
export function substituteVariables(text: string, context: {
  billingPeriod: string
  clientName: string
  invoiceDate: Date
  dueDate: Date
  companyName: string
}): string {
  return text
    .replace(/\{\{billing_period\}\}/g, context.billingPeriod)
    .replace(/\{\{client_name\}\}/g, context.clientName)
    .replace(/\{\{company_name\}\}/g, context.companyName)
    .replace(/\{\{invoice_date\}\}/g, context.invoiceDate.toLocaleDateString())
    .replace(/\{\{due_date\}\}/g, context.dueDate.toLocaleDateString())
}

/**
 * Deterministically calculates the next invoice date based on the schedule type.
 *
 * All arithmetic is done in UTC. Month-based advances target the next month
 * *arithmetically* (year/month computed first, then the day clamped to that
 * month's length) — using `setUTCMonth` directly would overflow Jan 31 into
 * March before any clamping could run.
 */
export function calculateNextInvoiceDate(
  currentNextDate: Date,
  scheduleType: string,
  scheduleDay: number | null,
  _timezone: string // reserved for timezone-aware scheduling
): Date {
  const date = new Date(currentNextDate)

  const advanceMonths = (year: number, month: number) => {
    const targetDay = scheduleDay ?? date.getUTCDate()
    // Length of the target month (day 0 of the following month)
    const maxDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    date.setUTCFullYear(year, month, Math.min(targetDay, maxDays))
  }

  if (scheduleType === 'monthly') {
    advanceMonths(date.getUTCFullYear(), date.getUTCMonth() + 1)
  } else if (scheduleType === 'weekly') {
    date.setUTCDate(date.getUTCDate() + 7)
  } else if (scheduleType === 'biweekly') {
    date.setUTCDate(date.getUTCDate() + 14)
  } else if (scheduleType === 'quarterly') {
    advanceMonths(date.getUTCFullYear(), date.getUTCMonth() + 3)
  } else if (scheduleType === 'yearly') {
    advanceMonths(date.getUTCFullYear() + 1, date.getUTCMonth())
  }

  return date
}

/**
 * Calculates due date from payment terms
 */
export function calculateDueDate(issueDate: Date, terms: string): Date {
  const due = new Date(issueDate)
  if (terms === 'net_7') due.setUTCDate(due.getUTCDate() + 7)
  else if (terms === 'net_14') due.setUTCDate(due.getUTCDate() + 14)
  else if (terms === 'net_30') due.setUTCDate(due.getUTCDate() + 30)
  else if (terms === 'net_60') due.setUTCDate(due.getUTCDate() + 60)
  return due
}

/**
 * Safely format billing period
 */
export function formatBillingPeriod(date: Date): string {
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  return `${year}-${month.toString().padStart(2, '0')}`
}

/**
 * Calculate totals for a set of line items deterministically (using cents)
 */
export function calculateLineItems(items: LineItem[]) {
  let subtotal = 0
  let tax = 0
  let discount = 0

  for (const item of items) {
    const itemSubtotal = item.quantity * item.unitPrice
    const itemDiscount = Math.round(itemSubtotal * (item.discount / 100))
    const itemTax = Math.round((itemSubtotal - itemDiscount) * (item.taxRate / 100))

    subtotal += itemSubtotal
    discount += itemDiscount
    tax += itemTax
  }

  const total = subtotal - discount + tax
  return { subtotal, discount, tax, total }
}
