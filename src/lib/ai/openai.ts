/**
 * Nova AI Engine — Next.js HTTP Client
 * =====================================
 * Calls the Python Flask microservice (nova-ai/main.py).
 * Falls back to intelligent heuristics if the service is unreachable.
 */

import { AIProvider } from './provider'

const NOVA_SERVICE_URL = process.env.NOVA_AI_URL ?? 'http://localhost:8000'
const NOVA_SECRET = process.env.NOVA_AI_SECRET ?? ''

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

// ─────────────────────────────────────────
// HTTP helper
// ─────────────────────────────────────────

async function callNovaService(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<any> {
  const url = `${NOVA_SERVICE_URL}${endpoint}`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-nova-secret': NOVA_SECRET,
    },
    body: JSON.stringify(payload),
    // 10-second timeout via AbortController
    signal: AbortSignal.timeout(10_000),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Nova service error ${res.status}: ${text}`)
  }

  return res.json()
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
        subject: data.subject,
        body: data.body,
        recommendedChannel: data.recommended_channel,
        suggestedSendDate: data.suggested_send_date,
        urgencyLevel: data.urgency_level,
        reasoning: data.reasoning,
        generatedBy: data.generated_by,
      }
    } catch (err) {
      console.warn('[Nova] Python service unreachable, using TS heuristic fallback:', err)
      return heuristicFollowUp(ctx)
    }
  }

  async analyzeInvoices(invoices: any[], orgName?: string) {
    try {
      return await callNovaService('/analyze-invoices', {
        invoices,
        organization_name: orgName ?? 'Your Agency',
      })
    } catch (err) {
      console.warn('[Nova] analyze-invoices fallback:', err)
      return { error: 'Service unavailable', generated_by: 'none' }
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
      console.warn('[Nova] daily-report fallback:', err)
      return {
        report: `Nova daily brief unavailable — Python AI service is offline. Start it with: npm run nova:start`,
        generated_by: 'none',
      }
    }
  }

  async generateText(prompt: string): Promise<string> {
    return `Nova AI (heuristic): ${prompt.substring(0, 50)}`
  }

  async generateStructuredOutput<T>(prompt: string, schema: any): Promise<T> {
    throw new Error('Use generateInvoiceFollowUp() for structured outputs')
  }

  async classify(text: string, categories: string[]): Promise<string> {
    return categories[0]
  }

  async summarize(text: string): Promise<string> {
    return text.substring(0, 200) + (text.length > 200 ? '...' : '')
  }

  async executeAgentTask(agent: any, task: any): Promise<any> {
    return { status: 'completed', output: 'Task processed by Nova AI Engine' }
  }
}

export const aiEngine = new NovaAIProvider()
export const ai = aiEngine
