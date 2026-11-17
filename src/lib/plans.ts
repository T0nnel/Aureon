/**
 * Aureon — Centralized Plan & Feature System
 *
 * Plan hierarchy: trial → starter → pro → enterprise
 *
 * All feature access checks should go through `hasFeature()`.
 * Never scatter `if (plan === 'pro')` checks throughout the app.
 */

// ────────────────────────────────────────────────────────────
// Plan types
// ────────────────────────────────────────────────────────────

export type AureonPlan = 'trial' | 'starter' | 'pro' | 'enterprise' | 'free' // 'free' = legacy alias for 'trial'

export type TrialStatus = 'active' | 'expiring_soon' | 'expired' | 'not_trial'

// ────────────────────────────────────────────────────────────
// Feature keys
// ────────────────────────────────────────────────────────────

export type FeatureKey =
  | 'dashboard'
  | 'clients'
  | 'manual_invoices'
  | 'csv_import'
  | 'payment_promises'
  | 'payment_health'
  | 'basic_nova'
  | 'approval_queue'
  | 'quickbooks_integration'
  | 'auto_sync'
  | 'daily_nova_scan'
  | 'advanced_ai_rules'
  | 'custom_ai_rules'
  | 'team_invites'
  | 'team_features'
  | 'white_label_emails'
  | 'advanced_reporting'
  | 'advanced_permissions'
  | 'recurring_invoices'

// ────────────────────────────────────────────────────────────
// Feature Matrix
// Maps each feature to the plans that have access.
// 'free' plan is treated as 'trial' (legacy compatibility).
// ────────────────────────────────────────────────────────────

const FEATURE_PLANS: Record<FeatureKey, AureonPlan[]> = {
  // Available on all plans (including trial)
  dashboard:           ['trial', 'starter', 'pro', 'enterprise', 'free'],
  clients:             ['trial', 'starter', 'pro', 'enterprise', 'free'],
  manual_invoices:     ['trial', 'starter', 'pro', 'enterprise', 'free'],
  csv_import:          ['trial', 'starter', 'pro', 'enterprise', 'free'],
  payment_promises:    ['trial', 'starter', 'pro', 'enterprise', 'free'],
  payment_health:      ['trial', 'starter', 'pro', 'enterprise', 'free'],
  basic_nova:          ['trial', 'starter', 'pro', 'enterprise', 'free'],
  approval_queue:      ['trial', 'starter', 'pro', 'enterprise', 'free'],

  // Starter+ features (not trial)
  // (Trial actually gets all of these too per spec — trial = starter access)
  // So trial and starter share the same feature set. Pro unlocks automation.

  // Pro+ features
  quickbooks_integration: ['pro', 'enterprise'],
  auto_sync:              ['pro', 'enterprise'],
  daily_nova_scan:        ['pro', 'enterprise'],
  advanced_ai_rules:      ['pro', 'enterprise'],
  custom_ai_rules:        ['enterprise'],
  team_invites:           ['enterprise'],
  team_features:          ['pro', 'enterprise'],

  // Enterprise-only
  white_label_emails:    ['enterprise'],
  advanced_reporting:    ['pro', 'enterprise'],
  advanced_permissions:  ['enterprise'],

  // Pro+ features (automation)
  recurring_invoices:    ['trial', 'pro', 'enterprise'],
}

// ────────────────────────────────────────────────────────────
// Usage limits per plan
// ────────────────────────────────────────────────────────────

export const PLAN_LIMITS = {
  trial:      { maxActiveInvoices: 50, maxFollowUpDrafts: 5 },
  starter:    { maxActiveInvoices: 200, maxFollowUpDrafts: 20 },
  pro:        { maxActiveInvoices: Infinity, maxFollowUpDrafts: Infinity },
  enterprise: { maxActiveInvoices: Infinity, maxFollowUpDrafts: Infinity },
  free:       { maxActiveInvoices: 50, maxFollowUpDrafts: 5 }, // legacy = trial
} satisfies Record<AureonPlan, { maxActiveInvoices: number; maxFollowUpDrafts: number }>

// ────────────────────────────────────────────────────────────
// Plan utilities
// ────────────────────────────────────────────────────────────

export function normalizePlan(plan: string | null | undefined): AureonPlan {
  if (!plan) return 'trial'
  if (plan === 'free') return 'trial' // legacy alias
  return plan as AureonPlan
}

export function isProPlan(plan: string | null | undefined): boolean {
  const p = normalizePlan(plan)
  return p === 'pro' || p === 'enterprise'
}

export function isTrialPlan(plan: string | null | undefined): boolean {
  const p = normalizePlan(plan)
  return p === 'trial' || p === 'free'
}

export function isPaidPlan(plan: string | null | undefined): boolean {
  const p = normalizePlan(plan)
  return p === 'starter' || p === 'pro' || p === 'enterprise'
}

/**
 * Check if an organization has access to a feature.
 * Works with both raw org objects and plain plan strings.
 */
export function hasFeature(
  orgOrPlan: { plan?: string | null; trialEndsAt?: Date | null } | string | null | undefined,
  feature: FeatureKey,
): boolean {
  const raw = typeof orgOrPlan === 'string' ? orgOrPlan : orgOrPlan?.plan
  const plan = normalizePlan(raw)
  const allowed = FEATURE_PLANS[feature]
  if (!allowed) return false // unknown feature key — fail safe
  
  if (plan === 'trial' && typeof orgOrPlan === 'object' && orgOrPlan !== null) {
    if (getTrialStatus(orgOrPlan) === 'expired') {
      return false // Block all features if trial has expired
    }
  }
  
  return allowed.includes(plan)
}

// ────────────────────────────────────────────────────────────
// Trial status
// ────────────────────────────────────────────────────────────

const TRIAL_EXPIRING_SOON_DAYS = 3

export function getTrialStatus(org: {
  plan?: string | null
  trialEndsAt?: Date | null
}): TrialStatus {
  if (!isTrialPlan(org.plan)) return 'not_trial'
  if (!org.trialEndsAt) return 'active' // no end date = unlimited (legacy)

  const now = Date.now()
  const ends = new Date(org.trialEndsAt).getTime()

  if (now > ends) return 'expired'
  if (ends - now < TRIAL_EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000) return 'expiring_soon'
  return 'active'
}

export function getTrialDaysRemaining(org: { trialEndsAt?: Date | null }): number {
  if (!org.trialEndsAt) return 14
  const ms = new Date(org.trialEndsAt).getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)))
}

// Server-side checks for invoice gating have been moved to `plans.server.ts`

// ────────────────────────────────────────────────────────────
// Plan display helpers
// ────────────────────────────────────────────────────────────

export const PLAN_DISPLAY_NAMES: Record<AureonPlan, string> = {
  trial:      '14-Day Trial',
  starter:    'Starter',
  pro:        'Pro',
  enterprise: 'Enterprise',
  free:       '14-Day Trial', // legacy
}

export const PLAN_PRICES: Record<AureonPlan, string> = {
  trial:      'Free',
  starter:    '$19/mo',
  pro:        '$49/mo',
  enterprise: 'From $199/mo',
  free:       'Free',
}
