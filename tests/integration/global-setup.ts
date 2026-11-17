/**
 * Integration test global setup — boots ONE real Postgres for the whole run.
 *
 * Uses embedded-postgres (project-scoped native binary — no Docker, no global
 * install). Creates the test database, applies the Drizzle migrations and the
 * RLS migration, and provisions Supabase-compatible roles (anon,
 * authenticated, service_role) so RLS policies are exercised exactly as they
 * behave in production.
 *
 * Runs once via vitest `globalSetup`; the returned function tears the server
 * down after the whole project finishes.
 */

import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { fileURLToPath } from 'url'

const here = path.dirname(fileURLToPath(import.meta.url))
// OS temp dir, NOT the checkout: Postgres data dirs contain thousands of small
// files that OneDrive/Dropbox sync handles badly.
export const PERSIST_DIR = path.join(os.tmpdir(), 'aureon-pgdata-integration')
export const DB_NAME = 'aureon_test'
export const PG_PORT = 55432
export const DB_URL_TEMPLATE = `postgresql://postgres:postgres@localhost:${PG_PORT}/{db}`

export default async function globalSetup(): Promise<() => Promise<void>> {
  // Idempotent bootstrap — lets devs run the integration project standalone
  // (npx vitest -c vitest.integration.config.ts) without re-initializing.
  const g = globalThis as unknown as { __aureonPg?: EmbeddedPostgres }
  if (g.__aureonPg) return async () => {}

  // Clean any previous run's data dir; if Windows still holds a lock on it
  // (stale postgres process), fall back to a unique dir instead of failing.
  let dataDir = PERSIST_DIR
  try {
    fs.rmSync(PERSIST_DIR, { recursive: true, force: true })
  } catch {
    dataDir = `${PERSIST_DIR}-${Date.now()}`
  }
  fs.mkdirSync(dataDir, { recursive: true })

  const pgInstance = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'postgres',
    port: PG_PORT,
    persistent: false,
    onError: (msg: unknown) => console.error('[embedded-pg]', msg),
  })

  await pgInstance.initialise()
  await pgInstance.start()
  g.__aureonPg = pgInstance

  const admin = new pg.Client({ connectionString: DB_URL_TEMPLATE.replace('{db}', 'postgres') })
  await admin.connect()

  await admin.query(`CREATE DATABASE ${DB_NAME}`)
  await admin.end()

  // Roles are cluster-wide, but everything schema-specific must run on a
  // connection attached to the TEST database (not `postgres`).
  const db = new pg.Client({ connectionString: DB_URL_TEMPLATE.replace('{db}', DB_NAME) })
  await db.connect()

  // Supabase-compatible roles (NOLOGIN) for RLS policy testing.
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const exists = await db.query(`SELECT 1 FROM pg_roles WHERE rolname = $1`, [role])
    if (exists.rowCount === 0) {
      await db.query(`CREATE ROLE "${role}" NOLOGIN NOINHERIT`)
    }
    await db.query(`GRANT USAGE ON SCHEMA public TO "${role}"`)
  }

  // ── Apply migrations in order ──
  const migrationsDir = path.resolve(here, '../../supabase/migrations')
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql') && !f.startsWith('.'))
    .sort()

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
    try {
      await db.query(sql)
    } catch (err) {
      await db.end()
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`)
    }
  }

  // Mirror Supabase's default table grants so RLS (not the privilege layer)
  // is what's under test: with grants but no per-user policies, anon and
  // authenticated see nothing; service_role's policy allows everything.
  await db.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated`)
  await db.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role`)
  await db.query(`GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role`)

  await db.end()

  return async () => {
    try {
      await pgInstance.stop()
    } catch {
      // best effort teardown
    }
    try {
      fs.rmSync(dataDir, { recursive: true, force: true })
    } catch {
      // Windows may hold locks briefly after stop; the OS temp dir cleans up
    }
    g.__aureonPg = undefined
  }
}
