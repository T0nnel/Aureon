import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'crypto'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, RoleClients, Tenant } from './db'

/**
 * Row Level Security regression tests against the real policy set from
 * supabase/migrations/0003_enable_rls.sql.
 *
 * The application always uses service_role (which bypasses nothing here —
 * it's granted via explicit policies). These tests lock in the actual
 * security property: anon/authenticated can neither read nor write, even
 * with table grants, because no policies allow them.
 */

let rc: RoleClients
let tenant: Tenant

beforeAll(async () => {
  rc = await openRoleClients()
  await truncateAll(rc.admin)
  tenant = await seedTenant(rc.admin)

  // The zero-row assertions are only meaningful if the tables actually have
  // data for service_role — seed one row per checked table so this suite is
  // independent of execution order.
  await rc.admin.query(
    `INSERT INTO invoices (id, organization_id, client_id, invoice_number, amount, issue_date, due_date, status)
     VALUES ($1, $2, $3, 'INV-RLS-1', 100, now(), now() + interval '30 days', 'draft')`,
    [randomUUID(), tenant.orgId, tenant.clientId],
  )
  await rc.admin.query(
    `INSERT INTO activities (organization_id, type, description) VALUES ($1, 'rls_seed', 'seed row')`,
    [tenant.orgId],
  )
})

afterAll(async () => {
  await closeRoleClients(rc)
})

describe('row level security (real Postgres, real policies)', () => {
  // With table grants present, RLS silently FILTERS selects to zero rows
  // (no error) — that is the real production behavior to lock in.
  it.each(['organizations', 'invoices', 'clients', 'activities'])(
    'filters anon SELECT on %s to zero rows',
    async (table) => {
      const anon = await rc.anon.query(`SELECT * FROM ${table}`)
      expect(anon.rows).toHaveLength(0)

      // Non-vacuous check: the same query as service_role sees the data.
      const admin = await rc.admin.query(`SELECT COUNT(*)::int AS n FROM ${table}`)
      expect(admin.rows[0].n).toBeGreaterThan(0)
    },
  )

  it.each(['organizations', 'invoices', 'clients'])(
    'filters authenticated SELECT on %s to zero rows',
    async (table) => {
      const auth = await rc.authenticated.query(`SELECT * FROM ${table}`)
      expect(auth.rows).toHaveLength(0)
    },
  )

  it('denies anon INSERT into organizations', async () => {
    await expect(
      rc.anon.query(`INSERT INTO organizations (name, slug) VALUES ('x', 'x-slug-rls')`),
    ).rejects.toThrow(/row-level security|permission denied/i)
  })

  it('denies anon UPDATE on invoices even with a guessed id', async () => {
    await expect(
      rc.anon.query(`UPDATE invoices SET status = 'paid' WHERE id = $1`, [randomUUID()]),
    ).rejects.toThrow(/row-level security|permission denied/i)
  })

  it('blocks writes for anon even when policies filter reads', async () => {
    await expect(
      rc.anon.query(`INSERT INTO clients (id, organization_id, name) VALUES ($1, $2, 'nope')`, [
        randomUUID(),
        tenant.orgId,
      ]),
    ).rejects.toThrow(/row-level security|permission denied/i)
  })

  it('service_role reads and writes everything (policy-backed)', async () => {
    const read = await rc.admin.query(`SELECT COUNT(*)::int AS n FROM invoices`)
    expect(read.rows[0].n).toBeGreaterThanOrEqual(0)

    await rc.admin.query(
      `INSERT INTO activities (organization_id, type, description) VALUES ($1, 'rls_test', 'service role write ok')`,
      [tenant.orgId],
    )
    const act = await rc.admin.query(
      `SELECT description FROM activities WHERE organization_id = $1 AND type = 'rls_test'`,
      [tenant.orgId],
    )
    expect(act.rows).toHaveLength(1)
  })
})
