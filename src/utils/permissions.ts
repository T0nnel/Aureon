import { organizations, organizationMembers } from '@/db/schema'
import { getAuthenticatedUserAndOrg } from './auth'

import { FeatureKey, hasFeature } from '@/lib/plans'

export type OrgType = typeof organizations.$inferSelect
export type MemberType = typeof organizationMembers.$inferSelect

/**
 * Verifies if the currently logged in user has the required role within the organization.
 * Automatically checks authentication and org membership.
 * Throws an error if unauthorized (useful for Server Actions).
 */
export async function requireRole(allowedRoles: ('owner' | 'admin' | 'member' | 'finance_manager' | 'viewer')[]) {
  const authData = await getAuthenticatedUserAndOrg()
  
  if (!authData?.user || !authData?.organizationId || !authData?.role) {
    throw new Error('Unauthorized')
  }

  if (!allowedRoles.includes(authData.role as any)) {
    throw new Error(`Forbidden: requires one of roles [${allowedRoles.join(', ')}]`)
  }
  
  return authData as {
    user: NonNullable<typeof authData.user>
    organization: typeof authData.organization
    organizationId: string
    role: string
  }
}

/**
 * Throws an error if the organization does not have access to the feature.
 */
export async function requireFeature(feature: FeatureKey) {
  const authData = await getAuthenticatedUserAndOrg()
  
  if (!authData?.user || !authData?.organizationId || !authData?.organization) {
    throw new Error('Unauthorized')
  }

  if (!hasFeature(authData.organization, feature)) {
    throw new Error(`Feature '${feature}' requires a plan upgrade.`)
  }

  return authData as {
    user: NonNullable<typeof authData.user>
    organization: NonNullable<typeof authData.organization>
    organizationId: string
    role: string | null
  }
}
