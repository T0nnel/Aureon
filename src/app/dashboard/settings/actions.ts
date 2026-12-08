'use server'

import { revalidatePath } from 'next/cache'
import { getOrganizationId, getAuthenticatedUserAndOrg } from '@/utils/auth'
import { isAdminEmail } from '@/lib/admin'
import { requireRole, requireFeature } from '@/utils/permissions'
import { db } from '@/db'
import { organizations, invites } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { randomBytes } from 'crypto'
import { sendEmail } from '@/lib/email'

const escapeHtml = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export async function updatePlanAction(plan: 'trial' | 'starter' | 'pro' | 'enterprise' | 'free') {
  const authData = await getAuthenticatedUserAndOrg()
  if (!isAdminEmail(authData?.user?.email)) {
    throw new Error('Unauthorized: Admin account required.')
  }
  const { organizationId } = await requireRole(['owner'])

  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Plan changes must be done via the billing dashboard in production.')
  }

  await db.update(organizations)
    .set({ plan })
    .where(eq(organizations.id, organizationId))

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/settings')
  return { success: true }
}

export async function saveNovaSettingsAction(formData: { rules: string; whiteLabel: boolean }) {
  const { organizationId } = await requireRole(['owner', 'admin'])
  await requireFeature('custom_ai_rules')

  await db.update(organizations)
    .set({
      novaCustomRules: formData.rules.trim() || null,
      whiteLabelEmails: formData.whiteLabel,
    })
    .where(eq(organizations.id, organizationId))

  revalidatePath('/dashboard/settings')
  return { success: true }
}

export async function inviteTeamMemberAction(email: string, role: 'admin' | 'member') {
  const { organization, organizationId } = await requireRole(['owner', 'admin'])
  await requireFeature('team_invites')

  if (!organization) throw new Error('Organization not found')

  const orgId = organizationId
  const orgName = organization.name

  // Sanitize input
  const sanitizedEmail = email.trim().toLowerCase()
  const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/
  if (!emailRegex.test(sanitizedEmail)) {
    return { success: false, error: 'Invalid email address.' }
  }

  // Generate a secure random token
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

  // Upsert invite (re-invite replaces the old token)
  await db.delete(invites).where(
    and(eq(invites.organizationId, orgId), eq(invites.email, sanitizedEmail))
  )
  await db.insert(invites).values({
    organizationId: orgId,
    email: sanitizedEmail,
    role,
    token,
    status: 'pending',
    expiresAt,
  })

  // Send invite email via Resend
  const inviteUrl = `${APP_URL}/invite?token=${token}`
  const safeOrgName = escapeHtml(orgName)
  const safeRole = escapeHtml(role)
  const sent = await sendEmail({
    to: sanitizedEmail,
    subject: `You've been invited to join ${orgName} on Aureon`,
    text: `${orgName} has invited you to join their workspace on Aureon as ${role}. Accept: ${inviteUrl} (expires in 7 days).`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 32px; background: #0f0f14; color: #e2e2e8; border-radius: 12px;">
        <h1 style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 8px;">You're invited! 🎉</h1>
        <p style="color: #a1a1aa; font-size: 15px; margin-bottom: 24px;">
          <strong style="color: #e2e2e8;">${safeOrgName}</strong> has invited you to join their workspace on <strong style="color: #e2e2e8;">Aureon</strong> as a <strong style="color: #e2e2e8; text-transform: capitalize;">${safeRole}</strong>.
        </p>
        <a href="${inviteUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">
          Accept Invite
        </a>
        <p style="color: #71717a; font-size: 12px; margin-top: 24px;">
          This invite link expires in 7 days. If you were not expecting this, you can safely ignore this email.
        </p>
      </div>
    `,
  })

  if (!sent.success) {
    return { success: false, error: `Invite saved but the email could not be sent: ${sent.error}` }
  }

  revalidatePath('/dashboard/settings')
  return { success: true }
}
