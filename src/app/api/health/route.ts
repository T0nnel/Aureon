import { NextResponse } from 'next/server'
import { db } from '@/db'
import { organizations } from '@/db/schema'
import { sql } from 'drizzle-orm'

export async function GET() {
  const checks: Record<string, string> = {}

  // Check database
  try {
    await db.select({ count: sql<number>`count(*)` }).from(organizations).limit(1)
    checks.database = 'ok'
  } catch {
    checks.database = 'error'
  }

  // Nova has in-process heuristic equivalents; the Python service is optional.
  let novaRemote = 'not_configured'
  try {
    const novaUrl = process.env.NOVA_AI_URL
    if (novaUrl) {
      const resp = await fetch(`${novaUrl}/health`, { signal: AbortSignal.timeout(3000) })
      novaRemote = resp.ok ? 'ok' : 'degraded'
    }
  } catch {
    novaRemote = 'unreachable'
  }

  checks.nova_ai = 'local_heuristics'
  checks.nova_remote = novaRemote
  const allOk = checks.database === 'ok'

  return NextResponse.json(
    {
      status: allOk ? 'ok' : 'degraded',
      nova_mode: 'in_process_rule_based_fallback',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
      checks,
    },
    { status: allOk ? 200 : 503 }
  )
}
