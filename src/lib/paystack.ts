/**
 * Paystack (Kenya) subscription billing.
 *
 * Flow: /checkout -> initializeTransaction(plan) -> Paystack hosted page ->
 *   (a) browser returns to /api/billing/paystack/return, which verifies the
 *       transaction server-side and activates the plan immediately, and
 *   (b) Paystack calls /api/webhooks/paystack for the same charge plus all
 *       later renewals / failures / cancellations.
 * Both paths use interpretPaystackEvent + applyPaystackAction, which are idempotent.
 */
import { getProPrice } from '@/lib/launch-flags'

const API = 'https://api.paystack.co'
const PLAN_NAME = 'Aureon Pro (monthly)'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ────────────────────────────────────────────────────────────
// API client
// ────────────────────────────────────────────────────────────

async function paystackFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) throw new Error('PAYSTACK_SECRET_KEY is not configured')

  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  })
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null
  if (!res.ok || !json?.status) {
    throw new Error(`Paystack ${path} failed: ${json?.message ?? res.statusText}`)
  }
  return json.data as T
}

interface PaystackPlan {
  plan_code: string
  name: string
  amount: number
  interval: string
  currency: string
  is_deleted?: boolean
  is_archived?: boolean
}

let cachedPlanCode: string | null = null

/** Returns the Pro plan code: env override, else find-or-create on Paystack. */
export async function ensureProPlan(): Promise<string> {
  if (process.env.PAYSTACK_PLAN_PRO) return process.env.PAYSTACK_PLAN_PRO
  if (cachedPlanCode) return cachedPlanCode

  const { currency, subunit } = getProPrice()
  const plans = await paystackFetch<PaystackPlan[]>('/plan?perPage=100')
  const existing = plans.find(
    (p) =>
      p.name === PLAN_NAME &&
      p.interval === 'monthly' &&
      p.currency === currency &&
      p.amount === subunit &&
      !p.is_deleted &&
      !p.is_archived,
  )
  if (existing) return (cachedPlanCode = existing.plan_code)

  const created = await paystackFetch<PaystackPlan>('/plan', {
    method: 'POST',
    body: JSON.stringify({ name: PLAN_NAME, interval: 'monthly', amount: subunit, currency }),
  })
  return (cachedPlanCode = created.plan_code)
}

export async function initializeTransaction(args: {
  email: string
  organizationId: string
  callbackUrl: string
}): Promise<{ authorization_url: string; reference: string }> {
  const planCode = await ensureProPlan()
  const { currency, subunit } = getProPrice()
  return paystackFetch('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: args.email,
      amount: subunit, // overridden by the plan amount, but Paystack requires the field
      currency,
      plan: planCode,
      callback_url: args.callbackUrl,
      metadata: { source: 'aureon', organization_id: args.organizationId, plan_key: 'pro' },
    }),
  })
}

export async function verifyTransaction(reference: string): Promise<Record<string, unknown>> {
  return paystackFetch(`/transaction/verify/${encodeURIComponent(reference)}`)
}

// ────────────────────────────────────────────────────────────
// Event interpretation (pure, unit-tested)
// ────────────────────────────────────────────────────────────

export type PaystackAction =
  | { kind: 'activate'; orgId: string | null; customerCode: string; paidAt: Date }
  | { kind: 'link_subscription'; customerCode: string; subscriptionCode: string; nextPaymentDate: Date | null }
  | { kind: 'past_due'; customerCode: string }
  | { kind: 'cancelled'; customerCode: string }
  | { kind: 'ignore'; reason: string }

type Json = Record<string, unknown>
const asObj = (v: unknown): Json | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null)
const asStr = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null)

export function addMonthsUTC(date: Date, months: number): Date {
  const d = new Date(date.getTime())
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, lastDay))
  return d
}

function parseDate(v: unknown): Date | null {
  const s = asStr(v)
  if (!s) return null
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

export function interpretPaystackEvent(payload: unknown): PaystackAction {
  const root = asObj(payload)
  const event = asStr(root?.event)
  const data = asObj(root?.data)
  if (!event || !data) return { kind: 'ignore', reason: 'malformed payload' }

  const customerCode = asStr(asObj(data.customer)?.customer_code)

  switch (event) {
    case 'charge.success': {
      if (data.status !== 'success') return { kind: 'ignore', reason: 'charge not successful' }
      if (!customerCode) return { kind: 'ignore', reason: 'no customer code' }

      const metadata = asObj(data.metadata)
      const metaOrg = asStr(metadata?.organization_id)
      const orgId = metaOrg && UUID_RE.test(metaOrg) && metadata?.source === 'aureon' ? metaOrg : null
      const isPlanCharge = !!asObj(data.plan) || !!asStr(data.plan)

      // Only subscription charges: either our checkout (metadata) or a plan renewal.
      if (!orgId && !isPlanCharge) return { kind: 'ignore', reason: 'not an Aureon subscription charge' }

      return { kind: 'activate', orgId, customerCode, paidAt: parseDate(data.paid_at) ?? new Date() }
    }
    case 'subscription.create': {
      const subscriptionCode = asStr(data.subscription_code)
      if (!customerCode || !subscriptionCode) return { kind: 'ignore', reason: 'incomplete subscription event' }
      return {
        kind: 'link_subscription',
        customerCode,
        subscriptionCode,
        nextPaymentDate: parseDate(data.next_payment_date),
      }
    }
    case 'invoice.payment_failed':
      return customerCode ? { kind: 'past_due', customerCode } : { kind: 'ignore', reason: 'no customer code' }
    case 'subscription.disable':
    case 'subscription.not_renew':
      return customerCode ? { kind: 'cancelled', customerCode } : { kind: 'ignore', reason: 'no customer code' }
    default:
      return { kind: 'ignore', reason: `unhandled event ${event}` }
  }
}
