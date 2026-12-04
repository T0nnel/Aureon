import { describe, it, expect, vi, afterEach } from 'vitest'
import { isQuickBooksLive, isQuickBooksConnectEnabled, isCheckoutConfigured, isPaystackConfigured, getProPrice, proPriceLabel } from '@/lib/launch-flags'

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

  it('Paystack alone counts as a configured checkout', () => {
    vi.stubEnv('NEXT_PUBLIC_PRO_CHECKOUT_URL', '')
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_x')
    expect(isPaystackConfigured()).toBe(true)
    expect(isCheckoutConfigured()).toBe(true)
  })

  it('prices default to USD 49 and can be switched to KES', () => {
    vi.stubEnv('PAYSTACK_CURRENCY', '')
    vi.stubEnv('PAYSTACK_PRO_PRICE', '')
    expect(getProPrice()).toEqual({ currency: 'USD', major: 49, subunit: 4900 })
    expect(proPriceLabel()).toBe('$49')
    vi.stubEnv('PAYSTACK_CURRENCY', 'kes')
    vi.stubEnv('PAYSTACK_PRO_PRICE', '6300')
    expect(getProPrice()).toEqual({ currency: 'KES', major: 6300, subunit: 630000 })
    expect(proPriceLabel()).toBe('KES 6,300')
  })

  it('sandbox connect is opt-in and needs credentials (for Intuit sandbox testing only)', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'id')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'secret')
    vi.stubEnv('QUICKBOOKS_ENABLE_SANDBOX', '')
    expect(isQuickBooksConnectEnabled()).toBe(false)
    vi.stubEnv('QUICKBOOKS_ENABLE_SANDBOX', 'true')
    expect(isQuickBooksConnectEnabled()).toBe(true)
    expect(isQuickBooksLive()).toBe(false) // marketing stays "coming soon"
  })
})
