'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/utils/permissions'
import { db } from '@/db'
import { clients, activities } from '@/db/schema'
import { eq, and } from 'drizzle-orm'

export async function createClientAction(formData: FormData) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager', 'member'])

  const name = formData.get('name') as string
  const email = formData.get('email') as string
  const company = formData.get('company') as string

  if (!name) throw new Error('Client name is required')

  const [newClient] = await db.insert(clients).values({
    organizationId: orgId,
    name,
    email: email || null,
    company: company || null,
    status: 'active',
  }).returning()

  await db.insert(activities).values({
    organizationId: orgId,
    type: 'client_created',
    description: `Added new client: ${name} (${company || 'Individual'})`,
  })

  revalidatePath('/dashboard/clients')
  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard')
  return { success: true, client: newClient }
}

export async function deleteClientAction(clientId: string) {
  const { organizationId: orgId } = await requireRole(['owner', 'admin', 'finance_manager'])

  await db.delete(clients).where(
    and(eq(clients.id, clientId), eq(clients.organizationId, orgId))
  )

  revalidatePath('/dashboard/clients')
  revalidatePath('/dashboard/invoices')
  revalidatePath('/dashboard')
  return { success: true }
}
