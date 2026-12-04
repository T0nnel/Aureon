import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { NextRequest } from 'next/server'
import { redirect } from 'next/navigation'
import { isPaystackConfigured } from '@/lib/launch-flags'
import { initializeTransaction } from '@/lib/paystack'
import { log } from '@/lib/logger'

export async function GET(request: NextRequest) {
  const authData = await getAuthenticatedUserAndOrg()

  if (!authData?.user || !authData?.organization) {
    return redirect('/login')
  }

  // ── Primary path: Paystack (cards, USD, M-Pesa for the first payment) ──
  if (isPaystackConfigured()) {
    const email = authData.user.email
    if (!email) return redirect('/pricing?billing=error')

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, '')
    let authorizationUrl: string | null = null
    try {
      const tx = await initializeTransaction({
        email,
        organizationId: authData.organization.id,
        callbackUrl: `${appUrl}/api/billing/paystack/return`,
      })
      authorizationUrl = tx.authorization_url
    } catch (error) {
      log.error('billing.paystack_init_failed', { orgId: authData.organization.id }, error)
    }
    // redirect() throws, so it must stay outside the try/catch above.
    return redirect(authorizationUrl ?? '/pricing?billing=error')
  }

  // ── Fallback path: Lemon Squeezy hosted checkout link ──
  const { searchParams } = new URL(request.url)
  const plan = searchParams.get('plan') ?? 'pro'
  const checkoutUrl =
    plan === 'starter'
      ? process.env.NEXT_PUBLIC_STARTER_CHECKOUT_URL
      : process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL

  if (!checkoutUrl) {
    console.error(`Checkout not configured for plan: ${plan}`)
    return redirect('/pricing?billing=unavailable')
  }

  // Custom data lets the Lemon Squeezy webhook identify which organization upgraded
  const url = new URL(checkoutUrl)
  url.searchParams.set('checkout[custom][organization_id]', authData.organization.id)
  url.searchParams.set('checkout[custom][org_id]', authData.organization.id)

  return redirect(url.toString())
}
