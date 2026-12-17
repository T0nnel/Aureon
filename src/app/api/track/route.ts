import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { pageViews } from '@/db/schema'
import { isTrackedPath, normalizePath } from '@/lib/analytics-paths'
import {
  cleanUtmSource,
  clientIp,
  countryFromHeaders,
  deviceFromUserAgent,
  isBot,
  referrerHost,
  visitorHash,
} from '@/lib/visitor-analytics'

/**
 * Visitor beacon. Always answers 204 so tracking can never break or slow a page,
 * and honours Do Not Track / Global Privacy Control.
 */

const DEDUPE_WINDOW_MS = 30 * 60 * 1000
const MAX_TRACKED = 5_000
// Per-instance memory: a reload or quick back/forward by the same visitor within 30 minutes
// is not counted again. Best-effort only (each server instance keeps its own map).
const recent = new Map<string, number>()

function seenRecently(key: string, now: number): boolean {
  const last = recent.get(key)
  if (last && now - last < DEDUPE_WINDOW_MS) return true

  if (recent.size >= MAX_TRACKED) {
    for (const [k, t] of recent) if (now - t >= DEDUPE_WINDOW_MS) recent.delete(k)
    if (recent.size >= MAX_TRACKED) {
      const oldest = recent.keys().next().value
      if (oldest) recent.delete(oldest)
    }
  }
  recent.set(key, now)
  return false
}

const noContent = () => new NextResponse(null, { status: 204 })

export async function POST(request: NextRequest) {
  try {
    if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return noContent()

    const userAgent = request.headers.get('user-agent') || ''
    if (isBot(userAgent)) return noContent()

    const raw = await request.text()
    if (!raw || raw.length > 2048) return noContent()

    let body: { path?: unknown; referrer?: unknown; utm?: unknown; entry?: unknown }
    try {
      body = JSON.parse(raw)
    } catch {
      return noContent()
    }

    if (typeof body.path !== 'string' || !isTrackedPath(body.path)) return noContent()
    const path = normalizePath(body.path)

    const hash = visitorHash(clientIp(request.headers), userAgent)
    if (seenRecently(`${hash}|${path}`, Date.now())) return noContent()

    const isEntry = body.entry === true
    const ownHost = request.headers.get('x-forwarded-host') || request.headers.get('host')

    await db.insert(pageViews).values({
      path,
      visitorHash: hash,
      referrerHost: isEntry ? referrerHost(body.referrer, ownHost) : null,
      utmSource: isEntry ? cleanUtmSource(body.utm) : null,
      country: countryFromHeaders(request.headers),
      device: deviceFromUserAgent(userAgent),
      isEntry,
    })
  } catch (err) {
    // Analytics must never surface errors to visitors.
    console.error('[track] failed to record page view:', err instanceof Error ? err.message : err)
  }
  return noContent()
}
