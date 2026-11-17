import { db } from '@/db'
import { invites, organizationMembers, users } from '@/db/schema'
import { eq, and, gt } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { CheckCircle2, XCircle, LogIn } from 'lucide-react'

interface Props {
  searchParams: Promise<{ token?: string }>
}

export default async function InvitePage({ searchParams }: Props) {
  const { token } = await searchParams

  if (!token) {
    return <InviteError message="No invite token provided." />
  }

  // Look up the invite
  const invite = await db.query.invites.findFirst({
    where: and(
      eq(invites.token, token),
      eq(invites.status, 'pending'),
      gt(invites.expiresAt, new Date())
    ),
  })

  if (!invite) {
    return <InviteError message="This invite link is invalid or has expired." />
  }

  // Check if user is logged in
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // If not logged in, redirect to login with returnTo
  if (!user) {
    redirect(`/login?returnTo=/invite?token=${token}`)
  }

  // Check if the logged-in user's email matches the invite
  if (user.email?.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <InviteError message={`This invite was sent to ${invite.email}. Please sign in with that email address to accept it.`} />
    )
  }

  // Accept the invite: add user to org, mark invite as accepted
  // Ensure user row exists in our users table
  await db.insert(users).values({
    id: user.id,
    email: user.email!,
    name: user.user_metadata?.name || null,
  }).onConflictDoNothing()

  // Check if already a member
  const existing = await db.query.organizationMembers.findFirst({
    where: and(
      eq(organizationMembers.organizationId, invite.organizationId),
      eq(organizationMembers.userId, user.id)
    )
  })

  if (!existing) {
    await db.insert(organizationMembers).values({
      organizationId: invite.organizationId,
      userId: user.id,
      role: invite.role,
    })
  }

  // Mark invite as accepted
  await db.update(invites)
    .set({ status: 'accepted' })
    .where(eq(invites.id, invite.id))

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border/60 bg-card/80 backdrop-blur-sm shadow-2xl">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          </div>
          <CardTitle className="text-2xl font-bold">You&apos;re in! 🎉</CardTitle>
          <CardDescription>
            You&apos;ve successfully joined the workspace as a <strong className="text-foreground capitalize">{invite.role}</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pt-2">
          <Link href="/dashboard">
            <Button className="gap-2">
              <LogIn className="h-4 w-4" />
              Go to Dashboard
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}

function InviteError({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border/60 bg-card/80 backdrop-blur-sm shadow-2xl">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <XCircle className="h-8 w-8 text-destructive" />
          </div>
          <CardTitle className="text-2xl font-bold">Invalid Invite</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pt-2">
          <Link href="/login">
            <Button variant="outline" className="gap-2">
              <LogIn className="h-4 w-4" />
              Sign In
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
