'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Users, UserPlus, Loader2, Clock, CheckCircle2, Crown } from 'lucide-react'
import { toast } from 'sonner'
import { inviteTeamMemberAction } from './actions'

interface Invite {
  id: string
  email: string
  role: string
  status: string
  createdAt: Date
}

interface Member {
  id: string
  email: string
  name?: string | null
  role: string
}

interface TeamMembersProps {
  isEnterprise: boolean
  members: Member[]
  pendingInvites: Invite[]
  currentUserEmail: string
}

export function TeamMembers({ isEnterprise, members, pendingInvites: initialInvites, currentUserEmail }: TeamMembersProps) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'member'>('member')
  const [isInviting, setIsInviting] = useState(false)
  const [pendingInvites, setPendingInvites] = useState<Invite[]>(initialInvites)

  const handleInvite = async () => {
    if (!email) return
    setIsInviting(true)
    try {
      const result = await inviteTeamMemberAction(email.trim(), role)
      if (result.success) {
        toast.success(`Invite sent to ${email}! They'll receive an email with a link to join.`)
        setPendingInvites(prev => [...prev, {
          id: Date.now().toString(),
          email: email.trim().toLowerCase(),
          role,
          status: 'pending',
          createdAt: new Date(),
        }])
        setEmail('')
      } else {
        toast.error(result.error || 'Failed to send invite.')
      }
    } catch {
      toast.error('Failed to send invite. Please try again.')
    } finally {
      setIsInviting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleInvite()
  }

  return (
    <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-3 border-b border-border/40">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Workspace Team
            </CardTitle>
            <CardDescription className="text-xs">Manage who has access to your organization&apos;s data.</CardDescription>
          </div>
          <Badge variant="outline" className="bg-purple-500/10 text-purple-500 border-purple-500/20">
            Enterprise
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-5">

        {/* Invite Form */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Invite a team member</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input 
              placeholder="colleague@company.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isInviting}
              className="h-10 sm:h-9"
            />
            <select
              value={role}
              onChange={e => setRole(e.target.value as 'admin' | 'member')}
              disabled={isInviting}
              className="h-10 shrink-0 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:h-9"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <Button 
              onClick={handleInvite} 
              disabled={isInviting || !email}
              className="h-10 shrink-0 gap-2 sm:h-9"
            >
              {isInviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Invite
            </Button>
          </div>
        </div>

        {/* Active Members */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active members</p>
          <div className="rounded-md border border-border/50 divide-y divide-border/50 overflow-hidden">
            {/* Always show current user as owner */}
            <div className="p-3 flex items-center justify-between gap-3 bg-muted/20">
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                  <Crown className="h-4 w-4" />
                </div>
                <div>
                  <p className="truncate text-sm font-medium">{currentUserEmail}</p>
                  <p className="text-xs text-muted-foreground">Workspace Owner</p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">Owner</Badge>
            </div>
            {members.filter(m => m.email !== currentUserEmail).map(member => (
              <div key={member.id} className="p-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center font-semibold text-xs shrink-0">
                    {member.email.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{member.name || member.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                  </div>
                </div>
                <Badge variant="outline" className="capitalize text-xs">{member.role}</Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Invites */}
        {pendingInvites.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pending invites</p>
            <div className="rounded-md border border-border/50 divide-y divide-border/50 overflow-hidden">
              {pendingInvites.map(invite => (
                <div key={invite.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-muted/50 border border-dashed border-border flex items-center justify-center text-muted-foreground shrink-0">
                      <Clock className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-muted-foreground">{invite.email}</p>
                      <p className="text-xs text-muted-foreground">Invite sent · expires in 7 days</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs capitalize text-amber-500 border-amber-500/30 bg-amber-500/10">
                    Pending
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

      </CardContent>
    </Card>
  )
}
