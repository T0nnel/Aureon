'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { organizations } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { requireRole } from '@/utils/permissions'

export async function deleteWorkspaceAction() {
  const { organizationId } = await requireRole(['owner'])

  // Due to onDelete: cascade, this deletes all related records (invoices, clients, etc)
  await db.delete(organizations).where(eq(organizations.id, organizationId))

  revalidatePath('/')
  return { success: true }
}
