import Link from 'next/link'
import { Repeat, PlayCircle, PauseCircle, Plus, Clock, Settings } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

const recurringItems = [
  {
    id: 'r1',
    title: 'Northstar Digital — Monthly Retainer',
    clientName: 'Northstar Digital',
    scheduleType: 'monthly',
    total: 850000, // cents
    nextInvoiceDate: '2026-09-15',
    status: 'active',
    autoSend: false,
  },
  {
    id: 'r2',
    title: 'Brightline Media — Quarterly Report',
    clientName: 'Brightline Media',
    scheduleType: 'quarterly',
    total: 500000,
    nextInvoiceDate: '2026-10-01',
    status: 'active',
    autoSend: true,
  },
  {
    id: 'r3',
    title: 'Redwood Studios — Weekly Dev Support',
    clientName: 'Redwood Studios',
    scheduleType: 'weekly',
    total: 120000,
    nextInvoiceDate: '2026-09-08',
    status: 'paused',
    autoSend: false,
  },
]

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
}

export default function DemoRecurringInvoicesPage() {
  const active = recurringItems.filter(r => r.status === 'active')
  const others = recurringItems.filter(r => r.status !== 'active')

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Repeat className="h-7 w-7 text-primary/80" />
            Recurring Invoices
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-xl">
            Set it once. Aureon handles the rest. Automatically generate invoices, sync to QuickBooks, and send on schedule.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary text-sm font-medium rounded-lg border border-primary/20 pointer-events-none opacity-80">
          <Plus className="h-4 w-4" />
          Create Recurring Invoice
        </div>
      </div>

      <div className="space-y-8">
        {active.length > 0 && (
          <div>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Active Automations</h2>
            <div className="grid gap-4">
              {active.map(r => (
                <div key={r.id} className="group block p-5 rounded-xl border border-border bg-card shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-start gap-4">
                      <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
                        <Repeat className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold">{r.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {r.clientName} · {fmt(r.total)} · {r.scheduleType}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Next Invoice</p>
                        <p className="text-sm font-medium">{new Date(r.nextInvoiceDate).toLocaleDateString()}</p>
                      </div>

                      <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border">
                        {r.autoSend ? (
                          <><PlayCircle className="h-3.5 w-3.5 text-emerald-500" /> Auto-Send On</>
                        ) : (
                          <><PauseCircle className="h-3.5 w-3.5 text-amber-500" /> Review First</>
                        )}
                      </div>

                      <div className="text-muted-foreground">
                        <Settings className="h-5 w-5" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {others.length > 0 && (
          <div>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Paused &amp; Completed</h2>
            <div className="grid gap-4">
              {others.map(r => (
                <div key={r.id} className="group block p-5 rounded-xl border border-border bg-card/60 shadow-sm opacity-70">
                  <div className="flex items-center justify-between">
                    <div className="flex items-start gap-4">
                      <div className="p-2.5 rounded-lg bg-muted text-muted-foreground">
                        <Repeat className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold">{r.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {r.clientName} · {fmt(r.total)} · {r.scheduleType}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Next Invoice</p>
                        <p className="text-sm font-medium text-muted-foreground">Paused</p>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground">PAUSED</Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* History strip */}
      <div className="mt-10">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
          <Clock className="h-4 w-4" /> Recently Generated
        </h2>
        <div className="space-y-3">
          {[
            { inv: 'INV-2026-089', client: 'Northstar Digital', amount: '$8,500.00', date: 'Aug 15, 2026', status: 'paid' },
            { inv: 'INV-2026-072', client: 'Brightline Media', amount: '$5,000.00', date: 'Jul 1, 2026', status: 'sent' },
            { inv: 'INV-2026-061', client: 'Northstar Digital', amount: '$8,500.00', date: 'Jul 15, 2026', status: 'paid' },
          ].map((h, i) => (
            <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-border/50 bg-card/40 text-sm">
              <div>
                <span className="font-medium">{h.inv}</span>
                <span className="text-muted-foreground ml-2">· {h.client} · {h.date}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold">{h.amount}</span>
                <Badge
                  variant="outline"
                  className={`text-[10px] uppercase font-bold tracking-wider ${
                    h.status === 'paid'
                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                      : 'bg-primary/10 text-primary border-primary/20'
                  }`}
                >
                  {h.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
