import { cache } from 'react'
import { createClient } from './supabase/server'
import { db } from '@/db'
import { users, organizations, organizationMembers } from '@/db/schema'
import { eq } from 'drizzle-orm'

export const getAuthenticatedUserAndOrg = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  // Single joined query for membership + organization
  const rows = await db
    .select({
      organizationId: organizationMembers.organizationId,
      role: organizationMembers.role,
      organization: organizations,
    })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
    .where(eq(organizationMembers.userId, user.id))
    .limit(1)

  if (rows.length === 0) {
    // Ensure db user record exists for onboarding
    const dbUser = await db.select({ id: users.id }).from(users).where(eq(users.id, user.id)).limit(1)
    if (dbUser.length === 0) {
      try {
        await db.insert(users).values({
          id: user.id,
          email: user.email || 'user@aureon.ai',
          name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        })
      } catch (e) {
        console.error('Error auto-creating db user:', e)
      }
    }
    return {
      user,
      organization: null,
      organizationId: null,
      role: null,
    }
  }

  return {
    user,
    organization: rows[0].organization,
    organizationId: rows[0].organizationId,
    role: rows[0].role,
  }
})

export type AuthData = NonNullable<Awaited<ReturnType<typeof getAuthenticatedUserAndOrg>>>
export type AuthedOrg = NonNullable<AuthData['organization']>

export async function getOrganizationId() {
  const authData = await getAuthenticatedUserAndOrg()
  return authData?.organizationId || null
}
