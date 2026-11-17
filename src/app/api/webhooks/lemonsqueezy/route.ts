import { NextResponse } from 'next/server'
import { db } from '@/db'
import { organizations } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { verifyHmacSignature } from '@/lib/webhook-verify'
import { resolvePlanFromVariant } from '@/lib/billing'
import { log } from '@/lib/logger'

export async function POST(req: Request) {
  try {
    const text = await req.text()
    const signature = req.headers.get('x-signature') || ''

    // Verify signature
    if (!verifyHmacSignature({
      payload: text,
      signature,
      secret: process.env.LEMONSQUEEZY_WEBHOOK_SECRET,
      encoding: 'hex',
    })) {
      return new NextResponse('Invalid signature', { status: 401 })
    }

    const payload = JSON.parse(text)
    const eventName = payload.meta.event_name
    const data = payload.data
    const attributes = data.attributes

    // In Lemon Squeezy, we pass the organization ID in the checkout's custom_data
    const custom = payload.meta?.custom_data || {}
    const orgId = custom.organization_id || custom.org_id

    if (!orgId) {
      console.warn('Received webhook without organization_id custom data')
      return new NextResponse('Missing organization_id', { status: 400 })
    }

    if (eventName === 'subscription_created' || eventName === 'subscription_updated') {
      const status = attributes.status // 'active', 'past_due', 'cancelled', 'unpaid'
      const customerId = attributes.customer_id.toString()
      const subscriptionId = data.id.toString()
      const currentPeriodEnd = new Date(attributes.renews_at)

      // Resolve which plan this purchase actually maps to.
      const variantId = data.relationships?.variant?.data?.id?.toString() ?? null
      const resolution = resolvePlanFromVariant({
        variantName: attributes.variant_name ?? null,
        variantId,
      })
      if (resolution.matchedBy === 'fallback') {
        log.warn('billing.variant_unmapped', {
          orgId,
          meta: {
            variantName: attributes.variant_name ?? null,
            variantId,
            eventName,
            // Fallback is 'pro' so a misnamed variant never silently
            // downgrades a paying customer — but surface it loudly.
            resolvedPlan: resolution.plan,
          },
        })
      }

      await db.update(organizations)
        .set({
          plan: resolution.plan,
          subscriptionStatus: status,
          providerCustomerId: customerId,
          providerSubscriptionId: subscriptionId,
          currentPeriodEnd: currentPeriodEnd,
        })
        .where(eq(organizations.id, orgId))
        
    } else if (eventName === 'subscription_cancelled' || eventName === 'subscription_expired') {
      const periodEnd = attributes.ends_at ? new Date(attributes.ends_at) : new Date()
      const expired = eventName === 'subscription_expired' || periodEnd <= new Date()

      await db.update(organizations)
        .set({
          subscriptionStatus: 'cancelled',
          // Never touch plan on cancellation: the customer keeps whichever
          // plan they PAID for through the period end; the subscription
          // sweep downgrades them when it actually lapses. (The old code
          // stamped 'pro'/'free' here — silently upgrading Starter orgs.)
          plan: expired ? 'trial' : undefined,
          currentPeriodEnd: periodEnd,
        })
        .where(eq(organizations.id, orgId))
    }

    return new NextResponse('OK', { status: 200 })
  } catch (error: unknown) {
    log.error('webhook.lemonsqueezy_error', { meta: { provider: 'lemonsqueezy' } }, error)
    const message = error instanceof Error ? error.message : 'Unknown webhook error'
    return new NextResponse(`Webhook Error: ${message}`, { status: 400 })
  }
}
