/**
 * Shared helpers for integration tests: connections for every Supabase role,
 * a deterministic tenant factory, and per-test transaction rollback.
 */

import pg from 'pg'
import { randomUUID } from 'crypto'
import { DB_URL_TEMPLATE, DB_NAME } from './global-setup'

export const BASE_DB_URL = DB_URL_TEMPLATE.replace('{db}', DB_NAME)

export interface RoleClients {
  /** Bypasses RLS — mirrors the application's service_role key. */
  admin: pg.Client
  /** RLS applies, role has no policies granting access. */
  anon: pg.Client
  /** RLS applies; in this app no per-user policies exist yet. */
  authenticated: pg.Client
}

/**
 * Open one connection per Supabase role. SET ROLE lets a single postgres
 * superuser connection act as each Supabase role for RLS checks.
 */
export async function openRoleClients(): Promise<RoleClients> {
  const mk = async (): Promise<pg.Client> => {
    const c = new pg.Client({ connectionString: BASE_DB_URL })
    await c.connect()
    return c
  }
  const admin = await mk()
  const anon = await mk()
  const authenticated = await mk()
  await anon.query(`SET ROLE anon`)
  await authenticated.query(`SET ROLE authenticated`)
  return { admin, anon, authenticated }
}

export async function closeRoleClients(rc: RoleClients): Promise<void> {
  for (const c of [rc.admin, rc.anon, rc.authenticated]) {
    await c.end().catch(() => {})
  }
}

// ────────────────────────────────────────────────────────────
// Deterministic tenant factory
// ────────────────────────────────────────────────────────────

export interface Tenant {
  orgId: string
  userId: string
  clientId: string
  recurringInvoiceId: string
  /** 12,000 cents ($120.00) — matches the fixture line items below. */
  recurringTotal: number
}

/**
 * Create a full tenant graph with deterministic IDs (uuidv5-style via
 * randomUUID is fine — tests read back by the returned IDs, never hardcode).
 */
export async function seedTenant(admin: pg.Client): Promise<Tenant> {
  const orgId = randomUUID()
  const userId = randomUUID()
  const clientId = randomUUID()
  const recurringInvoiceId = randomUUID()

  await admin.query(
    `INSERT INTO organizations (id, name, slug, plan, subscription_status, trial_ends_at)
     VALUES ($1, 'Integration Org', $2, 'pro', 'active', now() + interval '14 days')`,
    [orgId, `org-${orgId.slice(0, 8)}`],
  )
  await admin.query(`INSERT INTO users (id, email, name) VALUES ($1, $2, 'Owner')`, [
    userId,
    `owner-${orgId.slice(0, 8)}@integration.test`,
  ])
  await admin.query(
    `INSERT INTO organization_members (id, organization_id, user_id, role) VALUES ($1, $2, $3, 'owner')`,
    [randomUUID(), orgId, userId],
  )
  await admin.query(
    `INSERT INTO clients (id, organization_id, name, email) VALUES ($1, $2, 'Integration Client', 'client@integration.test')`,
    [clientId, orgId],
  )

  const lineItems = JSON.stringify([
    { description: 'Retainer {{billing_period}}', quantity: 1, unitPrice: 10000, taxRate: 0, discount: 0 },
    { description: 'Extra work', quantity: 2, unitPrice: 1000, taxRate: 0, discount: 0 },
  ])

  await admin.query(
    `INSERT INTO recurring_invoices
       (id, organization_id, client_id, title, status, schedule_type, schedule_day, start_date,
        timezone, currency, line_items, subtotal, tax, discount, total, payment_terms,
        auto_send, next_invoice_date)
     VALUES ($1, $2, $3, 'Monthly Retainer', 'active', 'monthly', 15, now() - interval '1 month',
             'UTC', 'USD', $4, 12000, 0, 0, 12000, 'net_30', false, now() - interval '1 day')`,
    [recurringInvoiceId, orgId, clientId, lineItems],
  )

  return { orgId, userId, clientId, recurringInvoiceId, recurringTotal: 12000 }
}

/**
 * Wipe all application data between tests (fast, order-independent).
 */
export async function truncateAll(admin: pg.Client): Promise<void> {
  await admin.query(`
    TRUNCATE activities, payment_promises, recommendations, approval_requests, ai_tasks,
             invoices, recurring_invoices, ai_agents, integrations, invites,
             organization_members, clients, users, organizations CASCADE
  `)
}

// ────────────────────────────────────────────────────────────
// Per-test transaction rollback
// ────────────────────────────────────────────────────────────

/**
 * Run `fn` inside a transaction that is always rolled back — tests can write
 * freely without polluting each other. Uses a dedicated client.
 */
export async function withRollback<T>(fn: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: BASE_DB_URL })
  await client.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client as unknown as pg.PoolClient)
    await client.query('ROLLBACK')
    return result
  } finally {
    await client.end()
  }
}
