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

  // Check Nova AI (optional microservice)
  try {
    const novaUrl = process.env.NOVA_AI_URL
    if (novaUrl) {
      const resp = await fetch(`${novaUrl}/health`, { signal: AbortSignal.timeout(3000) })
      checks.nova_ai = resp.ok ? 'ok' : 'degraded'
    } else {
      checks.nova_ai = 'not_configured'
    }
  } catch {
    checks.nova_ai = 'unreachable'
  }

  const allOk = Object.values(checks).every((v) => v === 'ok' || v === 'not_configured')

  return NextResponse.json(
    {
      status: allOk ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
      checks,
    },
    { status: allOk ? 200 : 503 }
  )
}
