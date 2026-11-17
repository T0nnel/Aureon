import { createClient } from './supabase/server'
import { db } from '@/db'
import { users, organizations, organizationMembers } from '@/db/schema'
import { eq } from 'drizzle-orm'

export async function getAuthenticatedUserAndOrg() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return null

  // Check if user exists in DB
  let dbUser = await db.select().from(users).where(eq(users.id, user.id)).limit(1)
  
  if (dbUser.length === 0) {
    try {
      const insertedUser = await db.insert(users).values({
        id: user.id,
        email: user.email || 'user@aureon.ai',
        name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
      }).returning()
      dbUser = insertedUser
    } catch (e) {
      console.error('Error auto-creating db user:', e)
    }
  }

  // Check for membership
  const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id)).limit(1)
  
  let orgId: string | null = null
  let role: string | null = null
  if (memberships.length > 0) {
    orgId = memberships[0].organizationId
    role = memberships[0].role
  }

  let org = null
  if (orgId) {
    const orgs = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1)
    org = orgs[0] || null
  }

  return {
    user,
    organization: org,
    organizationId: orgId,
    role,
  }
}

export type AuthData = NonNullable<Awaited<ReturnType<typeof getAuthenticatedUserAndOrg>>>
export type AuthedOrg = NonNullable<AuthData['organization']>


export async function getOrganizationId() {
  const authData = await getAuthenticatedUserAndOrg()
  return authData?.organizationId || null
}
