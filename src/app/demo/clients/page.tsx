import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Users, TrendingUp, TrendingDown, Minus } from 'lucide-react'

const clients = [
  { id: 'c1', name: 'Northstar Digital', email: 'accounts@northstar.io', industry: 'Digital Agency', outstandingAmount: 8500, invoiceCount: 3, reliabilityScore: 95, trend: 'up' },
  { id: 'c2', name: 'Brightline Media', email: 'billing@brightline.co', industry: 'Media & PR', outstandingAmount: 10000, invoiceCount: 2, reliabilityScore: 40, trend: 'down' },
  { id: 'c3', name: 'Redwood Studios', email: 'finance@redwoodstudios.com', industry: 'Creative Agency', outstandingAmount: 2800, invoiceCount: 1, reliabilityScore: 58, trend: 'down' },
  { id: 'c4', name: 'Atlas Consulting', email: 'ap@atlasconsulting.com', industry: 'Consulting', outstandingAmount: 1400, invoiceCount: 1, reliabilityScore: 72, trend: 'neutral' },
  { id: 'c5', name: 'Solstice Creative', email: 'hello@solsticecreative.co', industry: 'Design Studio', outstandingAmount: 0, invoiceCount: 5, reliabilityScore: 99, trend: 'up' },
]

function fmt(amount: number) {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function ReliabilityBadge({ score }: { score: number }) {
  const color = score >= 80 ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : score >= 60 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20'
  return <Badge variant="outline" className={`text-[10px] ${color}`}>{score}/100</Badge>
}

export default function DemoClientsPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground text-sm mt-1">Payment reliability and outstanding balances per client.</p>
        </div>
        <Button className="pointer-events-none opacity-80" size="sm">
          <Users className="h-4 w-4 mr-2" /> Add Client
        </Button>
      </div>

      <div className="grid gap-4">
        {clients.map(client => (
          <Card key={client.id} className="border-border/60 bg-card/50 backdrop-blur-sm">
            <CardContent className="pt-5 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{client.name}</span>
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">{client.industry}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{client.email}</p>
                </div>

                <div className="flex items-center gap-6 text-sm">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Outstanding</p>
                    <p className={`font-semibold ${client.outstandingAmount > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {client.outstandingAmount > 0 ? fmt(client.outstandingAmount) : '—'}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Invoices</p>
                    <p className="font-semibold">{client.invoiceCount}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Reliability</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <ReliabilityBadge score={client.reliabilityScore} />
                      {client.trend === 'up' && <TrendingUp className="h-3 w-3 text-emerald-500" />}
                      {client.trend === 'down' && <TrendingDown className="h-3 w-3 text-red-500" />}
                      {client.trend === 'neutral' && <Minus className="h-3 w-3 text-muted-foreground" />}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="text-xs h-8 pointer-events-none">View</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
