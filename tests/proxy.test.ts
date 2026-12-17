import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// proxy.ts delegates non-rate-limited requests to the Supabase session refresher.
vi.mock('@/utils/supabase/middleware', () => ({
  updateSession: vi.fn(async () => new Response('session-ok')),
}))

import { proxy } from '@/proxy'
import { updateSession } from '@/utils/supabase/middleware'

// The limiter state is module-scoped and shared across tests, so every test
// uses its own unique IP to stay isolated.
let ipCounter = 0
const uniqueIp = () => `10.${(ipCounter = (ipCounter + 1) % 256)}.0.${ipCounter}`

function req(path: string, ip: string, extraHeaders: Record<string, string> = {}) {
  return new NextRequest(`https://aureon.test${path}`, {
    headers: { 'x-forwarded-for': ip, ...extraHeaders },
  })
}

describe('proxy rate limiting', () => {
  beforeEach(() => {
    vi.mocked(updateSession).mockClear()
  })

  it('passes non-API paths straight through to the session refresher', async () => {
    const res = await proxy(req('/dashboard', uniqueIp()))
    expect(res.status).toBe(200)
    expect(updateSession).toHaveBeenCalledTimes(1)
  })

  it('lets the visitor beacon through without a Supabase session refresh', async () => {
    const res = await proxy(req('/api/track', uniqueIp()))
    expect(res.status).toBe(200)
    expect(updateSession).not.toHaveBeenCalled()
  })

  it('allows API traffic under the limit', async () => {
    const ip = uniqueIp()
    for (let i = 0; i < 60; i++) {
      const res = await proxy(req('/api/clients', ip))
      expect(res.status).not.toBe(429)
    }
  })

  it('returns 429 with Retry-After once the limit is exceeded', async () => {
    const ip = uniqueIp()
    for (let i = 0; i < 60; i++) await proxy(req('/api/clients', ip))

    const callsBeforeBlock = vi.mocked(updateSession).mock.calls.length
    const res = await proxy(req('/api/clients', ip))
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBe('60')
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({ error: 'Too Many Requests' }),
    )
    // Blocked requests must NOT hit the session refresher.
    expect(vi.mocked(updateSession).mock.calls.length).toBe(callsBeforeBlock)
  })

  it('scopes the limit per client IP', async () => {
    const ipA = uniqueIp()
    for (let i = 0; i < 60; i++) await proxy(req('/api/clients', ipA))

    expect((await proxy(req('/api/clients', ipA))).status).toBe(429)
    // A different IP on the same path is a separate bucket.
    expect((await proxy(req('/api/clients', uniqueIp()))).status).toBe(200)
  })

  it('uses the leftmost x-forwarded-for entry as the client key', async () => {
    const realIp = uniqueIp()
    for (let i = 0; i < 60; i++) await proxy(req('/api/clients', realIp, {}))

    // Prove the key is "1.2.3.4" by exhausting it and checking that the
    // spoofed-leftmost variant of the same header is also blocked.
    const spoofed = `${realIp}, 203.0.113.9`
    expect((await proxy(req('/api/clients', spoofed))).status).toBe(429)
  })

  it('exempts webhook routes from rate limiting', async () => {
    const ip = uniqueIp()
    for (let i = 0; i < 80; i++) {
      const res = await proxy(req('/api/webhooks/lemonsqueezy', ip))
      expect(res.status).toBe(200)
    }
    expect(updateSession).toHaveBeenCalledTimes(80)
  })

  it('falls back to x-real-ip when x-forwarded-for is absent', async () => {
    const ip = uniqueIp()
    for (let i = 0; i < 60; i++) {
      await proxy(
        new NextRequest('https://aureon.test/api/clients', {
          headers: { 'x-real-ip': ip },
        }),
      )
    }
    // Same IP via x-real-ip is the same bucket → blocked.
    const res = await proxy(
      new NextRequest('https://aureon.test/api/clients', {
        headers: { 'x-real-ip': ip },
      }),
    )
    expect(res.status).toBe(429)
  })
})
