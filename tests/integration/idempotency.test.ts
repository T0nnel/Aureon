import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'crypto'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, RoleClients, Tenant } from './db'
import { formatCycleBillingPeriod } from '@/lib/recurring-cron'

/**
 * Proves DB-level idempotency under real concurrency: the unique index on
 * (organizationId, recurringInvoiceId, billingPeriod) + onConflictDoNothing
 * must make double-generation impossible even when two workers race.
 *
 * Exercises the exact insert shape the recurring engine uses.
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

const generationInsert = async (billingPeriod: string, invoiceNumber: string) => {
  const id = randomUUID()
  await rc.admin.query(
    `INSERT INTO invoices
       (id, organization_id, client_id, recurring_invoice_id, billing_period, invoice_number,
        currency, amount, issue_date, due_date, status, send_method)
     VALUES ($1, $2, $3, $4, $5, $6, 'USD', 12000, now(), now() + interval '30 days',
             'created_locally', 'SYSTEM')
     ON CONFLICT (organization_id, recurring_invoice_id, billing_period) DO NOTHING`,
    [id, tenant.orgId, tenant.clientId, tenant.recurringInvoiceId, billingPeriod, invoiceNumber],
  )
  return id
}

describe('recurring invoice idempotency (database level)', () => {
  it('blocks a second generation for the same billing period', async () => {
    const period = formatCycleBillingPeriod(new Date('2026-09-15'), 'monthly')
    const first = await generationInsert(period, 'INV-1')
    const second = await generationInsert(period, 'INV-2') // conflict → no-op

    const { rows } = await rc.admin.query(
      `SELECT id FROM invoices WHERE recurring_invoice_id = $1`,
      [tenant.recurringInvoiceId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe(first)
    expect(rows[0].id).not.toBe(second)
  })

  it('survives 8 concurrent workers racing on the same period', async () => {
    const period = formatCycleBillingPeriod(new Date('2026-10-15'), 'monthly')
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => generationInsert(period, `INV-RACE-${i}`)),
    )

    const { rows } = await rc.admin.query(
      `SELECT COUNT(*)::int AS n FROM invoices WHERE recurring_invoice_id = $1 AND billing_period = $2`,
      [tenant.recurringInvoiceId, period],
    )
    expect(rows[0].n).toBe(1) // exactly one winner
    expect(results.filter(Boolean)).toHaveLength(8) // every worker got an id back
  })

  it('allows distinct periods (weekly keying includes the cycle date)', async () => {
    const weeklyA = formatCycleBillingPeriod(new Date('2026-09-04'), 'weekly')
    const weeklyB = formatCycleBillingPeriod(new Date('2026-09-11'), 'weekly')
    expect(weeklyA).not.toBe(weeklyB)

    await generationInsert(weeklyA, 'INV-W1')
    await generationInsert(weeklyB, 'INV-W2') // different period → both stored

    const { rows } = await rc.admin.query(
      `SELECT COUNT(*)::int AS n FROM invoices WHERE billing_period IN ($1, $2)`,
      [weeklyA, weeklyB],
    )
    expect(rows[0].n).toBe(2)
  })
})
