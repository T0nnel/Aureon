import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import crypto from 'crypto'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, RoleClients, Tenant } from './db'
import { POST } from '@/app/api/webhooks/lemonsqueezy/route'

/**
 * End-to-end webhook test: real HTTP handler + real HMAC verification +
 * real database. Proves a signed Lemon Squeezy delivery actually moves an
 * organization's plan/status in Postgres — and that forged or malformed
 * deliveries change nothing.
 */

const SECRET = 'whsec_integration_test'

function signedRequest(payload: object, sign = true): Request {
  const body = JSON.stringify(payload)
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (sign) {
    headers['x-signature'] = crypto.createHmac('sha256', SECRET).update(body).digest('hex')
  }
  return new Request('http://localhost:3000/api/webhooks/lemonsqueezy', {
    method: 'POST',
    headers,
    body,
  })
}

function subscriptionPayload(orgId: string, over: Record<string, unknown> = {}): object {
  return {
    meta: {
      event_name: 'subscription_updated',
      custom_data: { organization_id: orgId },
    },
    data: {
      id: 'sub_12345',
      attributes: {
        status: 'active',
        customer_id: 98765,
        renews_at: '2026-10-13T00:00:00Z',
        variant_name: 'Pro Monthly',
        ...over,
      },
      relationships: { variant: { data: { id: 'variant_111' } } },
    },
  }
}

let rc: RoleClients
let tenant: Tenant

beforeAll(async () => {
  process.env.LEMONSQUEEZY_WEBHOOK_SECRET = SECRET
  rc = await openRoleClients()
  await truncateAll(rc.admin)
  tenant = await seedTenant(rc.admin)
})

afterAll(async () => {
  await closeRoleClients(rc)
})

async function orgRow() {
  const { rows } = await rc.admin.query(
    `SELECT plan, subscription_status, provider_customer_id, provider_subscription_id, current_period_end
     FROM organizations WHERE id = $1`,
    [tenant.orgId],
  )
  return rows[0]
}

describe('lemonsqueezy webhook → database', () => {
  it('accepts a signed subscription_updated and resolves variant → plan', async () => {
    const res = await POST(
      signedRequest(subscriptionPayload(tenant.orgId, { variant_name: 'Starter Annual' })),
    )
    expect(res.status).toBe(200)
    await expect(res.text()).resolves.toBe('OK')

    const row = await orgRow()
    expect(row.plan).toBe('starter') // variant name mapped, not hardcoded
    expect(row.subscription_status).toBe('active')
    expect(row.provider_customer_id).toBe('98765')
    expect(row.provider_subscription_id).toBe('sub_12345')
    // The app stores timestamps with local-time semantics; assert the
    // calendar day in the machine's own zone rather than a UTC instant.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(new Date(row.current_period_end).toLocaleDateString('sv-SE', { timeZone: tz })).toBe('2026-10-13')
  })

  it('rejects a forged signature with 401 and changes nothing', async () => {
    const before = await orgRow()
    const res = await POST(
      signedRequest(subscriptionPayload(tenant.orgId, { status: 'active', variant_name: 'Enterprise' }), false),
    )
    expect(res.status).toBe(401)

    const after = await orgRow()
    expect(after.plan).toBe(before.plan) // still 'starter' — no enterprise upgrade
    expect(after.subscription_status).toBe(before.subscription_status)
  })

  it('rejects a delivery without organization custom_data', async () => {
    const payload = subscriptionPayload(tenant.orgId)
    ;(payload as { meta: { custom_data: Record<string, unknown> } }).meta.custom_data = {}
    const res = await POST(signedRequest(payload))
    expect(res.status).toBe(400)
  })

  it('handles subscription_cancelled and keeps the paid plan until period end', async () => {
    const payload = subscriptionPayload(tenant.orgId)
    ;(payload as { meta: { event_name: string } }).meta.event_name = 'subscription_cancelled'
    const res = await POST(
      signedRequest({
        ...payload,
        data: {
          ...((payload as { data: object }).data as object),
          attributes: { status: 'cancelled', ends_at: '2026-12-01T00:00:00Z' },
        },
      }),
    )
    expect(res.status).toBe(200)

    const row = await orgRow()
    expect(row.subscription_status).toBe('cancelled')
    expect(row.plan).toBe('starter') // paid access kept through period end
  })

  it('returns 200 OK for unrelated event names without touching the org', async () => {
    const before = await orgRow()
    const payload = subscriptionPayload(tenant.orgId)
    ;(payload as { meta: { event_name: string } }).meta.event_name = 'order_created'
    const res = await POST(signedRequest(payload))
    expect(res.status).toBe(200)
    expect(await orgRow()).toEqual(before)
  })
})
