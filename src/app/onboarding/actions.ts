'use server'

import { createClient } from '@/utils/supabase/server'
import { db } from '@/db'
import { users, organizations, organizationMembers, aiAgents, invoices, clients } from '@/db/schema'
import { and, eq, inArray } from 'drizzle-orm'
import { assertCanAddInvoices } from '@/lib/plans.server'
import { trackEvent } from '@/lib/analytics'
import { validateInvoiceImport, type CsvInvoiceRow } from '@/lib/invoice-import'

export async function createOrganizationAction(name: string, industry: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) throw new Error('Not authenticated')
  const cleanName = name.trim()
  if (!cleanName) throw new Error('Organization name is required.')
  if (!['agency', 'freelance', 'saas', 'other'].includes(industry)) {
    throw new Error('Choose a valid business type.')
  }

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
    name: cleanName,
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
    role: 'owner',
  })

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

export async function importInvoicesAction(orgId: string, importedData: CsvInvoiceRow[]) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  if (!orgId) throw new Error('Choose a workspace before importing invoices.')
  if (!Array.isArray(importedData) || importedData.length > 5000) {
    throw new Error('This import is too large. Upload a CSV with no more than 5,000 invoices.')
  }
  const malformedRow = importedData.some((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return true
    const entries = Object.entries(row)
    return entries.length > 64 || entries.some(([key, value]) =>
      key.length > 100 || (value != null && !['string', 'number', 'boolean'].includes(typeof value)) || String(value ?? '').length > 2000,
    )
  })
  if (malformedRow) throw new Error('One or more CSV rows has an unsupported value or is too large.')

  const memberships = await db.select({ role: organizationMembers.role })
    .from(organizationMembers)
    .where(and(
      eq(organizationMembers.userId, user.id),
      eq(organizationMembers.organizationId, orgId),
    ))
  if (!memberships.some(({ role }) => ['owner', 'admin', 'finance_manager', 'member'].includes(role))) {
    throw new Error('You do not have permission to import invoices into this workspace.')
  }

  const { rows, issues } = validateInvoiceImport(importedData)
  if (issues.length > 0) {
    const details = issues.slice(0, 8).map(({ rowNumber, message }) =>
      rowNumber ? `Row ${rowNumber}: ${message}` : message,
    )
    const additional = issues.length > details.length ? ` And ${issues.length - details.length} more row${issues.length - details.length === 1 ? '' : 's'}.` : ''
    throw new Error(`${details.join(' ')}${additional}`)
  }

  await assertCanAddInvoices(orgId, rows.filter(({ status }) => status !== 'paid').length)

  await db.transaction(async (tx) => {
    const invoiceNumbers = rows.map(({ invoiceNumber }) => invoiceNumber)
    const existingInvoices = invoiceNumbers.length === 0 ? [] : await tx
      .select({ invoiceNumber: invoices.invoiceNumber })
      .from(invoices)
      .where(and(
        eq(invoices.organizationId, orgId),
        inArray(invoices.invoiceNumber, invoiceNumbers),
      ))
    if (existingInvoices.length > 0) {
      const duplicates = existingInvoices.map(({ invoiceNumber }) => invoiceNumber).join(', ')
      throw new Error(`These invoice numbers already exist in this workspace: ${duplicates}. Remove them from the CSV and try again.`)
    }

    const existingClients = await tx.select({ id: clients.id, name: clients.name })
      .from(clients)
      .where(eq(clients.organizationId, orgId))
    const clientIdsByName = new Map(existingClients.map(({ id, name }) => [name.trim().toLocaleLowerCase(), id]))

    for (const row of rows) {
      const clientKey = row.clientName.trim().toLocaleLowerCase()
      let clientId = clientIdsByName.get(clientKey)
      if (!clientId) {
        const [createdClient] = await tx.insert(clients).values({
          organizationId: orgId,
          name: row.clientName,
          email: row.clientEmail,
          status: 'active',
        }).returning({ id: clients.id })
        clientId = createdClient.id
        clientIdsByName.set(clientKey, clientId)
      }

      await tx.insert(invoices).values({
        organizationId: orgId,
        clientId,
        invoiceNumber: row.invoiceNumber,
        amount: row.amount,
        currency: row.currency,
        issueDate: row.issueDate,
        dueDate: row.dueDate,
        status: row.status,
        paidAt: row.status === 'paid' ? row.dueDate : null,
      })
    }
  })

  trackEvent('CSV_IMPORTED', { organizationId: orgId, userId: user.id, invoiceCount: rows.length })
  trackEvent('ONBOARDING_COMPLETED', { organizationId: orgId, userId: user.id })
  trackEvent('AHA_MOMENT_REACHED', { organizationId: orgId, userId: user.id, trigger: 'csv_import' })

  return { success: true, count: rows.length }
}
