import { getOrganizationId } from '@/utils/auth'
import { db } from '@/db'
import { clients, invoices } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AddClientDialog } from './add-client-dialog'
import { Users, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { calculateClientReliability, Invoice } from '@/lib/financial-intelligence'
import Link from 'next/link'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function ReliabilityBadge({ score }: { score: number }) {
  const color =
    score >= 80 ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
    : score >= 60 ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
    : 'bg-red-500/10 text-red-500 border-red-500/20'
  return <Badge variant="outline" className={`text-[10px] ${color}`}>{score}/100</Badge>
}

export default async function ClientsPage() {
  const orgId = await getOrganizationId()

  let orgClients: any[] = []
  let orgInvoices: any[] = []

  if (orgId) {
    orgClients = await db
      .select()
      .from(clients)
      .where(eq(clients.organizationId, orgId))
      .orderBy(desc(clients.name))

    orgInvoices = await db
      .select()
      .from(invoices)
      .where(eq(invoices.organizationId, orgId))
  }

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

  const enrichedClients = orgClients.map(c => {
    const clientInvs = typedInvoices.filter(i => i.clientId === c.id)
    const outstanding = clientInvs
      .filter(i => i.status !== 'paid')
      .reduce((sum, i) => sum + Number(i.amount), 0)
    const reliabilityScore = clientInvs.length > 0 ? Math.round(calculateClientReliability(clientInvs)) : null
    return { ...c, invoices: clientInvs, outstanding, reliabilityScore }
  })

  return (
    <div className="flex flex-col space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground text-sm mt-1">Payment reliability and outstanding balances per client.</p>
        </div>
        <AddClientDialog />
      </div>

      {orgClients.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-border rounded-xl min-h-[400px]">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold">No clients added yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
            Add your clients so Nova can track invoices and generate follow-ups.
          </p>
          <AddClientDialog />
        </div>
      ) : (
        <div className="grid gap-4">
          {enrichedClients.map(client => (
            <Card key={client.id} className="border-border/60 bg-card/50 backdrop-blur-sm hover:border-primary/30 transition-colors">
              <CardContent className="pt-5 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">{client.name}</span>
                      {client.company && (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">{client.company}</Badge>
                      )}
                      {client.status && client.status !== 'active' && (
                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/20 capitalize">{client.status}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{client.email || <span className="italic text-red-400/80">No email on file</span>}</p>
                  </div>

                  <div className="flex items-center gap-6 text-sm">
                    <div className="text-center">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">Outstanding</p>
                      <p className={`font-bold ${client.outstanding > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {fmt(client.outstanding)}
                      </p>
                    </div>

                    <div className="text-center">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">Invoices</p>
                      <p className="font-semibold">{client.invoices.length}</p>
                    </div>

                    <div className="text-center">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">Reliability</p>
                      {client.reliabilityScore !== null ? (
                        <ReliabilityBadge score={client.reliabilityScore} />
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">No data</Badge>
                      )}
                    </div>

                    <Link
                      href={`/dashboard/clients/${client.id}`}
                      className="text-xs text-primary hover:underline font-medium"
                    >
                      View →
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
