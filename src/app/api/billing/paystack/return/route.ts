import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { interpretPaystackEvent, verifyTransaction } from '@/lib/paystack'
import { applyPaystackAction } from '@/lib/paystack-billing'
import { log } from '@/lib/logger'

/**
 * Where Paystack sends the customer after paying. We verify the transaction
 * server-side (never trusting the query string) and activate the plan right
 * away, so the customer sees Pro immediately instead of waiting for the webhook.
 */
export async function GET(request: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
  const fail = () => NextResponse.redirect(new URL('/pricing?billing=error', origin))

  const authData = await getAuthenticatedUserAndOrg()
  if (!authData?.user || !authData.organization) {
    return NextResponse.redirect(new URL('/login', origin))
  }

  const reference = request.nextUrl.searchParams.get('reference') || request.nextUrl.searchParams.get('trxref')
  if (!reference) return fail()

  try {
    const data = await verifyTransaction(reference)
    const action = interpretPaystackEvent({ event: 'charge.success', data })

    // The transaction must have been started for THIS organization.
    if (action.kind !== 'activate' || action.orgId !== authData.organization.id) return fail()

    await applyPaystackAction(action)
    return NextResponse.redirect(new URL('/dashboard?billing=success', origin))
  } catch (error) {
    log.error('billing.paystack_return_error', { orgId: authData.organization.id }, error)
    return fail()
  }
}
