import { db } from '@/db'
import { organizations } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { log } from '@/lib/logger'
import { addMonthsUTC, type PaystackAction } from '@/lib/paystack'

export interface ApplyResult {
  /** Paystack should redeliver (we could not match the customer yet). */
  retry: boolean
  applied: boolean
}

async function findOrgByCustomer(customerCode: string) {
  const rows = await db
    .select()
    .from(organizations)
    .where(eq(organizations.providerCustomerId, customerCode))
    .limit(1)
  return rows[0] ?? null
}

/** Idempotent: applying the same action twice leaves the same state. */
export async function applyPaystackAction(action: PaystackAction): Promise<ApplyResult> {
  switch (action.kind) {
    case 'ignore':
      return { retry: false, applied: false }

    case 'activate': {
      let org = null
      if (action.orgId) {
        const rows = await db.select().from(organizations).where(eq(organizations.id, action.orgId)).limit(1)
        org = rows[0] ?? null
      } else {
        org = await findOrgByCustomer(action.customerCode)
      }
      if (!org) {
        log.warn('billing.paystack_org_not_found', { meta: { kind: action.kind } })
        return { retry: false, applied: false }
      }

      const computedEnd = addMonthsUTC(action.paidAt, 1)
      // Never move the paid-through date backwards (duplicate/out-of-order events).
      const currentEnd = org.currentPeriodEnd ? new Date(org.currentPeriodEnd) : null
      const periodEnd = currentEnd && currentEnd > computedEnd ? currentEnd : computedEnd

      await db
        .update(organizations)
        .set({
          plan: 'pro',
          subscriptionStatus: 'active',
          providerCustomerId: action.customerCode,
          currentPeriodEnd: periodEnd,
        })
        .where(eq(organizations.id, org.id))
      log.info('billing.paystack_activated', { orgId: org.id })
      return { retry: false, applied: true }
    }

    case 'link_subscription': {
      const org = await findOrgByCustomer(action.customerCode)
      // charge.success normally lands first; if not, ask Paystack to redeliver.
      if (!org) return { retry: true, applied: false }
      await db
        .update(organizations)
        .set({
          providerSubscriptionId: action.subscriptionCode,
          subscriptionStatus: 'active',
          ...(action.nextPaymentDate ? { currentPeriodEnd: action.nextPaymentDate } : {}),
        })
        .where(eq(organizations.id, org.id))
      return { retry: false, applied: true }
    }

    case 'past_due':
    case 'cancelled': {
      const org = await findOrgByCustomer(action.customerCode)
      if (!org) return { retry: false, applied: false }
      // Plan is deliberately untouched: the subscription sweep downgrades after the paid period lapses.
      await db
        .update(organizations)
        .set({ subscriptionStatus: action.kind === 'past_due' ? 'past_due' : 'cancelled' })
        .where(eq(organizations.id, org.id))
      log.info(`billing.paystack_${action.kind}`, { orgId: org.id })
      return { retry: false, applied: true }
    }
  }
}
