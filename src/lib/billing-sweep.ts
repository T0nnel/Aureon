/**
 * Subscription sweep — runs once per cron invocation.
 *
 * Evaluates every organization against `decideSubscriptionAction` and applies
 * the resulting transitions (mark_past_due / expire_trial / downgrade_to_trial).
 * Batched with a time budget so it composes safely with the rest of the cron.
 */

import { db } from '@/db'
import { organizations } from '@/db/schema'
import { decideSubscriptionAction, applySubscriptionAction, SubscriptionAction } from './billing'
import { log } from './logger'

const SWEEP_BATCH_SIZE = 50
const SWEEP_MAX_MS = 15_000 // leave room for the invoice scan in the same invocation

export interface SweepResult {
  scanned: number
  changed: number
  /** Action counts, e.g. { mark_past_due: 2, downgrade_to_trial: 1 }. */
  actions: Record<string, number>
  /** True when the time budget cut the sweep short (callers can log/resume next run). */
  truncated: boolean
}

export async function runSubscriptionSweep(): Promise<SweepResult> {
  const startedAt = Date.now()
  const result: SweepResult = { scanned: 0, changed: 0, actions: {}, truncated: false }

  let cursor = 0
  while (true) {
    if (Date.now() - startedAt > SWEEP_MAX_MS) {
      result.truncated = true
      break
    }

    const orgs = await db
      .select({
        id: organizations.id,
        plan: organizations.plan,
        subscriptionStatus: organizations.subscriptionStatus,
        trialEndsAt: organizations.trialEndsAt,
        currentPeriodEnd: organizations.currentPeriodEnd,
      })
      .from(organizations)
      .orderBy(organizations.id)
      .limit(SWEEP_BATCH_SIZE)
      .offset(cursor)

    if (orgs.length === 0) break
    cursor += orgs.length

    for (const org of orgs) {
      result.scanned++
      try {
        const decision: SubscriptionAction = decideSubscriptionAction(org)
        if (decision.action === 'none') continue

        const changed = await applySubscriptionAction(org.id, decision)
        if (changed) {
          result.changed++
          result.actions[decision.action] = (result.actions[decision.action] || 0) + 1
        }
      } catch (err) {
        // One org's billing state must never stall the sweep.
        log.error('billing.sweep_org_failed', { orgId: org.id }, err)
      }
    }
  }

  if (result.changed > 0 || result.truncated) {
    log.info('billing.sweep_complete', {
      meta: {
        scanned: result.scanned,
        changed: result.changed,
        actions: result.actions,
        truncated: result.truncated,
      },
    })
  }

  return result
}
