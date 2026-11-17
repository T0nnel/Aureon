/**
 * Billing logic — plan resolution and subscription lifecycle decisions.
 *
 * Pure functions are exported for unit testing; the apply functions touch the
 * database and are used by the Lemon Squeezy webhook and the cron sweep.
 */

import { db } from '@/db'
import { organizations, activities } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { log } from './logger'
import { AureonPlan } from './plans'

// ────────────────────────────────────────────────────────────
// Variant → plan mapping
// ────────────────────────────────────────────────────────────

export interface VariantInfo {
  /** Lemon Squeezy variant name, e.g. "Pro Monthly" or "starter". */
  variantName?: string | null
  /** Lemon Squeezy variant id (string). Exact-match beats name heuristics. */
  variantId?: string | null
}

export interface PlanResolution {
  plan: AureonPlan
  /** How the plan was determined — 'fallback' means "unknown variant". */
  matchedBy: 'variant_id' | 'variant_name' | 'fallback'
}

/**
 * Optional exact variant-id overrides via env. Recommended for production
 * because store-side renames can't silently change a plan:
 *   LEMON_SQUEEZY_VARIANT_PRO=variant_123
 *   LEMON_SQUEEZY_VARIANT_STARTER=variant_456
 */
function planFromVariantIdEnv(variantId: string | null | undefined): AureonPlan | null {
  if (!variantId) return null
  const envMap: Array<[string, AureonPlan]> = [
    [process.env.LEMON_SQUEEZY_VARIANT_PRO || '', 'pro'],
    [process.env.LEMON_SQUEEZY_VARIANT_STARTER || '', 'starter'],
    [process.env.LEMON_SQUEEZY_VARIANT_ENTERPRISE || '', 'enterprise'],
  ]
  for (const [id, plan] of envMap) {
    if (id && id === variantId) return plan
  }
  return null
}

/**
 * Resolve which plan a purchased variant represents.
 *
 * Unknown variants fall back to 'pro' (preserves pre-mapping behavior — a
 * misnamed variant must never silently downgrade a paying customer) and the
 * caller is expected to log a warning when matchedBy is 'fallback'.
 */
export function resolvePlanFromVariant({ variantName, variantId }: VariantInfo): PlanResolution {
  const byId = planFromVariantIdEnv(variantId)
  if (byId) return { plan: byId, matchedBy: 'variant_id' }

  const name = (variantName ?? '').toLowerCase().replace(/[^a-z]/g, '')
  if (name.includes('enterprise')) return { plan: 'enterprise', matchedBy: 'variant_name' }
  // Order matters: "professional" contains "pro".
  if (name.includes('professional')) return { plan: 'pro', matchedBy: 'variant_name' }
  if (name.includes('starter')) return { plan: 'starter', matchedBy: 'variant_name' }
  if (name.includes('pro')) return { plan: 'pro', matchedBy: 'variant_name' }

  return { plan: 'pro', matchedBy: 'fallback' }
}

// ────────────────────────────────────────────────────────────
// Subscription lifecycle decisions (pure)
// ────────────────────────────────────────────────────────────

export interface SubscriptionOrgState {
  plan: string | null
  subscriptionStatus: string | null // active, past_due, cancelled, expired, ...
  trialEndsAt: Date | string | null
  currentPeriodEnd: Date | string | null
}

export type SubscriptionAction =
  | { action: 'none'; reason: string }
  /** Paid plan whose renewal is overdue but has no past_due status yet. */
  | { action: 'mark_past_due'; reason: string }
  /** Paid plan with unpaid invoices for longer than the grace period. */
  | { action: 'downgrade_to_trial'; reason: string }
  /** Trial that ended — flip status so the UI can react. */
  | { action: 'expire_trial'; reason: string }

const PAST_DUE_AFTER_MS = 3 * 24 * 60 * 60 * 1000 // renewal grace before flagging
const DOWNGRADE_AFTER_MS = 7 * 24 * 60 * 60 * 1000 // days unpaid before losing paid access

