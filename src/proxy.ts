import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

// ─────────────────────────────────────────────────────────────
// API rate limiting
//
// This is a per-instance, in-memory limiter: it protects a single
// server process (and the database) from bursts, but it is NOT a
// distributed rate limit. On serverless/multi-instance deployments
// each instance counts separately. For a real global limit, back
// this with Upstash Redis or similar.
// ─────────────────────────────────────────────────────────────

const RATE_LIMIT = 60 // max requests
const RATE_WINDOW_MS = 60 * 1000 // 1 minute
const MAX_TRACKED_IPS = 10_000 // bound memory usage

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  )
}

function isRateLimited(request: NextRequest): boolean {
  const { pathname } = request.nextUrl

  // Only rate-limit API routes; webhooks authenticate via signatures and may burst.
  if (!pathname.startsWith('/api/')) return false
  if (pathname.startsWith('/api/webhooks/')) return false

  const ip = getClientIp(request)
  const now = Date.now()

  const record = rateLimitMap.get(ip)
  if (!record || now > record.resetTime) {
    // Bound the map so abusive traffic can't grow it forever
    if (rateLimitMap.size >= MAX_TRACKED_IPS) {
      for (const [key, rec] of rateLimitMap) {
        if (now > rec.resetTime) rateLimitMap.delete(key)
        if (rateLimitMap.size < MAX_TRACKED_IPS) break
      }
      // Still full of live entries — drop the oldest as a last resort
      if (rateLimitMap.size >= MAX_TRACKED_IPS) {
        const oldest = rateLimitMap.keys().next().value
        if (oldest) rateLimitMap.delete(oldest)
      }
    }
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW_MS })
    return false
  }

  record.count++
  return record.count > RATE_LIMIT
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/' && request.nextUrl.searchParams.has('code')) {
    const callbackUrl = request.nextUrl.clone()
    callbackUrl.pathname = '/auth/callback'
    return NextResponse.redirect(callbackUrl)
  }

  if (isRateLimited(request)) {
    return new NextResponse(
      JSON.stringify({ error: 'Too Many Requests', message: 'Rate limit exceeded.' }),
      { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } },
    )
  }

  return await updateSession(request)
}

export default proxy

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
