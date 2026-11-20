import { NextResponse } from 'next/server'
import { db } from '@/db'
import { recurringInvoices } from '@/db/schema'
import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { eq, and } from 'drizzle-orm'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authData = await getAuthenticatedUserAndOrg()
    const org = authData?.organization
    if (!org) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!['owner', 'admin', 'finance_manager'].includes(authData.role || '')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const body = await request.json()
    const { status } = body

    if (!['active', 'paused', 'cancelled'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    const updated = await db.update(recurringInvoices)
      .set({ status })
      .where(and(
        eq(recurringInvoices.id, id),
        eq(recurringInvoices.organizationId, org.id)
      ))
      .returning({ id: recurringInvoices.id })

    if (updated.length === 0) {
      return NextResponse.json({ error: 'Not found or unauthorized' }, { status: 404 })
    }

    return NextResponse.json({ success: true, id: updated[0].id, status })
  } catch (error: unknown) {
    console.error('Failed to update recurring invoice status:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal error' }, { status: 500 })
  }
}