function asMs(value: Date | string | null | undefined): number | null {
  if (!value) return null
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : ms
}

/**
 * Decide what (if anything) should happen to an org's subscription state.
 * Idempotent: every transition checks current state first, so the sweep can
 * run as often as the cron fires without flapping.
 */
export function decideSubscriptionAction(
  org: SubscriptionOrgState,
  now: number = Date.now(),
): SubscriptionAction {
  const plan = (org.plan ?? 'trial').toLowerCase()
  const isPaid = plan === 'starter' || plan === 'pro' || plan === 'enterprise'
  const status = (org.subscriptionStatus ?? 'active').toLowerCase()

  if (isPaid) {
    if (status === 'cancelled' || status === 'expired') {
      // Provider confirmed cancellation — paid access ends at period end.
      const periodEnd = asMs(org.currentPeriodEnd)
      if (periodEnd !== null && now > periodEnd + PAST_DUE_AFTER_MS) {
        return {
          action: 'downgrade_to_trial',
          reason: `Paid plan '${plan}' is '${status}' and period ended ${new Date(periodEnd).toISOString()}`,
        }
      }
      return { action: 'none', reason: 'cancelled but still inside paid period' }
    }

    const periodEnd = asMs(org.currentPeriodEnd)
    if (periodEnd !== null && now > periodEnd + DOWNGRADE_AFTER_MS) {
      // No renewal event for over a week — stop trusting paid status.
      // Applies regardless of whether past_due was already flagged, so
      // flagged orgs still escalate instead of sitting in past_due forever.
      return {
        action: 'downgrade_to_trial',
        reason: `No renewal since ${new Date(periodEnd).toISOString()} (>7 days overdue)`,
      }
    }
    if (periodEnd !== null && now > periodEnd + PAST_DUE_AFTER_MS && status === 'active') {
      return {
        action: 'mark_past_due',
        reason: `Renewal overdue since ${new Date(periodEnd).toISOString()} (>3 days)`,
      }
    }
    return { action: 'none', reason: 'paid plan in good standing' }
  }

  // Trial path
  if (plan === 'trial' || plan === 'free') {
    const trialEnd = asMs(org.trialEndsAt)
    if (trialEnd !== null && now > trialEnd && status !== 'expired') {
      return {
        action: 'expire_trial',
        reason: `Trial ended ${new Date(trialEnd).toISOString()}`,
      }
    }
  }

  return { action: 'none', reason: 'trial in good standing or no dates to act on' }
}

// ────────────────────────────────────────────────────────────
// Apply layer (DB)
// ────────────────────────────────────────────────────────────

/**
 * Apply a subscription decision to an organization. Returns true when a
 * change was made. Activity rows give the dashboard an audit trail.
 */
export async function applySubscriptionAction(
  orgId: string,
  decision: SubscriptionAction,
): Promise<boolean> {
  if (decision.action === 'none') return false

  const updates: Partial<typeof organizations.$inferInsert> = {}
  if (decision.action === 'mark_past_due') {
    updates.subscriptionStatus = 'past_due'
  } else if (decision.action === 'expire_trial') {
    updates.subscriptionStatus = 'expired'
  } else if (decision.action === 'downgrade_to_trial') {
    updates.plan = 'trial'
    updates.subscriptionStatus = 'expired'
    // Keep provider ids so a re-subscription can still be linked to this org.
    updates.currentPeriodEnd = null
  }

  await db.update(organizations).set(updates).where(eq(organizations.id, orgId))
  await db.insert(activities).values({
    organizationId: orgId,
    type: `billing_${decision.action}`,
    description: `Billing: ${decision.reason}`,
    metadata: JSON.stringify({ action: decision.action, reason: decision.reason }),
  })

  log.info('billing.action_applied', {
    orgId,
    meta: { billingAction: decision.action, reason: decision.reason },
  })
  return true
}
