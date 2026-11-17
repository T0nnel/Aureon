import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Bot, Zap, AlertTriangle, TrendingUp, CheckCircle2 } from 'lucide-react'

export default function DemoDailyBriefPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Daily Brief</h1>
        <p className="text-muted-foreground text-sm mt-1">Nova&apos;s morning summary — <span className="font-medium text-foreground">Acme Agency (Demo)</span></p>
      </div>

      {/* Nova Summary Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-5 w-5 text-primary" />
            Nova&apos;s Daily Summary
          </CardTitle>
          <CardDescription className="text-xs">Generated today at 7:00 AM</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>
            Good morning! You have <span className="font-semibold text-foreground">$4,200 overdue</span> across 2 invoices.
            Redwood Studios is 14 days past due and failed to meet their promised payment date — I recommend sending a firm follow-up today.
          </p>
          <p>
            Brightline Media has been consistently paying 12 days late over the last 3 months. You may want to adjust payment terms going forward.
          </p>
          <p>
            2 invoices totaling <span className="font-semibold text-foreground">$18,500</span> are due this week. Northstar Digital has a 95% payment reliability score — expect on-time payment.
          </p>
        </CardContent>
      </Card>

      {/* Action Items */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Action Items</h2>
        <div className="space-y-3">
          {[
            { priority: 'HIGH', title: 'Send follow-up to Redwood Studios', desc: 'INV-2026-042 · $2,800 · 14 days overdue', icon: AlertTriangle, iconClass: 'text-red-500' },
            { priority: 'MEDIUM', title: 'Review Atlas Consulting invoice', desc: 'INV-2026-039 · $1,400 · 8 days overdue', icon: AlertTriangle, iconClass: 'text-amber-500' },
            { priority: 'LOW', title: 'Update payment terms for Brightline Media', desc: 'Chronic late payer — 12 days avg delay', icon: TrendingUp, iconClass: 'text-blue-500' },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-4 p-4 rounded-lg border border-border/50 bg-card/50">
              <item.icon className={`h-4 w-4 mt-0.5 shrink-0 ${item.iconClass}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold">{item.title}</span>
                  <Badge variant="outline" className={`text-[10px] ${item.priority === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' : item.priority === 'MEDIUM' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 'bg-blue-500/10 text-blue-500 border-blue-500/20'}`}>
                    {item.priority}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
              </div>
              <Button size="sm" variant="secondary" className="text-xs h-8 shrink-0 pointer-events-none">
                <Zap className="h-3 w-3 mr-1" /> Take Action
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Wins */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Recent Wins</h2>
        <div className="space-y-2">
          {[
            'Northstar Digital paid INV-2026-041 ($8,500) on time',
            'Nova follow-up resulted in payment promise from Atlas Consulting',
            'QuickBooks sync completed — 12 invoices updated automatically',
          ].map((win, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span className="text-sm text-foreground">{win}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
