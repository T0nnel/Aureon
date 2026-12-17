import { createHmac } from 'crypto'

/**
 * Server-side helpers for first-party visitor analytics.
 *
 * Privacy model: nothing identifying is stored. The visitor id is
 *   HMAC-SHA256(secret, utcDate | ip | userAgent)
 * and the date is part of the input, so the same person gets a different id every day.
 * That is enough to count "unique visitors per day" but cannot be used to follow someone
 * across days, and the raw IP / user agent are never written to the database.
 */

const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|uptime|pingdom|curl|wget|python-requests|httpclient|axios|node-fetch|go-http|java\/|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|render/i

export function isBot(userAgent: string): boolean {
  return !userAgent || BOT_RE.test(userAgent)
}

export type Device = 'mobile' | 'tablet' | 'desktop'

export function deviceFromUserAgent(userAgent: string): Device {
  if (/ipad|tablet|playbook|silk/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) {
    return 'tablet'
  }
  if (/mobi|iphone|ipod|android|windows phone/i.test(userAgent)) return 'mobile'
  return 'desktop'
}

/** Returns the referring site's host (without "www."), or null for direct / same-site visits. */
export function referrerHost(referrer: unknown, ownHost?: string | null): string | null {
  if (typeof referrer !== 'string' || !referrer) return null
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '')
    if (!host) return null
    const own = (ownHost || '').toLowerCase().replace(/^www\./, '').split(':')[0]
    if (own && host === own) return null
    return host.slice(0, 255)
  } catch {
    return null
  }
}

export function cleanUtmSource(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim().toLowerCase().replace(/[^a-z0-9._\- ]/g, '').slice(0, 100)
  return v || null
}

export function clientIp(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  )
}

/** Two-letter country from the CDN (Render sits behind Cloudflare; Vercel header as a fallback). */
export function countryFromHeaders(headers: Headers): string | null {
  const raw = headers.get('cf-ipcountry') || headers.get('x-vercel-ip-country') || ''
  const code = raw.trim().toUpperCase()
  // XX = unknown, T1 = Tor
  return /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1' ? code : null
}

export function visitorHash(ip: string, userAgent: string, now: Date = new Date()): string {
  const secret = process.env.ANALYTICS_SALT || process.env.INTEGRATION_ENCRYPTION_KEY || 'aureon-analytics'
  const day = now.toISOString().slice(0, 10)
  return createHmac('sha256', secret).update(`${day}|${ip}|${userAgent}`).digest('hex')
}
