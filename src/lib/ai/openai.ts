/**
 * Nova AI Engine — Next.js HTTP Client
 * =====================================
 * Calls the Python Flask microservice (nova-ai/main.py).
 * Falls back to intelligent heuristics if the service is unreachable.
 */

import { AIProvider } from './provider'

const NOVA_SECRET = process.env.NOVA_AI_SECRET ?? ''

function getNovaServiceUrl(): string | null {
  const configuredUrl = process.env.NOVA_AI_URL?.trim()
  return configuredUrl ? configuredUrl.replace(/\/$/, '') : null
}

export interface FollowUpContext {
  clientName: string
  clientCompany?: string | null
  clientEmail?: string | null
  invoiceNumber: string
  amountFormatted: string
  dueDate: string
  daysOverdue: number
  urgency: 'gentle' | 'firm' | 'urgent' | 'final'
  customNote?: string
  customRules?: string | null   // Enterprise: org-specific Nova AI rules
  whiteLabel?: boolean          // Enterprise: strip Aureon branding
}

export interface GeneratedFollowUp {
  subject: string
  body: string
  recommendedChannel: string
  suggestedSendDate: string
  urgencyLevel: string
  reasoning: string
  generatedBy?: string
}

interface NovaResponse {
  [key: string]: unknown
  subject?: string
  body?: string
  recommended_channel?: string
  suggested_send_date?: string
  urgency_level?: string
  reasoning?: string
  generated_by?: string
}

// ─────────────────────────────────────────
// HTTP helper
// ─────────────────────────────────────────

