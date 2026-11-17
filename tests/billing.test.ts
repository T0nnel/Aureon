import { describe, it, expect, afterEach, vi } from 'vitest'

// billing.ts imports the DB client at module scope; stub it (and the schema
// module it pulls in) so the pure decision functions can be tested without
// DATABASE_URL. The apply layer is DB-bound and exercised via integration tests.
vi.mock('@/db', () => ({ db: { query: {}, insert: vi.fn(), update: vi.fn() } }))
vi.mock('@/db/schema', () => ({
  organizations: {},
  activities: {},
}))

import { resolvePlanFromVariant, decideSubscriptionAction, SubscriptionOrgState } from '@/lib/billing'

// ────────────────────────────────────────────────────────────
// resolvePlanFromVariant
// ────────────────────────────────────────────────────────────

describe('resolvePlanFromVariant', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('maps variant names case/spacing-insensitively', () => {
    expect(resolvePlanFromVariant({ variantName: 'Pro Monthly' }).plan).toBe('pro')
    expect(resolvePlanFromVariant({ variantName: 'Starter (annual)' }).plan).toBe('starter')
    expect(resolvePlanFromVariant({ variantName: 'ENTERPRISE' }).plan).toBe('enterprise')
  })

  it('maps "Professional" to pro before the generic pro match', () => {
    const r = resolvePlanFromVariant({ variantName: 'Professional Monthly' })
    expect(r.plan).toBe('pro')
    expect(r.matchedBy).toBe('variant_name')
  })

  it('prefers exact variant-id env overrides over name heuristics', () => {
    vi.stubEnv('LEMON_SQUEEZY_VARIANT_STARTER', 'variant_777')
    const r = resolvePlanFromVariant({ variantName: 'Pro Monthly', variantId: 'variant_777' })
    expect(r.plan).toBe('starter')
    expect(r.matchedBy).toBe('variant_id')
  })

  it('falls back to pro for unknown variants (never silently downgrades)', () => {
    const r = resolvePlanFromVariant({ variantName: 'Mystery Bundle', variantId: 'variant_1' })
    expect(r.plan).toBe('pro')
    expect(r.matchedBy).toBe('fallback')
  })

  it('falls back to pro for empty input', () => {
    expect(resolvePlanFromVariant({}).matchedBy).toBe('fallback')
  })
})

// ────────────────────────────────────────────────────────────
// decideSubscriptionAction
// ────────────────────────────────────────────────────────────

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 8, 13) // fixed clock for determinism

const org = (over: Partial<SubscriptionOrgState> = {}): SubscriptionOrgState => ({
  plan: 'pro',
  subscriptionStatus: 'active',
  trialEndsAt: null,
  currentPeriodEnd: new Date(NOW - 2 * DAY), // renewed 2 days ago → still in grace
  ...over,
})

describe('decideSubscriptionAction', () => {
  it('leaves a paid plan in good standing alone', () => {
    expect(decideSubscriptionAction(org(), NOW).action).toBe('none')
  })

  it('marks past_due 3+ days after a missed renewal (but only once)', () => {
    const overdue = org({ currentPeriodEnd: new Date(NOW - 4 * DAY) })
    expect(decideSubscriptionAction(overdue, NOW).action).toBe('mark_past_due')

    // Already flagged → no repeat action (idempotent sweep).
    const flagged = org({ currentPeriodEnd: new Date(NOW - 4 * DAY), subscriptionStatus: 'past_due' })
    expect(decideSubscriptionAction(flagged, NOW).action).toBe('none')
  })

  it('downgrades a paid plan more than 7 days overdue, regardless of status', () => {
    const stale = org({ currentPeriodEnd: new Date(NOW - 8 * DAY) })
    expect(decideSubscriptionAction(stale, NOW).action).toBe('downgrade_to_trial')

    const stalePastDue = org({ currentPeriodEnd: new Date(NOW - 8 * DAY), subscriptionStatus: 'past_due' })
    expect(decideSubscriptionAction(stalePastDue, NOW).action).toBe('downgrade_to_trial')
  })

  it('lets a cancelled paid plan keep access until the period ends', () => {
    const insidePeriod = org({ subscriptionStatus: 'cancelled', currentPeriodEnd: new Date(NOW + 5 * DAY) })
    expect(decideSubscriptionAction(insidePeriod, NOW).action).toBe('none')

    const pastPeriod = org({ subscriptionStatus: 'cancelled', currentPeriodEnd: new Date(NOW - 5 * DAY) })
    expect(decideSubscriptionAction(pastPeriod, NOW).action).toBe('downgrade_to_trial')
  })

  it('expires an ended trial exactly once', () => {
    const ended = org({ plan: 'trial', subscriptionStatus: 'active', trialEndsAt: new Date(NOW - DAY), currentPeriodEnd: null })
    expect(decideSubscriptionAction(ended, NOW).action).toBe('expire_trial')

    const alreadyExpired = org({ plan: 'trial', subscriptionStatus: 'expired', trialEndsAt: new Date(NOW - DAY), currentPeriodEnd: null })
    expect(decideSubscriptionAction(alreadyExpired, NOW).action).toBe('none')
  })

  it('leaves an active or unlimited trial alone', () => {
    const active = org({ plan: 'trial', subscriptionStatus: 'active', trialEndsAt: new Date(NOW + 3 * DAY), currentPeriodEnd: null })
    expect(decideSubscriptionAction(active, NOW).action).toBe('none')

    // Legacy: no trialEndsAt = unlimited trial.
    const unlimited = org({ plan: 'trial', trialEndsAt: null, currentPeriodEnd: null })
    expect(decideSubscriptionAction(unlimited, NOW).action).toBe('none')
  })

  it('handles legacy "free" plan alias and null fields without throwing', () => {
    expect(decideSubscriptionAction({ plan: 'free', subscriptionStatus: null, trialEndsAt: null, currentPeriodEnd: null }, NOW).action).toBe('none')
  })
})
