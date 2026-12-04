import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/db'
import { integrations } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { syncQuickBooksOrganization } from '@/lib/integrations/sync/quickbooks-sync'
import { verifyHmacSignature } from '@/lib/webhook-verify'

// Intuit sends a signature to verify the webhook payload is genuine
function verifyIntuitSignature(payload: string, signature: string): boolean {
  return verifyHmacSignature({
    payload,
    signature,
    secret: process.env.QUICKBOOKS_WEBHOOK_VERIFIER_TOKEN,
    encoding: 'base64',
  })
}

export async function POST(request: NextRequest) {
  try {
    const signature = request.headers.get('intuit-signature') || ''
    const rawBody = await request.text()

    // 1. Validate the signature to prevent spoofed webhook calls
    if (!verifyIntuitSignature(rawBody, signature)) {
      console.error('[QB Webhook] Invalid signature — request rejected.')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let payload
    try {
      payload = JSON.parse(rawBody)
    } catch {
      return NextResponse.json({ error: 'Bad JSON' }, { status: 400 })
    }
    const eventNotifications = payload.eventNotifications || []

    // 2. Process each notification (one per realm/company)
    for (const notification of eventNotifications) {
      const realmId = notification.realmId
      if (!realmId) continue

      // Find the org that owns this QuickBooks realm
      const integration = await db.query.integrations.findFirst({
        where: and(
          eq(integrations.provider, 'quickbooks'),
          eq(integrations.externalAccountId, realmId)
        )
      })

      if (integration && ['disconnected', 'expired'].includes(integration.status)) continue

      if (!integration) {
        console.warn(`[QB Webhook] No org found for realmId: ${realmId}`)
        continue
      }

      const entities = notification.dataChangeEvent?.entities || []
      const relevantEntities = entities.filter((e: { name?: string }) =>
        ['Invoice', 'Customer', 'Payment'].includes(e.name || '')
      )

      if (relevantEntities.length === 0) continue

      // 3. Trigger a targeted sync for this organization
      console.log(`[QB Webhook] Triggering sync for org ${integration.organizationId} — entities: ${relevantEntities.map((e: { name?: string }) => e.name).join(', ')}`)
      
      // Run sync in background — don't await to respond to Intuit quickly
      syncQuickBooksOrganization(integration.organizationId).catch((err: Error) => {
        console.error(`[QB Webhook] Sync failed for org ${integration.organizationId}:`, err)
      })
    }

    // Intuit requires a 200 response within 5 seconds
    return NextResponse.json({ received: true }, { status: 200 })

  } catch (error) {
    console.error('[QB Webhook] Error processing webhook:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
