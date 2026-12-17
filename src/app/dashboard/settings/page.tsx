import { redirect } from 'next/navigation';
import { db } from '@/db';
import { integrations, invites, organizationMembers, users } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { getAuthenticatedUserAndOrg } from '@/utils/auth';
import IntegrationsClient from './integrations/client';
import { isQuickBooksConnectEnabled } from '@/lib/launch-flags';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { User, Building2, Mail, Shield, Zap, Settings2, AlertTriangle } from 'lucide-react';
import { AdminPlanSwitcher } from './admin-plan-switcher';
import { isAdminEmail } from '@/lib/admin';
import { TeamMembers } from './team-members';
import { NovaSettings } from './nova-settings';
import { DeleteWorkspaceButton } from './delete-workspace-button';

export default async function SettingsPage() {
  const authData = await getAuthenticatedUserAndOrg();

  if (!authData?.user) redirect('/login');
  if (!authData.organizationId) redirect('/onboarding');

  const orgId = authData.organizationId;
  const user = authData.user;
  const org = authData.organization;

  const isEnterprise = org?.plan === 'enterprise'
  const [quickbooksIntegration, pendingInvites, members] = await Promise.all([
    db.query.integrations.findFirst({
      where: and(eq(integrations.organizationId, orgId), eq(integrations.provider, 'quickbooks'))
    }),
    isEnterprise
      ? db.select().from(invites).where(and(eq(invites.organizationId, orgId), eq(invites.status, 'pending')))
      : Promise.resolve([]),
    isEnterprise
      ? db
          .select({ id: users.id, email: users.email, name: users.name, role: organizationMembers.role })
          .from(organizationMembers)
          .innerJoin(users, eq(organizationMembers.userId, users.id))
          .where(eq(organizationMembers.organizationId, orgId))
      : Promise.resolve([]),
  ]);

  const joinedDate = new Date(user.created_at || Date.now()).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric'
  });

  return (
    <div className="flex flex-col space-y-8 max-w-3xl">

      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account, workspace, and integrations.</p>
      </div>

      {isAdminEmail(user.email) && <AdminPlanSwitcher currentPlan={org?.plan || 'free'} />}

      {/* Account Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80 uppercase tracking-wider">
          <User className="h-4 w-4" />
          <span>Account</span>
        </div>
        <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-0">
            {/* Avatar Row */}
            <div className="flex items-center gap-3 p-4 sm:gap-4 sm:p-6 border-b border-border/40">
              <div className="h-14 w-14 rounded-full bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center text-primary-foreground font-bold text-xl shrink-0 shadow-lg shadow-primary/20">
                {user.email?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-foreground text-base truncate">
                  {user.email?.split('@')[0] || 'User'}
                </p>
                <p className="text-sm text-muted-foreground truncate">{user.email}</p>
              </div>
              <Badge variant="outline" className="ml-auto shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                Active
              </Badge>
            </div>

            {/* Details */}
            <div className="divide-y divide-border/40">
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm sm:px-6">
                <div className="flex shrink-0 items-center gap-2.5 text-muted-foreground">
                  <Mail className="h-4 w-4" />
                  <span>Email</span>
                </div>
                <span className="min-w-0 break-all text-right font-medium text-foreground">{user.email}</span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm sm:px-6">
                <div className="flex shrink-0 items-center gap-2.5 text-muted-foreground">
                  <Shield className="h-4 w-4" />
                  <span>Member Since</span>
                </div>
                <span className="font-medium text-foreground">{joinedDate}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Workspace Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80 uppercase tracking-wider">
          <Building2 className="h-4 w-4" />
          <span>Workspace</span>
        </div>
        <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-0">
            <div className="divide-y divide-border/40">
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm sm:px-6">
                <div className="flex shrink-0 items-center gap-2.5 text-muted-foreground">
                  <Building2 className="h-4 w-4" />
                  <span>Organization Name</span>
                </div>
                <span className="min-w-0 break-words text-right font-medium text-foreground">{org?.name || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm sm:px-6">
                <div className="flex shrink-0 items-center gap-2.5 text-muted-foreground">
                  <Settings2 className="h-4 w-4" />
                  <span>Workspace ID</span>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{orgId.slice(0, 8)}…</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {org?.plan === 'enterprise' && (
        <>
          {/* Team Members Section */}
          <section className="space-y-4">
            <TeamMembers 
              isEnterprise={true} 
              members={members.map(m => ({ id: m.id, email: m.email || '', name: m.name, role: m.role }))} 
              pendingInvites={pendingInvites.map(i => ({ ...i, createdAt: new Date(i.createdAt) }))}
              currentUserEmail={user.email || ''}
            />
          </section>

          {/* Advanced AI Section */}
          <section className="space-y-4">
            <NovaSettings 
              isEnterprise={true} 
              initialRules={org.novaCustomRules}
              initialWhiteLabel={org.whiteLabelEmails ?? false}
            />
          </section>
        </>
      )}

      {/* Integrations Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80 uppercase tracking-wider">
          <Zap className="h-4 w-4" />
          <span>Integrations</span>
        </div>
        <p className="text-sm text-muted-foreground -mt-2">
          Connect external tools to automatically sync your financial data.
        </p>
        <IntegrationsClient 
          orgId={orgId} 
          quickbooks={quickbooksIntegration || null} 
          isPro={org?.plan === 'pro' || org?.plan === 'enterprise'}
          isEnterprise={org?.plan === 'enterprise'} 
          quickbooksLive={isQuickBooksConnectEnabled()}
        />
      </section>

      {/* Danger Zone Section */}
      {authData.role === 'owner' && (
        <section className="space-y-4 pt-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-500 uppercase tracking-wider">
            <AlertTriangle className="h-4 w-4" />
            <span>Danger Zone</span>
          </div>
          <Card className="border-red-500/20 bg-red-500/5 backdrop-blur-sm">
            <CardContent className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-between items-start sm:items-center">
                <div>
                  <h3 className="font-semibold text-foreground">Delete Workspace</h3>
                  <p className="text-sm text-muted-foreground mt-1 max-w-lg">
                    Permanently delete this organization and all its data. This action is not reversible, so please be certain.
                  </p>
                </div>
                <DeleteWorkspaceButton />
              </div>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
