import { describe, it, expect } from 'vitest'
import {
  cleanUtmSource,
  clientIp,
  countryFromHeaders,
  deviceFromUserAgent,
  isBot,
  referrerHost,
  visitorHash,
} from '@/lib/visitor-analytics'
import { isTrackedPath, normalizePath } from '@/lib/analytics-paths'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
const ANDROID_PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X700) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'

describe('tracked paths', () => {
  it('only allows known public pages', () => {
    expect(isTrackedPath('/')).toBe(true)
    expect(isTrackedPath('/pricing')).toBe(true)
    expect(isTrackedPath('/pricing/')).toBe(true)
    expect(isTrackedPath('/pricing?utm_source=x')).toBe(true)
    expect(isTrackedPath('/dashboard')).toBe(false)
    expect(isTrackedPath('/dashboard/invoices')).toBe(false)
    expect(isTrackedPath('/api/track')).toBe(false)
    expect(isTrackedPath('/auth/callback')).toBe(false)
    expect(isTrackedPath('/random-spam-' + 'x'.repeat(200))).toBe(false)
  })

  it('normalizes query, hash and trailing slash', () => {
    expect(normalizePath('/pricing/?a=1#b')).toBe('/pricing')
    expect(normalizePath('/')).toBe('/')
  })
})

describe('bot filtering', () => {
  it('flags crawlers and empty user agents', () => {
    expect(isBot('')).toBe(true)
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true)
    expect(isBot('Mozilla/5.0 HeadlessChrome/120.0')).toBe(true)
    expect(isBot('curl/8.4.0')).toBe(true)
    expect(isBot('Mozilla/5.0 (Linux; Android 11) Chrome-Lighthouse')).toBe(true)
  })
  it('lets real browsers through', () => {
    expect(isBot(IPHONE)).toBe(false)
    expect(isBot(DESKTOP)).toBe(false)
  })
})

describe('device detection', () => {
  it('classifies mobile, tablet and desktop', () => {
    expect(deviceFromUserAgent(IPHONE)).toBe('mobile')
    expect(deviceFromUserAgent(ANDROID_PHONE)).toBe('mobile')
    expect(deviceFromUserAgent(IPAD)).toBe('tablet')
    expect(deviceFromUserAgent(ANDROID_TABLET)).toBe('tablet')
    expect(deviceFromUserAgent(DESKTOP)).toBe('desktop')
  })
})

describe('referrer handling', () => {
  it('keeps only the host and strips www', () => {
    expect(referrerHost('https://www.google.com/search?q=secret+query', 'aureon.ai')).toBe('google.com')
    expect(referrerHost('https://t.co/abc123', 'aureon.ai')).toBe('t.co')
  })
  it('treats same-site, empty and invalid referrers as direct', () => {
    expect(referrerHost('https://aureon.ai/pricing', 'aureon.ai')).toBeNull()
    expect(referrerHost('https://www.aureon.ai/', 'aureon.ai:443')).toBeNull()
    expect(referrerHost('', 'aureon.ai')).toBeNull()
    expect(referrerHost('not a url', 'aureon.ai')).toBeNull()
    expect(referrerHost(undefined, 'aureon.ai')).toBeNull()
  })
  it('sanitizes utm_source', () => {
    expect(cleanUtmSource('  LinkedIn<script> ')).toBe('linkedinscript')
    expect(cleanUtmSource('')).toBeNull()
    expect(cleanUtmSource(42)).toBeNull()
  })
})

describe('request headers', () => {
  it('prefers the Cloudflare connecting ip, then x-forwarded-for', () => {
    expect(clientIp(new Headers({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1')
    expect(clientIp(new Headers({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }))).toBe('2.2.2.2')
    expect(clientIp(new Headers())).toBe('unknown')
  })
  it('reads a valid country and ignores unknown codes', () => {
    expect(countryFromHeaders(new Headers({ 'cf-ipcountry': 'ke' }))).toBe('KE')
    expect(countryFromHeaders(new Headers({ 'x-vercel-ip-country': 'US' }))).toBe('US')
    expect(countryFromHeaders(new Headers({ 'cf-ipcountry': 'XX' }))).toBeNull()
    expect(countryFromHeaders(new Headers({ 'cf-ipcountry': 'T1' }))).toBeNull()
    expect(countryFromHeaders(new Headers())).toBeNull()
  })
})

describe('visitor hash', () => {
  const day1 = new Date('2026-12-17T08:00:00Z')
  const sameDayLater = new Date('2026-12-17T21:30:00Z')
  const day2 = new Date('2026-12-18T08:00:00Z')

  it('is stable within a day and never contains the raw ip', () => {
    const a = visitorHash('41.90.1.2', DESKTOP, day1)
    expect(a).toBe(visitorHash('41.90.1.2', DESKTOP, sameDayLater))
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toContain('41.90.1.2')
  })
  it('changes every day so visitors cannot be followed over time', () => {
    expect(visitorHash('41.90.1.2', DESKTOP, day1)).not.toBe(visitorHash('41.90.1.2', DESKTOP, day2))
  })
  it('differs between visitors', () => {
    expect(visitorHash('41.90.1.2', DESKTOP, day1)).not.toBe(visitorHash('41.90.1.3', DESKTOP, day1))
    expect(visitorHash('41.90.1.2', DESKTOP, day1)).not.toBe(visitorHash('41.90.1.2', IPHONE, day1))
  })
})
