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
  Calendar,
  Zap,
  Target,
  CheckCircle2
} from 'lucide-react'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export default function DemoDashboardPage() {
  const userName = 'Demo User'
  const greeting = 'Welcome'

  const cashSummary = {
    outstanding: 1240000,
    overdue: 420000,
    expected: 1850000,
    collectedThisMonth: 985000,
  }

  const needsAttention = [
    {
      id: 'inv_1',
      invoiceNumber: 'INV-2026-042',
      amount: 280000,
      risk: 'HIGH',
      client: { name: 'Redwood Studios' },
      daysOverdue: 14,
    },
    {
      id: 'inv_2',
      invoiceNumber: 'INV-2026-039',
      amount: 140000,
      risk: 'MEDIUM',
      client: { name: 'Atlas Consulting' },
      daysOverdue: 8,
    }
  ]

  const activeRecommendations = [
    {
      id: 'rec_1',
      priority: 'HIGH',
      title: 'Redwood Studios missed promised payment date',
      explanation: 'The client explicitly promised to pay INV-2026-042 by yesterday but failed to do so. Mention this broken promise.',
      suggestedAction: 'Review Follow-up',
      relatedEntityType: 'invoice',
    },
    {
      id: 'rec_2',
      priority: 'MEDIUM',
      title: 'Brightline Media paying consistently late',
      explanation: 'Brightline Media has paid invoices an average of 12 days late over the last three months.',
      suggestedAction: 'View Client Insights',
      relatedEntityType: 'client',
    }
  ]

  const upcoming = [
    {
      id: 'inv_3',
      invoiceNumber: 'INV-2026-045',
      amount: 850000,
      clientId: 'c1',
      dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      client: { name: 'Northstar Digital' },
      reliability: 95
    },
    {
      id: 'inv_4',
      invoiceNumber: 'INV-2026-046',
      amount: 1000000,
      clientId: 'c2',
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      client: { name: 'Brightline Media' },
      reliability: 40
    }
  ]

  const recentActivities = [
    {
      id: 'a1',
      description: 'Nova generated follow-up draft for Redwood Studios',
      createdAt: new Date(Date.now() - 1000 * 60 * 5)
    },
    {
      id: 'a2',
      description: 'Payment promise logged for Atlas Consulting (Aug 15)',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2)
    },
    {
      id: 'a3',
      description: 'QuickBooks sync completed (12 invoices updated)',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24)
    }
  ]

  return (
    <div className="flex flex-col space-y-8">
      {/* ─── 1. Daily Briefing ─── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {greeting}, {userName} 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here&apos;s what needs your attention today — <span className="font-medium text-foreground">Acme Agency (Demo)</span>
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex flex-col items-end mr-2 text-muted-foreground text-[10px]">
            <span className="flex items-center gap-1 text-green-600 font-medium">
              <CheckCircle2 className="h-3 w-3" /> QuickBooks Connected
            </span>
            <span>Last synced {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <Link href="#">
            <Button size="sm" className="gap-2 shadow-sm shadow-primary/20 pointer-events-none">
              <ShieldCheck className="h-4 w-4" />
              Approval Queue (2)
            </Button>
          </Link>
        </div>
      </div>

      {/* ─── 2. Cash Position ─── */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3 px-0.5">Cash Position</h2>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outstanding</CardTitle>
              <DollarSign className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{fmt(cashSummary.outstanding)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                8 unpaid invoices
              </p>
            </CardContent>
          </Card>

          <Card className="border-red-500/20 bg-red-500/5 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-red-500">Overdue</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400">{fmt(cashSummary.overdue)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {needsAttention.length} invoices past due
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expected In</CardTitle>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">{fmt(cashSummary.expected)}</div>
              <p className="text-xs text-muted-foreground mt-0.5">From upcoming invoices</p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Collected</CardTitle>
              <Target className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{fmt(cashSummary.collectedThisMonth)}</div>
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
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {needsAttention.map(({ id, invoiceNumber, amount, risk, client, daysOverdue }) => (
                <div key={id} className="p-3.5 rounded-lg border border-border/50 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">#{invoiceNumber}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {client.name}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          risk === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                          'bg-amber-500/10 text-amber-600 border-amber-500/20'
                        }`}
                      >
                        {risk} RISK
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{fmt(amount)}</span>
                      {' '}• {daysOverdue} days overdue
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="secondary" className="text-xs h-8 cursor-default pointer-events-none">Review</Button>
                    <Button size="sm" className="text-xs h-8 gap-1 cursor-default pointer-events-none">
                      <Zap className="h-3 w-3" /> Follow-up
                    </Button>
                  </div>
                </div>
              ))}
            </div>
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
            <div className="space-y-3">
              {activeRecommendations.map((rec) => (
                <div key={rec.id} className="space-y-1.5 pb-3 border-b border-border/30 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        rec.priority === 'HIGH'
                          ? 'bg-red-500/10 text-red-500 border-red-500/20'
                          : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                      }`}
                    >
                      {rec.priority}
                    </Badge>
                    <span className="text-xs font-semibold text-foreground truncate">{rec.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{rec.explanation}</p>
                  {rec.suggestedAction && (
                    <Button variant="ghost" size="sm" className="text-xs h-7 gap-1 text-primary px-0 hover:bg-transparent hover:underline pointer-events-none">
                      {rec.suggestedAction} <ArrowRight className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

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
            <div className="space-y-2">
              {upcoming.map((inv) => {
                const daysUntilDue = Math.ceil((inv.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                return (
                  <div key={inv.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                    <div>
                      <span className="text-sm font-medium">#{inv.invoiceNumber}</span>
                      <span className="text-xs text-muted-foreground ml-2">— {inv.client.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold">{fmt(inv.amount)}</span>
                      <Badge variant="outline" className={`text-[10px] ${
                        daysUntilDue <= 3 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 'bg-muted text-muted-foreground'
                      }`}>
                        Due in {daysUntilDue}d
                      </Badge>
                      {inv.reliability < 70 && (
                        <Badge variant="outline" className="text-[10px] bg-red-500/10 text-red-500 border-red-500/20">
                          Late Payer
                        </Badge>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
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
            <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/60">
              {recentActivities.map((act) => (
                <div key={act.id} className="relative">
                  <span className="absolute -left-[1.15rem] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <p className="text-xs font-medium text-foreground leading-snug">{act.description}</p>
                  <span className="text-[10px] text-muted-foreground block mt-0.5">
                    {act.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

    </div>
  )
}
