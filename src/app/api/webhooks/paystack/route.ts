import { NextResponse } from 'next/server'
import { verifyHmacSignature } from '@/lib/webhook-verify'
import { interpretPaystackEvent } from '@/lib/paystack'
import { applyPaystackAction } from '@/lib/paystack-billing'
import { log } from '@/lib/logger'

export async function POST(req: Request) {
  const raw = await req.text()
  const signature = req.headers.get('x-paystack-signature') || ''

  // Paystack signs the raw body with HMAC-SHA512 using your secret key.
  if (
    !verifyHmacSignature({
      payload: raw,
      signature,
      secret: process.env.PAYSTACK_SECRET_KEY,
      encoding: 'hex',
      algorithm: 'sha512',
    })
  ) {
    return new NextResponse('Invalid signature', { status: 401 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return new NextResponse('Bad JSON', { status: 400 })
  }

  try {
    const result = await applyPaystackAction(interpretPaystackEvent(payload))
    // Non-200 makes Paystack redeliver (live mode), used when events arrive out of order.
    return new NextResponse(result.retry ? 'Retry' : 'OK', { status: result.retry ? 503 : 200 })
  } catch (error) {
    log.error('webhook.paystack_error', { meta: { provider: 'paystack' } }, error)
    return new NextResponse('Webhook error', { status: 500 })
  }
}
