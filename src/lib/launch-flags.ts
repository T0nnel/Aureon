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

/** True when an online Pro checkout link has been configured. */
export function isCheckoutConfigured(): boolean {
  return !!process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL
}

export const SALES_EMAIL = 'aureonservices@outlook.com'
