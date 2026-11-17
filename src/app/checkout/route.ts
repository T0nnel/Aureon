import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { NextRequest } from 'next/server'
import { redirect } from 'next/navigation'

export async function GET(request: NextRequest) {
  const authData = await getAuthenticatedUserAndOrg()
  
  if (!authData?.user || !authData?.organization) {
    return redirect('/login')
  }

  const { searchParams } = new URL(request.url)
  const plan = searchParams.get('plan') ?? 'pro'

  const checkoutUrl =
    plan === 'starter'
      ? process.env.NEXT_PUBLIC_STARTER_CHECKOUT_URL
      : process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL

  if (!checkoutUrl) {
    console.error(`Checkout URL not configured for plan: ${plan}`)
    return redirect('/dashboard?error=billing_not_configured')
  }

  // Append custom data to the Lemon Squeezy checkout URL
  // This allows the webhook to identify which organization upgraded
  const url = new URL(checkoutUrl)
  url.searchParams.set('checkout[custom][organization_id]', authData.organization.id)
  url.searchParams.set('checkout[custom][org_id]', authData.organization.id)
  
  return redirect(url.toString())
}
