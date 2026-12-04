/**
 * Honest launch flags, derived from environment configuration, so marketing
 * and UI never promise something the deployment cannot deliver.
 */

/** True only when QuickBooks production credentials are configured. */
export function isQuickBooksLive(): boolean {
  return (
    process.env.QUICKBOOKS_ENVIRONMENT === 'production' &&
    !!process.env.QUICKBOOKS_CLIENT_ID &&
    !!process.env.QUICKBOOKS_CLIENT_SECRET
  )
}

/**
 * Whether the Connect button is shown in Settings. Production keys always enable it.
 * For Intuit's required sandbox test (connect / disconnect / reconnect), set QUICKBOOKS_ENABLE_SANDBOX=true
 * on a private/test deployment; marketing copy still says "coming soon" until isQuickBooksLive().
 */
export function isQuickBooksConnectEnabled(): boolean {
  if (isQuickBooksLive()) return true
  return (
    process.env.QUICKBOOKS_ENABLE_SANDBOX === 'true' &&
    !!process.env.QUICKBOOKS_CLIENT_ID &&
    !!process.env.QUICKBOOKS_CLIENT_SECRET
  )
}

/** True when Paystack (primary payment provider) is configured. */
export function isPaystackConfigured(): boolean {
  return !!process.env.PAYSTACK_SECRET_KEY
}

/** True when any online checkout path is available. */
export function isCheckoutConfigured(): boolean {
  return isPaystackConfigured() || !!process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL
}

/** Pro monthly price. Defaults to USD 49; set PAYSTACK_CURRENCY=KES and PAYSTACK_PRO_PRICE=6300 if USD is not enabled. */
export function getProPrice(): { currency: string; major: number; subunit: number } {
  const currency = (process.env.PAYSTACK_CURRENCY || 'USD').toUpperCase()
  const parsed = Number(process.env.PAYSTACK_PRO_PRICE)
  const major = Number.isFinite(parsed) && parsed > 0 ? parsed : 49
  return { currency, major, subunit: Math.round(major * 100) }
}

export function proPriceLabel(): string {
  const { currency, major } = getProPrice()
  return currency === 'USD' ? `$${major}` : `${currency} ${major.toLocaleString('en-US')}`
}

export const SALES_EMAIL = 'aureonservices@outlook.com'
