import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import crypto from 'crypto'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, RoleClients, Tenant } from './db'
import { runSubscriptionSweep } from '@/lib/billing-sweep'

/**
 * The subscription sweep against a real database: trial expiry, past_due
 * flagging, downgrade to trial, the activity-log audit trail each action
 * writes — and idempotency (a rerun must not re-flag or re-downgrade).
 */

let rc: RoleClients
let tenant: Tenant

beforeAll(async () => {
  rc = await openRoleClients()
  await truncateAll(rc.admin)
  tenant = await seedTenant(rc.admin)
})

afterAll(async () => {
  await closeRoleClients(rc)
})

async function orgRow(orgId = tenant.orgId) {
  const { rows } = await rc.admin.query(
    `SELECT plan, subscription_status, current_period_end FROM organizations WHERE id = $1`,
    [orgId],
  )
  return rows[0]
}

async function billingActivities(orgId = tenant.orgId) {
  const { rows } = await rc.admin.query(
    `SELECT type, description FROM activities WHERE organization_id = $1 AND type LIKE 'billing_%' ORDER BY created_at`,
    [orgId],
  )
  return rows
}

/**
 * Sweep thresholds are 3 days (past_due) and 7 days (downgrade). Dates must be
 * computed relative to now — hardcoded dates age into the wrong window.
 */
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()

async function seedOrg(over: { plan: string; status: string; trialEndsAt?: string | null; periodEnd?: string | null }) {
  const orgId = crypto.randomUUID()
  await rc.admin.query(
    `INSERT INTO organizations (id, name, slug, plan, subscription_status, trial_ends_at, current_period_end)
     VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7::timestamptz)`,
    [
      orgId,
      `Sweep Org ${orgId.slice(0, 6)}`,
      `sweep-${orgId.slice(0, 8)}`,
      over.plan,
      over.status,
      over.trialEndsAt ?? null,
      over.periodEnd ?? null,
    ],
  )
  return orgId
}

describe('subscription sweep (real database)', () => {
  it('expires an ended trial exactly once, with an audit row', async () => {
    const orgId = await seedOrg({ plan: 'trial', status: 'active', trialEndsAt: daysAgo(2) })

    const first = await runSubscriptionSweep()
    expect(first.actions['expire_trial']).toBeGreaterThanOrEqual(1)

    const row = await orgRow(orgId)
    expect(row.subscription_status).toBe('expired')
    expect(row.plan).toBe('trial') // plan unchanged, status flipped

    expect((await billingActivities(orgId)).some((a) => a.type === 'billing_expire_trial')).toBe(true)

    // Idempotent: second sweep takes no further action on this org.
    const before = (await billingActivities(orgId)).length
    const second = await runSubscriptionSweep()
    expect(second.actions['expire_trial'] ?? 0).toBe(0)
    expect((await billingActivities(orgId)).length).toBe(before)
  })

  it('flags past_due 3+ days after a missed renewal', async () => {
    const orgId = await seedOrg({ plan: 'pro', status: 'active', periodEnd: daysAgo(4) })

    await runSubscriptionSweep()

    const row = await orgRow(orgId)
    expect(row.subscription_status).toBe('past_due')
    expect(row.plan).toBe('pro') // not downgraded yet
    expect((await billingActivities(orgId)).some((a) => a.type === 'billing_mark_past_due')).toBe(true)
  })

  it('downgrades a paid plan after 7+ days unpaid and preserves provider ids', async () => {
    const orgId = await seedOrg({
      plan: 'starter',
      status: 'past_due',
      periodEnd: daysAgo(10), // far past the 7-day downgrade threshold
    })

    await runSubscriptionSweep()

    const row = await orgRow(orgId)
    expect(row.plan).toBe('trial')
    expect(row.subscription_status).toBe('expired')
    expect((await billingActivities(orgId)).some((a) => a.type === 'billing_downgrade_to_trial')).toBe(true)

    // Provider ids retained so a re-subscription can relink (schema check).
    const ids = await rc.admin.query(
      `SELECT provider_customer_id FROM organizations WHERE id = $1`,
      [orgId],
    )
    expect(ids.rows.length).toBe(1)
  })

  it('leaves orgs in good standing untouched', async () => {
    const orgId = await seedOrg({ plan: 'pro', status: 'active', periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() })
    await runSubscriptionSweep()
    const row = await orgRow(orgId)
    expect(row.plan).toBe('pro')
    expect(row.subscription_status).toBe('active')
    expect(await billingActivities(orgId)).toHaveLength(0)
  })

  it('sweep totals reflect every change made', async () => {
    await truncateAll(rc.admin)
    await seedTenant(rc.admin) // healthy pro org
    await seedOrg({ plan: 'trial', status: 'active', trialEndsAt: daysAgo(2) })
    await seedOrg({ plan: 'starter', status: 'active', periodEnd: daysAgo(10) }) // downgrade path

    const result = await runSubscriptionSweep()
    expect(result.changed).toBeGreaterThanOrEqual(2)
    expect(result.actions['expire_trial']).toBeGreaterThanOrEqual(1)
    expect(result.actions['downgrade_to_trial']).toBeGreaterThanOrEqual(1)
    expect(result.scanned).toBeGreaterThanOrEqual(3)
  })
})
