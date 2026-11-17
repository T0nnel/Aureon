// ─── Interfaces ───────────────────────────────────────────────

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'

export interface Invoice {
  id: string
  clientId: string
  amount: number
  issueDate: Date
  dueDate: Date
  status: string
  invoiceNumber: string
  paidAt?: Date | null
}

export interface Client {
  id: string
  name: string
  email: string | null
}

export interface PaymentPromise {
  id: string
  clientId: string
  invoiceId: string
  amount: number
  expectedPaymentDate: Date
  status: string
}

// ─── Core Calculations ────────────────────────────────────────

/**
 * Calculates high-level cash summary for the organization.
 */
export function calculateCashSummary(allInvoices: Invoice[]) {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  let collectedThisMonth = 0
  let expected = 0
  let outstanding = 0
  let overdue = 0

  for (const inv of allInvoices) {
    if (inv.status === 'paid') {
      const paidAt = inv.paidAt ?? inv.dueDate
      if (paidAt >= monthStart && paidAt <= now) {
        collectedThisMonth += inv.amount
      }
      continue
    }

    outstanding += inv.amount
    if (inv.dueDate < now) {
      overdue += inv.amount
    } else {
      expected += inv.amount
    }
  }

  return {
    expected,
    outstanding,
    overdue,
    collectedThisMonth,
  }
}

/**
 * Calculates a client's reliability score (0-100).
 * 90-100: Excellent, 70-89: Reliable, 40-69: Moderate Risk, 0-39: High Risk
 */
export function calculateClientReliability(clientInvoices: Invoice[]): number {
  if (clientInvoices.length === 0) return 100 // Default to reliable if no history

  let score = 100
  let latePayments = 0
  
  for (const inv of clientInvoices) {
    // If it's paid but was overdue, penalty
    // Since we don't have paidAt, we'll assume currently overdue invoices are the main penalty
    if (inv.status === 'overdue') {
      latePayments++
      const daysOverdue = Math.floor((Date.now() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24))
      score -= Math.min(daysOverdue * 2, 40) // up to 40 point penalty per overdue invoice
    }
  }

  // Normalize between 0 and 100
  return Math.max(0, Math.min(100, Math.round(score)))
}

/**
 * Detects the risk level of a specific invoice.
 */
export function calculateInvoiceRisk(invoice: Invoice, clientReliabilityScore: number): 'LOW' | 'MEDIUM' | 'HIGH' {
  if (invoice.status === 'paid') return 'LOW'

  const daysOverdue = invoice.status === 'overdue' 
    ? Math.floor((Date.now() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24))
    : 0

  if (daysOverdue > 30 || (daysOverdue > 14 && clientReliabilityScore < 50)) {
    return 'HIGH'
  }
  
  if (daysOverdue > 7 || clientReliabilityScore < 70) {
    return 'MEDIUM'
  }

  return 'LOW'
}

/**
 * Prioritizes a list of invoices based on urgency, amount, and risk.
 */
export function prioritizeInvoices(invoicesWithScores: { invoice: Invoice, risk: string, reliability: number }[]) {
  return invoicesWithScores.sort((a, b) => {
    // 1. Overdue status
    const aOverdue = a.invoice.status === 'overdue' ? 1 : 0
    const bOverdue = b.invoice.status === 'overdue' ? 1 : 0
    if (aOverdue !== bOverdue) return bOverdue - aOverdue

    // 2. Risk level
    const riskWeight = { 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 }
    const aRisk = riskWeight[a.risk as keyof typeof riskWeight] || 1
    const bRisk = riskWeight[b.risk as keyof typeof riskWeight] || 1
    if (aRisk !== bRisk) return bRisk - aRisk

    // 3. Amount
    return b.invoice.amount - a.invoice.amount
  })
}

/**
 * Detects payment promises that have been broken (expected date passed, status still waiting).
 */
export function detectBrokenPaymentPromises(promises: PaymentPromise[]): PaymentPromise[] {
  const now = new Date()
  return promises.filter(p => p.status === 'waiting' && p.expectedPaymentDate < now)
}

/**
 * Identifies upcoming invoices that are due within the next N days.
 */
export function getUpcomingInvoices(invoices: Invoice[], days: number = 7): Invoice[] {
  const now = new Date()
  const threshold = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
  
  return invoices.filter(i => 
    i.status !== 'paid' && 
    i.status !== 'overdue' && 
    i.dueDate > now && 
    i.dueDate <= threshold
  )
}
