'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { organizations } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { requireRole } from '@/utils/permissions'
import { createClient } from '@/utils/supabase/server'

export async function deleteWorkspaceAction(password: string) {
  if (!password) {
    throw new Error('Password is required to delete your workspace.')
  }

  const { organizationId, user } = await requireRole(['owner'])
  if (!user.email) {
    throw new Error('Could not verify your account email.')
  }

  const supabase = await createClient()
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password,
  })

  if (authError) {
    throw new Error('Incorrect password. Workspace was not deleted.')
  }

  // Due to onDelete: cascade, this deletes all related records (invoices, clients, etc)
  await db.delete(organizations).where(eq(organizations.id, organizationId))
  await supabase.auth.signOut()

  revalidatePath('/')
  return { success: true }
}
