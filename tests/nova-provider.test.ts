import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NovaAIProvider } from '@/lib/ai/openai'

describe('Nova in-process fallbacks', () => {
  const nova = new NovaAIProvider()

  beforeEach(() => {
    vi.stubEnv('NOVA_AI_URL', '')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('generates a follow-up without requiring the Python service', async () => {
    const result = await nova.generateInvoiceFollowUp({
      clientName: 'Test Client',
      invoiceNumber: 'INV-1',
      amountFormatted: '$250.00',
      dueDate: '2026-11-01',
      daysOverdue: 4,
      urgency: 'gentle',
    })

    expect(result.generatedBy).toBe('heuristic-ts')
    expect(result.subject).toContain('INV-1')
    expect(result.body).toContain('Test Client')
  })

  it('analyzes invoice amounts and overdue risk locally', async () => {
    const result = await nova.analyzeInvoices([
      { status: 'open', amount: 200_000 },
      { status: 'overdue', amount: 150_000 },
      { status: 'overdue', amount: 60_000 },
      { status: 'paid', amount: 999_999 },
    ])

    expect(result).toMatchObject({
      total_outstanding: 4100,
      total_overdue: 2100,
      overdue_count: 2,
      risk_assessment: 'MEDIUM',
      generated_by: 'aureon-native-ai',
    })
  })

  it('creates a local daily summary instead of returning a service-unavailable placeholder', async () => {
    const result = await nova.generateDailyReport({
      organizationName: 'Aureon Test',
      totalOutstanding: 1250.5,
      overdueCount: 2,
      pendingApprovals: 3,
      recentActivities: [],
    })

    expect(result.generated_by).toBe('aureon-native-ai')
    expect(result.report).toContain('$1250.50 outstanding')
    expect(result.report).toContain('3 follow-up draft(s) awaiting your approval')
  })
})
