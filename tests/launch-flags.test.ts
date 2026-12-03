import { describe, it, expect, vi, afterEach } from 'vitest'
import { isQuickBooksLive, isCheckoutConfigured } from '@/lib/launch-flags'

describe('launch flags', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('QuickBooks is not live in sandbox', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'id')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'secret')
    expect(isQuickBooksLive()).toBe(false)
  })

  it('QuickBooks is not live without credentials', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'production')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', '')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', '')
    expect(isQuickBooksLive()).toBe(false)
  })

  it('QuickBooks is live only with production + credentials', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'production')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'id')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'secret')
    expect(isQuickBooksLive()).toBe(true)
  })

  it('checkout is configured only when the Pro link is set', () => {
    vi.stubEnv('NEXT_PUBLIC_PRO_CHECKOUT_URL', '')
    expect(isCheckoutConfigured()).toBe(false)
    vi.stubEnv('NEXT_PUBLIC_PRO_CHECKOUT_URL', 'https://store.lemonsqueezy.com/checkout/buy/x')
    expect(isCheckoutConfigured()).toBe(true)
  })
})
