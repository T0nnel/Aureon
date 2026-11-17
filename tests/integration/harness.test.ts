import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, RoleClients } from './db'

/**
 * Harness smoke test — proves the embedded Postgres pipeline works:
 * boot → roles → migrations → seed. If this fails, fix the harness first.
 */

let rc: RoleClients

beforeAll(async () => {
  rc = await openRoleClients()
})

afterAll(async () => {
  await closeRoleClients(rc)
})

describe('integration harness', () => {
  it('connected to real Postgres with migrations applied', async () => {
    const { rows } = await rc.admin.query(`SELECT to_regclass('public.invoices') AS t`)
    expect(rows[0].t).toBe('invoices')
    const rls = await rc.admin.query(
      `SELECT relrowsecurity FROM pg_class WHERE relname = 'invoices'`,
    )
    expect(rls.rows[0].relrowsecurity).toBe(true)
  })

  it('seeds a complete tenant graph deterministically', async () => {
    await truncateAll(rc.admin)
    const tenant = await seedTenant(rc.admin)

    const org = await rc.admin.query(`SELECT plan, slug FROM organizations WHERE id = $1`, [
      tenant.orgId,
    ])
    expect(org.rows).toHaveLength(1)
    expect(org.rows[0].plan).toBe('pro')

    const recurring = await rc.admin.query(
      `SELECT total, status, schedule_type FROM recurring_invoices WHERE id = $1`,
      [tenant.recurringInvoiceId],
    )
    expect(recurring.rows[0].total).toBe(tenant.recurringTotal)
    expect(recurring.rows[0].status).toBe('active')
  })
})
