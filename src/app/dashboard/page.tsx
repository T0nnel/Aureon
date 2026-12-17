import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { db } from '@/db'
import { invoices, clients, approvalRequests, activities, recommendations, integrations } from '@/db/schema'
import { eq, desc, and, inArray } from 'drizzle-orm'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import {
  Bot,
  AlertTriangle,
  DollarSign,
  ArrowRight,
  ShieldCheck,
  Activity as ActivityIcon,
  TrendingUp,
  Users,
  FileText,
  UploadCloud,
  Calendar,
  Zap,
  Target,
  CheckCircle2
} from 'lucide-react'
import {
  calculateCashSummary,
  calculateClientReliability,
  calculateInvoiceRisk,
  getUpcomingInvoices,
  Invoice,
} from '@/lib/financial-intelligence'
import { isApprovalPendingAction } from '@/lib/follow-up'
import { isProPlan } from '@/lib/plans'

// ─── Helpers ──────────────────────────────────────────────────

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function getCurrentTimeMs() {
  return new Date().getTime()
}

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

// ─── Page ─────────────────────────────────────────────────────

export default async function DashboardPage() {
  const authData = await getAuthenticatedUserAndOrg()
  const orgId = authData?.organizationId
  const userName = authData?.user.user_metadata?.full_name || authData?.user.email?.split('@')[0] || 'Founder'
  const greeting = getGreeting()
  const currentTimeMs = getCurrentTimeMs()

  let orgInvoices: (typeof invoices.$inferSelect)[] = []
  let orgClients: (typeof clients.$inferSelect)[] = []
  let pendingApprovals: { id: string; status: string | null; snoozedUntil: Date | null }[] = []
  let recentActivities: (typeof activities.$inferSelect)[] = []
  let activeRecommendations: (typeof recommendations.$inferSelect)[] = []
  let isQbConnected = false
  let qbLastSynced: Date | null = null

  if (orgId) {
    const [
      fetchedInvoices,
      fetchedClients,
      fetchedApprovals,
      fetchedActivities,
      fetchedRecommendations,
      qbIntegration,
    ] = await Promise.all([
      db.select().from(invoices).where(eq(invoices.organizationId, orgId)),
      db.select().from(clients).where(eq(clients.organizationId, orgId)),
      // Only the columns needed to count pending items; payloads hold full email bodies.
      db.select({ id: approvalRequests.id, status: approvalRequests.status, snoozedUntil: approvalRequests.snoozedUntil })
        .from(approvalRequests)
        .where(and(eq(approvalRequests.organizationId, orgId), inArray(approvalRequests.status, ['pending', 'snoozed']))),
      db.select().from(activities).where(eq(activities.organizationId, orgId)).orderBy(desc(activities.createdAt)).limit(6),
      db.select().from(recommendations).where(and(eq(recommendations.organizationId, orgId), eq(recommendations.status, 'active'))).orderBy(desc(recommendations.createdAt)).limit(5),
      db.query.integrations.findFirst({
        where: and(eq(integrations.organizationId, orgId), eq(integrations.provider, 'quickbooks')),
      }),
    ])

    orgInvoices = fetchedInvoices
    orgClients = fetchedClients
    pendingApprovals = fetchedApprovals.filter(r => isApprovalPendingAction(r))
    recentActivities = fetchedActivities
    activeRecommendations = fetchedRecommendations

    if (qbIntegration && qbIntegration.status === 'connected') {
      isQbConnected = true
      qbLastSynced = qbIntegration.lastSyncedAt
    }
  }

  // ─── Financial Intelligence (deterministic) ─────────────────
  const typedInvoices: Invoice[] = orgInvoices.map(i => ({
    id: i.id,
    clientId: i.clientId,
    amount: i.amount,
    issueDate: new Date(i.issueDate),
    dueDate: new Date(i.dueDate),
    status: i.status,
    invoiceNumber: i.invoiceNumber,
    paidAt: i.paidAt ? new Date(i.paidAt) : null,
  }))

  const cashSummary = calculateCashSummary(typedInvoices)
  const upcoming = getUpcomingInvoices(typedInvoices, 7)

  // Client reliability map
  const clientReliabilityMap = new Map<string, number>()
  const clientsById = new Map(orgClients.map((c) => [c.id, c]))
  const clientInvoicesMap = new Map<string, Invoice[]>()
  for (const c of orgClients) clientInvoicesMap.set(c.id, [])
  for (const inv of typedInvoices) {
    if (clientInvoicesMap.has(inv.clientId)) clientInvoicesMap.get(inv.clientId)!.push(inv)
  }
  for (const c of orgClients) {
    clientReliabilityMap.set(c.id, calculateClientReliability(clientInvoicesMap.get(c.id) || []))
  }

  // Needs Attention: overdue invoices, sorted by risk + amount
  const needsAttention = typedInvoices
    .filter(i => i.status === 'overdue')
    .map(i => ({
      invoice: i,
      risk: calculateInvoiceRisk(i, clientReliabilityMap.get(i.clientId) ?? 100),
      client: clientsById.get(i.clientId),
      daysOverdue: Math.floor((currentTimeMs - i.dueDate.getTime()) / (1000 * 60 * 60 * 24)),
    }))
    .sort((a, b) => {
      const w = { HIGH: 3, MEDIUM: 2, LOW: 1 }
      return (w[b.risk as keyof typeof w] - w[a.risk as keyof typeof w]) || b.invoice.amount - a.invoice.amount
    })
    .slice(0, 4)

  // ─── Empty State ────────────────────────────────────────────
  if (orgInvoices.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center">
        <div className="max-w-md space-y-4 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-card text-primary">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Start with your first client.</h2>
          <p className="text-sm leading-6 text-muted-foreground">Add a client first, then record an invoice or connect QuickBooks. Your balances will appear here as soon as you bring in data.</p>
          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <Link href="/dashboard/clients"><Button className="w-full gap-2 sm:w-auto"><Users className="h-4 w-4" /> Add a client</Button></Link>
            <Link href="/dashboard/settings"><Button variant="outline" className="w-full gap-2 sm:w-auto"><UploadCloud className="h-4 w-4" /> Connect QuickBooks</Button></Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col space-y-8">

      {/* ─── 1. Daily Briefing ─── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {greeting}, {userName}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here&apos;s what needs your attention today — <span className="font-medium text-foreground">{authData?.organization?.name || 'your business'}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 sm:shrink-0">
          {isQbConnected && (
            <div className="hidden sm:flex flex-col items-end mr-2 text-muted-foreground text-[10px]">
              <span className="flex items-center gap-1 text-green-600 font-medium">
                <CheckCircle2 className="h-3 w-3" /> QuickBooks Connected
              </span>
              <span>Last synced {qbLastSynced ? qbLastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}</span>
            </div>
          )}
          <Link href="/dashboard/approvals" className="w-full sm:w-auto">
            <Button size="sm" className="w-full gap-2 sm:w-auto">
              <ShieldCheck className="h-4 w-4" />
              Approval Queue ({pendingApprovals.length})
            </Button>
          </Link>
        </div>
      </div>

      {/* ─── 2. Cash Position ─── */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3 px-0.5">Cash Position</h2>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outstanding</CardTitle>
              <DollarSign className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="break-words text-lg sm:text-2xl font-bold">{fmt(cashSummary.outstanding)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {orgInvoices.filter(i => i.status !== 'paid').length} unpaid invoices
              </p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-red-500">Overdue</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="break-words text-lg sm:text-2xl font-bold text-red-600 dark:text-red-400">{fmt(cashSummary.overdue)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {needsAttention.length} invoice{needsAttention.length !== 1 ? 's' : ''} past due
              </p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expected In</CardTitle>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="break-words text-lg sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">{fmt(cashSummary.expected)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">From upcoming invoices</p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">Collected</CardTitle>
              <Target className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="break-words text-lg sm:text-2xl font-bold">{fmt(cashSummary.collectedThisMonth)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">This month (approx.)</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ─── 3. Needs Attention + 4. Nova Recommendations ─── */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">

        {/* Needs Attention */}
        <Card className="lg:col-span-2 border-border/60 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/40">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                Needs Attention
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">Overdue invoices prioritized by risk and amount.</CardDescription>
            </div>
            <Link href="/dashboard/invoices">
              <Button variant="ghost" size="sm" className="text-xs">View All</Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {needsAttention.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground text-sm">
                <ShieldCheck className="h-8 w-8 mx-auto mb-2 text-emerald-500/60" />
                <p className="font-medium text-emerald-600 dark:text-emerald-400">All clear!</p>
                <p className="text-xs mt-1">No overdue invoices right now.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {needsAttention.map(({ invoice, risk, client, daysOverdue }) => (
                  <div key={invoice.id} className="p-3.5 rounded-lg border border-border/50 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">#{invoice.invoiceNumber}</span>
                        <Badge variant="outline" className="max-w-[12rem] text-[10px]"><span className="truncate">
                          {client?.name || 'Unknown Client'}
                        </span></Badge>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            risk === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                            risk === 'MEDIUM' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                            'bg-muted text-muted-foreground'
                          }`}
                        >
                          {risk} RISK
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">{fmt(invoice.amount)}</span>
                        {' '}• {daysOverdue} day{daysOverdue !== 1 ? 's' : ''} overdue
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center [&_a]:block">
                      <Link href={`/dashboard/invoices`}>
                        <Button size="sm" variant="secondary" className="w-full text-xs sm:w-auto">Review</Button>
                      </Link>
                      <Link href={pendingApprovals.length > 0 ? '/dashboard/approvals' : '/dashboard/invoices'}>
                        <Button size="sm" className="w-full gap-1 text-xs sm:w-auto">
                          <Zap className="h-3 w-3" /> {pendingApprovals.length > 0 ? 'Review draft' : 'Draft reminder'}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Nova Recommendations */}
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              Nova&apos;s Recommendations
            </CardTitle>
            <CardDescription className="text-xs">AI insights based on your data.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {authData?.organization?.plan && !isProPlan(authData.organization.plan) ? (
              <div className="text-center py-8 text-muted-foreground text-sm space-y-3">
                <div className="mx-auto w-10 h-10 bg-primary/10 flex items-center justify-center rounded-full mb-2">
                  <Bot className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground text-base">Unlock Nova&apos;s Insights</h3>
                <p className="text-xs max-w-[240px] mx-auto">Upgrade to Pro to get AI-powered recommendations on your cash flow.</p>
                <Link href="/pricing" className="block mt-4">
                  <Button size="sm" className="w-full">Upgrade to Pro</Button>
                </Link>
              </div>
            ) : activeRecommendations.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm space-y-2">
                <Bot className="h-7 w-7 mx-auto text-primary/40" />
                <p>Nova is monitoring your invoices.</p>
                <p className="text-xs">Run a scan to generate recommendations.</p>
                <Link href="/dashboard/approvals">
                  <Button variant="outline" size="sm" className="mt-2 text-xs">Run Nova Scan</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {activeRecommendations.map((rec) => (
                  <div key={rec.id} className="space-y-1.5 pb-3 border-b border-border/30 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          rec.priority === 'HIGH' || rec.priority === 'CRITICAL'
                            ? 'bg-red-500/10 text-red-500 border-red-500/20'
                            : rec.priority === 'MEDIUM'
                            ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {rec.priority}
                      </Badge>
                      <span className="text-xs font-semibold text-foreground truncate">{rec.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{rec.explanation}</p>
                    {rec.suggestedAction && (
                      <Link href={rec.relatedEntityType === 'invoice' ? '/dashboard/invoices' : '/dashboard/clients'}>
                        <Button variant="ghost" size="sm" className="text-xs h-7 gap-1 text-primary px-0 hover:bg-transparent hover:underline">
                          {rec.suggestedAction} <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── 4.5. Automation Upgrade Prompt (Starter/Trial only) ─── */}
      {authData?.organization?.plan && !isProPlan(authData.organization.plan) && (
        <Card className="border-primary/20 bg-primary/[0.025] shadow-none">
          <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6">
            <div className="space-y-1 text-center sm:text-left">
              <h3 className="text-lg font-bold flex items-center justify-center sm:justify-start gap-2 text-foreground">
                <Zap className="h-5 w-5 text-primary" />
                Automate your monitoring
              </h3>
              <p className="text-sm text-muted-foreground">
                Aureon can automatically sync your invoices and monitor payment risks with QuickBooks.
              </p>
            </div>
            <Link href="/pricing" className="w-full sm:w-auto sm:shrink-0">
              <Button className="w-full sm:w-auto">
                Unlock Pro Automation
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* ─── 5. Upcoming Invoices + 6. Recent Activity ─── */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">

        {/* Upcoming */}
        <Card className="lg:col-span-2 border-border/60 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/40">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-500" />
                Upcoming This Week
              </CardTitle>
              <CardDescription className="text-xs">Invoices due in the next 7 days.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {upcoming.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No invoices due in the next 7 days.</p>
            ) : (
              <div className="space-y-2">
                {upcoming.slice(0, 4).map((inv) => {
                  const c = clientsById.get(inv.clientId)
                  const reliability = clientReliabilityMap.get(inv.clientId) ?? 100
                  const daysUntilDue = Math.ceil((inv.dueDate.getTime() - currentTimeMs) / (1000 * 60 * 60 * 24))
                  return (
                    <div key={inv.id} className="flex flex-col gap-1.5 py-2.5 border-b border-border/30 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <span className="text-sm font-medium">#{inv.invoiceNumber}</span>
                        <span className="text-xs text-muted-foreground ml-2 break-words">— {c?.name || 'Client'}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <span className="text-sm font-semibold">{fmt(inv.amount)}</span>
                        <Badge variant="outline" className={`text-[10px] ${
                          daysUntilDue <= 1 ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                          daysUntilDue <= 3 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                          'bg-muted text-muted-foreground'
                        }`}>
                          Due in {daysUntilDue}d
                        </Badge>
                        {reliability < 70 && (
                          <Badge variant="outline" className="text-[10px] bg-red-500/10 text-red-500 border-red-500/20">
                            Late Payer
                          </Badge>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ActivityIcon className="h-4 w-4 text-primary" />
              Recent Activity
            </CardTitle>
            <CardDescription className="text-xs">Nova&apos;s live operations timeline.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {recentActivities.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No activity logged yet.</p>
            ) : (
              <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/60">
                {recentActivities.map((act) => (
                  <div key={act.id} className="relative">
                    <span className="absolute -left-[1.15rem] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                    <p className="text-xs font-medium text-foreground leading-snug">{act.description}</p>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">
                      {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

    </div>
  )
}
