import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { db } from '@/db'
import { invoices, clients, paymentPromises } from '@/db/schema'
import { eq, and, desc } from 'drizzle-orm'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Bot, Zap, AlertTriangle, TrendingUp, CheckCircle2 } from 'lucide-react'
import { isProPlan } from '@/lib/plans'
import Link from 'next/link'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export default async function DailyBriefPage() {
  const authData = await getAuthenticatedUserAndOrg()
  const orgId = authData?.organizationId

  if (!orgId) return null

  const isPro = isProPlan(authData.organization?.plan)
  if (!isPro) {
    return (
      <div className="flex flex-col min-h-[60dvh] items-center justify-center px-2">
        <div className="max-w-md text-center space-y-4">
          <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-primary mb-4">
            <Bot className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold">Nova Daily Brief is a Pro Feature</h2>
          <p className="text-muted-foreground">
            Upgrade to Pro to get a daily AI-generated executive summary of your cash flow, broken promises, and strategic recommendations.
          </p>
          <div className="pt-4">
            <Link href="/pricing">
              <Button size="lg">Upgrade to Pro</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const [orgInvoices, orgClients, orgPromises] = await Promise.all([
    db.select().from(invoices).where(eq(invoices.organizationId, orgId)).orderBy(desc(invoices.dueDate)),
    db.select().from(clients).where(eq(clients.organizationId, orgId)),
    db.select().from(paymentPromises).where(and(
      eq(paymentPromises.organizationId, orgId),
      eq(paymentPromises.status, 'waiting')
    )),
  ])

  const now = new Date()
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)

  const collected24h = orgInvoices
    .filter(i => i.status === 'paid' && i.paidAt && new Date(i.paidAt) >= yesterday)
    .reduce((sum, i) => sum + i.amount, 0)

  const newlyOverdue = orgInvoices.filter(i => {
    const due = new Date(i.dueDate)
    return i.status !== 'paid' && due >= yesterday && due < now
  })

  const brokenPromises = orgPromises.filter(p => {
    const inv = orgInvoices.find(i => i.id === p.invoiceId)
    return inv && inv.status !== 'paid' && new Date(p.expectedPaymentDate) < now
  }).map(p => {
    const inv = orgInvoices.find(i => i.id === p.invoiceId)!
    const cli = orgClients.find(c => c.id === p.clientId)
    return { promise: p, invoice: inv, client: cli }
  })

  const overdueInvoices = orgInvoices
    .filter(i => i.status !== 'paid' && new Date(i.dueDate) < now)
    .slice(0, 5)

  const totalOverdue = overdueInvoices.reduce((sum, i) => sum + Number(i.amount), 0)

  // Build action items dynamically
  const actionItems: { priority: 'HIGH' | 'MEDIUM' | 'LOW', title: string, desc: string, href: string }[] = []

  brokenPromises.forEach(({ promise, invoice, client }) => {
    actionItems.push({
      priority: 'HIGH',
      title: `Send follow-up to ${client?.name || 'Client'}`,
      desc: `${invoice.invoiceNumber} · ${fmt(invoice.amount)} · payment date missed`,
      href: `/dashboard/invoices/${invoice.id}`,
    })
  })

  newlyOverdue.forEach(inv => {
    const cli = orgClients.find(c => c.id === inv.clientId)
    const daysOverdue = Math.floor((now.getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24))
    actionItems.push({
      priority: daysOverdue > 7 ? 'HIGH' : 'MEDIUM',
      title: `Review invoice for ${cli?.name || 'Client'}`,
      desc: `${inv.invoiceNumber} · ${fmt(Number(inv.amount))} · ${daysOverdue + 1} day(s) overdue`,
      href: `/dashboard/invoices/${inv.id}`,
    })
  })

  // Generate an AI-style narrative summary
  const summaryLines: string[] = []
  if (collected24h > 0) {
    summaryLines.push(`You collected ${fmt(collected24h)} in the last 24 hours.`)
  }
  if (totalOverdue > 0) {
    summaryLines.push(`You have ${fmt(totalOverdue)} overdue across ${overdueInvoices.length} invoice(s).`)
  }
  if (brokenPromises.length > 0) {
    const names = brokenPromises.map(b => b.client?.name || 'a client').join(', ')
    summaryLines.push(`${names} missed their promised payment date — I recommend sending a firm follow-up today.`)
  }
  if (summaryLines.length === 0) {
    summaryLines.push('Cash flow looks clean. No overdue invoices or broken promises detected today.')
  }

  return (
    <div className="flex flex-col space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Daily Brief</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Nova&apos;s morning summary — <span className="font-medium text-foreground">{authData.organization?.name}</span>
        </p>
      </div>

      {/* Nova Summary Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-5 w-5 text-primary" />
            Nova&apos;s Daily Summary
          </CardTitle>
          <CardDescription className="text-xs">
            Generated today at {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          {summaryLines.map((line, i) => <p key={i}>{line}</p>)}
        </CardContent>
      </Card>

      {/* Action Items */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Action Items</h2>
        <div className="space-y-3">
          {actionItems.length === 0 ? (
            <div className="flex items-center gap-4 p-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <p className="text-sm text-emerald-600 font-medium">No action items today. Cash flow is healthy!</p>
            </div>
          ) : (
            actionItems.map((item, i) => (
              <div key={i} className="flex flex-wrap items-start gap-x-3 gap-y-3 p-4 rounded-lg border border-border/50 bg-card/50 sm:flex-nowrap sm:gap-4">
                <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${
                  item.priority === 'HIGH' ? 'text-red-500' :
                  item.priority === 'MEDIUM' ? 'text-amber-500' : 'text-blue-500'
                }`} />
                <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold">{item.title}</span>
                    <Badge variant="outline" className={`text-[10px] ${
                      item.priority === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                      item.priority === 'MEDIUM' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                      'bg-blue-500/10 text-blue-500 border-blue-500/20'
                    }`}>
                      {item.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                </div>
                <Link href={item.href} className="w-full sm:w-auto sm:shrink-0">
                  <Button size="sm" variant="secondary" className="w-full text-xs sm:w-auto">
                    <Zap className="h-3 w-3 mr-1" /> Take Action
                  </Button>
                </Link>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Broken Promises Detail (if any) */}
      {brokenPromises.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-red-500" /> Broken Payment Promises
          </h2>
          <div className="space-y-3">
            {brokenPromises.map(({ promise, invoice, client }) => (
              <div key={promise.id} className="flex justify-between items-center gap-3 p-4 rounded-lg border border-red-500/20 bg-red-500/5 text-sm">
                <div>
                  <p className="font-semibold text-foreground">{client?.name || 'Unknown Client'}</p>
                  <p className="text-xs text-muted-foreground">
                    {invoice.invoiceNumber} · Expected {new Date(promise.expectedPaymentDate).toLocaleDateString()}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-red-600">{fmt(invoice.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
