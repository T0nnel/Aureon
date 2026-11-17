import { describe, it, expect, vi } from 'vitest'

// recurring-cron.ts imports the DB client at module scope; stub it so the
// module loads without DATABASE_URL. We only exercise its pure helpers here.
vi.mock('@/db', () => ({ db: {} }))

import { formatCycleBillingPeriod } from '@/lib/recurring-cron'

describe('formatCycleBillingPeriod (idempotency keys)', () => {
  it('keys monthly cycles by YYYY-MM', () => {
    expect(formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 15)), 'monthly')).toBe('2026-05')
  })

  it('keys quarterly and yearly cycles by YYYY-MM of the cycle start', () => {
    expect(formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 15)), 'quarterly')).toBe('2026-05')
    expect(formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 15)), 'yearly')).toBe('2026-05')
  })

  it('includes the cycle date for weekly cycles so they never collide', () => {
    const key = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 4)), 'weekly')
    expect(key).toBe('2026-05-w2026-05-04')
  })

  it('includes the cycle date for biweekly cycles so they never collide', () => {
    const key = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 4)), 'biweekly')
    expect(key).toBe('2026-05-w2026-05-04')
  })

  it('distinguishes two weekly cycles in the same month', () => {
    const week1 = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 4)), 'weekly')
    const week2 = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 11)), 'weekly')
    expect(week1).not.toBe(week2)
  })

  it('distinguishes a weekly cycle from a monthly one in the same month', () => {
    const weekly = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 4)), 'weekly')
    const monthly = formatCycleBillingPeriod(new Date(Date.UTC(2026, 4, 4)), 'monthly')
    expect(weekly).not.toBe(monthly)
  })
})