async function callNovaService(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<NovaResponse> {
  const serviceUrl = getNovaServiceUrl()
  if (!serviceUrl) throw new Error('Optional Nova Python service is not configured')
  const url = `${serviceUrl}${endpoint}`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-nova-secret': NOVA_SECRET,
    },
    body: JSON.stringify(payload),
    // Keep a failed optional service from slowing down the in-process fallback.
    signal: AbortSignal.timeout(3_000),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Nova service error ${res.status}: ${text}`)
  }

  return res.json() as Promise<NovaResponse>
}

// ─────────────────────────────────────────
// Heuristic fallback (runs when Python service is offline)
// ─────────────────────────────────────────

function heuristicFollowUp(ctx: FollowUpContext): GeneratedFollowUp {
  const today = new Date().toISOString().split('T')[0]
  const { clientName: name, invoiceNumber: inv, amountFormatted: amt, dueDate: due, daysOverdue: days } = ctx

  if (days <= 0) {
    return {
      subject: `Upcoming Payment Reminder — Invoice ${inv}`,
      body: `Hi ${name},\n\nHope your week is going well.\n\nThis is a friendly reminder that Invoice ${inv} for ${amt} is due on ${due}.\n\nPlease reach out if you need any supporting documents.\n\nBest regards,\nFinance Operations Team`,
      recommendedChannel: 'email',
      suggestedSendDate: today,
      urgencyLevel: 'gentle',
      reasoning: 'Pre-due proactive reminder to prevent invoice becoming overdue.',
      generatedBy: 'heuristic-ts',
    }
  }

  if (days <= 7) {
    return {
      subject: `Friendly Reminder: Invoice ${inv} (${amt}) — ${days} Days Overdue`,
      body: `Hi ${name},\n\nI hope everything is going well.\n\nThis is a gentle follow-up regarding Invoice ${inv} for ${amt}, which was due on ${due} and is now ${days} day(s) past due.\n\nCould you please confirm when we can expect payment? If it has already been processed, please disregard this note.\n\nWarm regards,\nFinance Operations Team`,
      recommendedChannel: 'email',
      suggestedSendDate: today,
      urgencyLevel: 'gentle',
      reasoning: 'First follow-up for recently overdue invoice. Polite and relationship-preserving tone.',
      generatedBy: 'heuristic-ts',
    }
  }

  if (days <= 21) {
    return {
      subject: `Follow-Up: Overdue Invoice ${inv} — ${days} Days Past Due`,
      body: `Dear ${name},\n\nI am following up on Invoice ${inv} for ${amt}, which remains unpaid and is now ${days} days past due (due date: ${due}).\n\nPlease provide an updated payment timeline or confirm the transfer details. We are happy to assist if there is an issue.\n\nThank you,\nAccounts Receivable Team`,
      recommendedChannel: 'email',
      suggestedSendDate: today,
      urgencyLevel: 'firm',
      reasoning: 'Mid-stage overdue. Firm but collaborative tone requesting a concrete commitment.',
      generatedBy: 'heuristic-ts',
    }
  }

  return {
    subject: `URGENT: Outstanding Payment — Invoice ${inv} (${days} Days Past Due)`,
    body: `Dear ${name},\n\nThis is an urgent notice regarding Invoice ${inv} for ${amt}, which is ${days} days past its due date of ${due}.\n\nImmediate payment is required to avoid service interruption. Please process the balance today or contact us urgently to arrange a formal payment agreement.\n\nSincerely,\nExecutive Finance Department`,
    recommendedChannel: 'email',
    suggestedSendDate: today,
    urgencyLevel: 'urgent',
    reasoning: `Severely overdue (${days}d). Executive-level escalation required to protect agency cashflow.`,
    generatedBy: 'heuristic-ts',
  }
}

// ─────────────────────────────────────────
// In-process equivalents of the small rule-based Python service endpoints.
// These keep supported behavior available when no separate Python process runs.
function heuristicAnalyzeInvoices(invoices: unknown[]) {
  const records = invoices.filter((invoice): invoice is Record<string, unknown> =>
    typeof invoice === 'object' && invoice !== null,
  )
  const outstandingCents = records.reduce((total, invoice) =>
    total + (invoice.status === 'paid' ? 0 : Number(invoice.amount) || 0), 0)
  const overdueCents = records.reduce((total, invoice) =>
    total + (invoice.status === 'overdue' ? Number(invoice.amount) || 0 : 0), 0)
  const overdueCount = records.filter((invoice) => invoice.status === 'overdue').length
  const risk = overdueCents > 500_000 ? 'HIGH' : overdueCents > 100_000 ? 'MEDIUM' : 'LOW'

  return {
    total_outstanding: outstandingCents / 100,
    total_overdue: overdueCents / 100,
    overdue_count: overdueCount,
    risk_assessment: risk,
    recommended_actions: ['Review overdue invoices immediately', 'Schedule follow-up calls'],
    summary: `$${(outstandingCents / 100).toFixed(2)} outstanding with $${(overdueCents / 100).toFixed(2)} overdue across ${overdueCount} account(s).`,
    generated_by: 'aureon-native-ai',
  }
}

function heuristicDailyReport(payload: {
  organizationName: string
  totalOutstanding: number
  overdueCount: number
  pendingApprovals: number
  recentActivities: string[]
}) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: '2-digit', year: 'numeric',
    timeZone: 'UTC',
  })
  return {
    report: `**Nova Daily Brief — ${today}**\n\n📊 **Financials:** $${payload.totalOutstanding.toFixed(2)} outstanding\n⏳ **Action Required:** ${payload.pendingApprovals} follow-up draft(s) awaiting your approval\n\n*Rule-based summary for ${payload.organizationName}.*`,
    generated_by: 'aureon-native-ai',
  }
}

// ─────────────────────────────────────────
// Main AI Provider Class
// ─────────────────────────────────────────

export class NovaAIProvider implements AIProvider {
  async generateInvoiceFollowUp(ctx: FollowUpContext): Promise<GeneratedFollowUp> {
    try {
      const data = await callNovaService('/generate-followup', {
        client_name: ctx.clientName,
        client_company: ctx.clientCompany ?? null,
        client_email: ctx.clientEmail ?? null,
        invoice_number: ctx.invoiceNumber,
        amount_formatted: ctx.amountFormatted,
        due_date: ctx.dueDate,
        days_overdue: ctx.daysOverdue,
        urgency: ctx.urgency,
        custom_note: ctx.customNote ?? null,
        custom_rules: ctx.customRules ?? '',
        white_label: ctx.whiteLabel ?? false,
      })

      return {
        subject: data.subject ?? '',
        body: data.body ?? '',
        recommendedChannel: data.recommended_channel ?? 'email',
        suggestedSendDate: data.suggested_send_date ?? new Date().toISOString().slice(0, 10),
        urgencyLevel: data.urgency_level ?? 'gentle',
        reasoning: data.reasoning ?? '',
        generatedBy: data.generated_by,
      }
    } catch (err) {
      console.warn('[Nova] Python service unreachable, using TS heuristic fallback:', err)
      return heuristicFollowUp(ctx)
    }
  }

  async analyzeInvoices(invoices: unknown[], orgName?: string) {
    try {
      return await callNovaService('/analyze-invoices', {
        invoices,
        organization_name: orgName ?? 'Your Agency',
      })
    } catch (err) {
      console.warn('[Nova] analyze-invoices using in-process heuristic fallback:', err)
      return heuristicAnalyzeInvoices(invoices)
    }
  }

  async generateDailyReport(payload: {
    organizationName: string
    totalOutstanding: number
    overdueCount: number
    pendingApprovals: number
    recentActivities: string[]
  }) {
    try {
      return await callNovaService('/daily-report', {
        organization_name: payload.organizationName,
        total_outstanding: payload.totalOutstanding,
        overdue_count: payload.overdueCount,
        pending_approvals: payload.pendingApprovals,
        recent_activities: payload.recentActivities,
      })
    } catch (err) {
      console.warn('[Nova] daily-report using in-process heuristic fallback:', err)
      return heuristicDailyReport(payload)
    }
  }

  async generateText(prompt: string): Promise<string> {
    return `Nova AI (heuristic): ${prompt.substring(0, 50)}`
  }

  async generateStructuredOutput<T>(_prompt: string, _schema: unknown): Promise<T> {
    void _prompt
    void _schema
    throw new Error('Use generateInvoiceFollowUp() for structured outputs')
  }

  async classify(text: string, categories: string[]): Promise<string> {
    return categories[0]
  }

  async summarize(text: string): Promise<string> {
    return text.substring(0, 200) + (text.length > 200 ? '...' : '')
  }

  async executeAgentTask(_agent: unknown, _task: unknown): Promise<{ status: string; output: string }> {
    void _agent
    void _task
    return { status: 'completed', output: 'Task processed by Nova AI Engine' }
  }
}

export const aiEngine = new NovaAIProvider()
export const ai = aiEngine
