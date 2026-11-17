import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FileText, Plus, Filter } from 'lucide-react'

const invoices = [
  { id: 'i1', number: 'INV-2026-042', client: 'Redwood Studios', amount: 280000, status: 'overdue', daysOverdue: 14, dueDate: '2026-08-17', risk: 'HIGH' },
  { id: 'i2', number: 'INV-2026-039', client: 'Atlas Consulting', amount: 140000, status: 'overdue', daysOverdue: 8, dueDate: '2026-08-23', risk: 'MEDIUM' },
  { id: 'i3', number: 'INV-2026-045', client: 'Northstar Digital', amount: 850000, status: 'sent', daysOverdue: 0, dueDate: '2026-09-02', risk: null },
  { id: 'i4', number: 'INV-2026-046', client: 'Brightline Media', amount: 1000000, status: 'sent', daysOverdue: 0, dueDate: '2026-09-05', risk: null },
  { id: 'i5', number: 'INV-2026-041', client: 'Northstar Digital', amount: 850000, status: 'paid', daysOverdue: 0, dueDate: '2026-08-20', risk: null },
  { id: 'i6', number: 'INV-2026-038', client: 'Solstice Creative', amount: 320000, status: 'paid', daysOverdue: 0, dueDate: '2026-08-15', risk: null },
]

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    overdue: 'bg-red-500/10 text-red-500 border-red-500/20',
    sent: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    paid: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    draft: 'bg-muted text-muted-foreground',
  }
  return <Badge variant="outline" className={`text-[10px] capitalize ${map[status] ?? ''}`}>{status}</Badge>
}

export default function DemoInvoicesPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Invoices</h1>
          <p className="text-muted-foreground text-sm mt-1">All outstanding and historical invoices.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="pointer-events-none gap-1.5">
            <Filter className="h-3.5 w-3.5" /> Filter
          </Button>
          <Button size="sm" className="pointer-events-none gap-1.5">
            <Plus className="h-3.5 w-3.5" /> New Invoice
          </Button>
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        {[
          { label: 'Total Outstanding', value: fmt(2270000), color: 'text-foreground' },
          { label: 'Overdue', value: fmt(420000), color: 'text-red-500' },
          { label: 'Due This Week', value: fmt(1850000), color: 'text-blue-500' },
          { label: 'Paid This Month', value: fmt(1170000), color: 'text-emerald-600' },
        ].map(({ label, value, color }) => (
          <div key={label} className="p-3 rounded-lg border border-border/50 bg-card/50">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`font-bold text-base mt-0.5 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Invoice list */}
      <div className="space-y-2">
        {invoices.map(inv => (
          <div key={inv.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-border/50 bg-card/50 hover:bg-card/80 transition-colors">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm font-semibold">#{inv.number}</span>
                <Badge variant="outline" className="text-[10px]">{inv.client}</Badge>
                <StatusBadge status={inv.status} />
                {inv.risk && (
                  <Badge variant="outline" className={`text-[10px] ${inv.risk === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'}`}>
                    {inv.risk} RISK
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Due {inv.dueDate}{inv.daysOverdue > 0 ? ` · ${inv.daysOverdue} days overdue` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-semibold text-sm">{fmt(inv.amount)}</span>
              <Button size="sm" variant="ghost" className="h-8 text-xs pointer-events-none">View</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
