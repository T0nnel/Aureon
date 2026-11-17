import { db } from '@/db'
import { invoices, organizations } from '@/db/schema'
import { and, count, eq, ne } from 'drizzle-orm'
import { normalizePlan, PLAN_LIMITS } from './plans'

export async function getActiveInvoiceCount(orgId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(invoices)
    .where(and(eq(invoices.organizationId, orgId), ne(invoices.status, 'paid')))
  return Number(row?.n ?? 0)
}

export async function assertCanAddInvoices(orgId: string, additional = 1): Promise<void> {
  const [org] = await db
    .select({ plan: organizations.plan })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)

  const plan = normalizePlan(org?.plan)
  const limit = PLAN_LIMITS[plan]?.maxActiveInvoices ?? 50

  if (limit === Infinity) return

  const current = await getActiveInvoiceCount(orgId)
  if (current + additional > limit) {
    throw new Error(
      `Your plan allows up to ${limit} active invoices. Upgrade to Pro for unlimited invoices.`,
    )
  }
}
