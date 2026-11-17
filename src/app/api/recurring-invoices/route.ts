import { NextResponse } from 'next/server'
import { db } from '@/db'
import { recurringInvoices } from '@/db/schema'
import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { z } from 'zod'
import { hasFeature } from '@/lib/plans'

const recurringInvoiceSchema = z.object({
  clientId: z.string().uuid(),
  title: z.string().min(1),
  scheduleType: z.enum(['monthly', 'weekly', 'biweekly', 'quarterly', 'yearly']),
  scheduleDay: z.number().int().optional().nullable(),
  startDate: z.string().datetime().or(z.string()),
  timezone: z.string().min(1),
  currency: z.string().length(3),
  lineItems: z.array(z.any()),
  subtotal: z.number().int().min(0),
  tax: z.number().int().min(0).default(0),
  discount: z.number().int().min(0).default(0),
  total: z.number().int().min(0),
  paymentTerms: z.string().min(1),
  notes: z.string().optional().nullable(),
  customerMessage: z.string().optional().nullable(),
  autoSend: z.boolean(),
  quickbooksCustomerId: z.string().optional().nullable(),
})

export async function POST(request: Request) {
  try {
    const authData = await getAuthenticatedUserAndOrg()
    const org = authData?.organization
    if (!org) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const rawBody = await request.json()
    const validationResult = recurringInvoiceSchema.safeParse(rawBody)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid payload', details: validationResult.error.format() },
        { status: 400 }
      )
    }
    
    const body = validationResult.data

    // Enforce Pro feature gating if auto_send is requested
    if (body.autoSend && !hasFeature(org, 'recurring_invoices')) {
      return NextResponse.json(
        { error: 'Automatic sending requires a Pro or Enterprise plan.' },
        { status: 403 }
      )
    }

    const nextInvoiceDate = new Date(body.startDate)

    const [newRecurring] = await db.insert(recurringInvoices).values({
      organizationId: org.id,
      clientId: body.clientId,
      title: body.title,
      scheduleType: body.scheduleType,
      scheduleDay: body.scheduleDay,
      startDate: new Date(body.startDate),
      timezone: body.timezone,
      currency: body.currency,
      lineItems: JSON.stringify(body.lineItems),
      subtotal: body.subtotal,
      tax: body.tax,
      discount: body.discount,
      total: body.total,
      paymentTerms: body.paymentTerms,
      notes: body.notes,
      customerMessage: body.customerMessage,
      autoSend: body.autoSend,
      quickbooksCustomerId: body.quickbooksCustomerId,
      nextInvoiceDate: nextInvoiceDate
    }).returning({ id: recurringInvoices.id })

    return NextResponse.json({ success: true, id: newRecurring.id })
  } catch (error: any) {
    console.error('Failed to create recurring invoice:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
