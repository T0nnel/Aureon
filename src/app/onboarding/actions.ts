'use server'

export async function triggerInitialScanAction(): Promise<{ success: boolean }> {
  const novaUrl = process.env.NOVA_AI_URL ?? 'http://localhost:8000'
  const novaSecret = process.env.NOVA_AI_SECRET
  if (!novaSecret) {
    console.error('[onboarding] NOVA_AI_SECRET not configured — skipping initial scan')
    return { success: false }
  }
  try {
    // Fire-and-forget: we call our own API internally. The secret stays server-side.
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    await fetch(`${appUrl}/api/cron/scan`, {
      method: 'POST',
      headers: { 'x-nova-secret': novaSecret },
    })
  } catch (err) {
    console.error('[onboarding] Initial scan trigger failed:', err)
  }
  return { success: true }
}

import { createClient } from '@/utils/supabase/server'
import { db } from '@/db'
import { users, organizations, organizationMembers, aiAgents, invoices, clients } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { assertCanAddInvoices } from '@/lib/plans.server'
import { trackEvent } from '@/lib/analytics'

export async function createOrganizationAction(name: string, industry: string, currency: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) throw new Error('Not authenticated')

  const existing = await db.select().from(users).where(eq(users.id, user.id)).limit(1)
  if (existing.length === 0) {
    await db.insert(users).values({
      id: user.id,
      email: user.email || 'user@aureon.ai',
      name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
    })
    trackEvent('SIGNED_UP', { userId: user.id })
  }

  const slug = `${user.id.substring(0, 8)}-${Date.now().toString(36)}`
  
  const now = new Date()
  const trialEnds = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

  const [newOrg] = await db.insert(organizations).values({
    name,
    slug,
    industry,
    onboarded: true,
    plan: 'trial',
    trialStartedAt: now,
    trialEndsAt: trialEnds,
  }).returning()
  
  await db.insert(organizationMembers).values({
    organizationId: newOrg.id,
    userId: user.id,
    role: 'owner'
  })
  
  // Seed default Nova AI Finance Assistant agent
  await db.insert(aiAgents).values({
    organizationId: newOrg.id,
    name: 'Nova',
    role: 'AI Finance Assistant',
    configuration: JSON.stringify({
      tone: 'professional',
      followUpThresholdDays: 3,
      autoScanFrequency: 'daily',
      riskLevel: 'high_approval_required',
    }),
    status: 'active',
  })

  trackEvent('ORGANIZATION_CREATED', { organizationId: newOrg.id, userId: user.id })
  trackEvent('ONBOARDING_STARTED', { organizationId: newOrg.id, userId: user.id })

  return { success: true, orgId: newOrg.id }
}

export async function importInvoicesAction(orgId: string, importedData: any[]) {
  // Validate basic auth again just to be safe
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  
  // Quick validation of membership
  const memberships = await db.select().from(organizationMembers)
    .where(eq(organizationMembers.userId, user.id))
  
  if (!memberships.some(m => m.organizationId === orgId)) {
    throw new Error('Unauthorized')
  }

  const unpaidRows = importedData.filter((row) => {
    const statusStr = (row['Status'] || 'sent').toString().toLowerCase()
    return statusStr !== 'paid'
  })
  await assertCanAddInvoices(orgId, unpaidRows.length)

  // Iterate over data and insert clients + invoices
  let importedCount = 0
  for (const row of importedData) {
    // Basic structure expected:
    // Invoice Number, Client Name, Client Email, Amount, Due Date, Status
    
    // 1. Find or create client
    let clientRow = await db.query.clients.findFirst({
      where: (clients, { eq, and }) => and(
        eq(clients.organizationId, orgId),
        eq(clients.name, row['Client Name'])
      )
    })

    if (!clientRow) {
      const [newClient] = await db.insert(clients).values({
        organizationId: orgId,
        name: row['Client Name'],
        email: row['Client Email'] || null,
      }).returning()
      clientRow = newClient
    }

    // 2. Insert Invoice
    // Convert amount to cents. Assume CSV amount is e.g. "1500" or "1500.50"
    const parsedAmount = parseFloat(String(row['Amount']).replace(/[^0-9.]/g, ''))
    if (isNaN(parsedAmount)) continue

    const amountInCents = Math.round(parsedAmount * 100)
    
    const dueDateStr = row['Due Date']
    let dueDate = new Date(dueDateStr)
    if (isNaN(dueDate.getTime())) {
      dueDate = new Date() // fallback
    }

    const issueDateStr = row['Issue Date']
    let issueDate = new Date(issueDateStr)
    if (isNaN(issueDate.getTime())) {
      issueDate = new Date() // fallback
    }

    const statusStr = (row['Status'] || 'sent').toString().toLowerCase()
    const validStatus = ['draft', 'sent', 'paid', 'overdue'].includes(statusStr) ? statusStr : 'sent'

    await db.insert(invoices).values({
      organizationId: orgId,
      clientId: clientRow.id,
      invoiceNumber: row['Invoice Number'] || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: amountInCents,
      currency: row['Currency'] || 'USD',
      issueDate,
      dueDate,
      status: validStatus,
      paidAt: validStatus === 'paid' ? dueDate : null,
    })
    
    importedCount++
  }

  trackEvent('CSV_IMPORTED', { organizationId: orgId, userId: user.id, invoiceCount: importedCount })
  trackEvent('ONBOARDING_COMPLETED', { organizationId: orgId, userId: user.id })
  trackEvent('AHA_MOMENT_REACHED', { organizationId: orgId, userId: user.id, trigger: 'csv_import' })

  return { success: true, count: importedCount }
}
