import { getOrganizationId } from '@/utils/auth'
import { db } from '@/db'
import { clients, invoices } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { AddClientDialog } from './add-client-dialog'
import { Users } from 'lucide-react'
import { calculateClientReliability, Invoice } from '@/lib/financial-intelligence'
import { ClientCard } from './client-card'

export default async function ClientsPage() {
  const orgId = await getOrganizationId()

  let orgClients: (typeof clients.$inferSelect)[] = []
  let orgInvoices: (typeof invoices.$inferSelect)[] = []

  if (orgId) {
    ;[orgClients, orgInvoices] = await Promise.all([
      db.select().from(clients).where(eq(clients.organizationId, orgId)).orderBy(desc(clients.name)),
      db.select().from(invoices).where(eq(invoices.organizationId, orgId)),
    ])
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

  const typedByClient = new Map<string, Invoice[]>()
  for (const inv of typedInvoices) {
    const list = typedByClient.get(inv.clientId)
    if (list) list.push(inv)
    else typedByClient.set(inv.clientId, [inv])
  }
  const rawByClient = new Map<string, (typeof invoices.$inferSelect)[]>()
  for (const inv of orgInvoices) {
    const list = rawByClient.get(inv.clientId)
    if (list) list.push(inv)
    else rawByClient.set(inv.clientId, [inv])
  }

  const enrichedClients = orgClients.map(c => {
    const clientInvs = typedByClient.get(c.id) ?? []
    const detailInvoices = (rawByClient.get(c.id) ?? []).map(i => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      amount: i.amount,
      currency: i.currency || 'USD',
      status: i.status,
      dueDate: new Date(i.dueDate),
      issueDate: new Date(i.issueDate),
      paidAt: i.paidAt ? new Date(i.paidAt) : null,
    }))
    const outstanding = clientInvs
      .filter(i => i.status !== 'paid')
      .reduce((sum, i) => sum + Number(i.amount), 0)
    const reliabilityScore = clientInvs.length > 0 ? Math.round(calculateClientReliability(clientInvs)) : null
    return { ...c, invoices: clientInvs, detailInvoices, outstanding, reliabilityScore }
  })

  return (
    <div className="flex flex-col space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground text-sm mt-1">Payment reliability and outstanding balances per client.</p>
        </div>
        <AddClientDialog />
      </div>

      {orgClients.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-10 sm:p-12 text-center border border-dashed border-border rounded-xl min-h-[320px] sm:min-h-[400px]">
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
            <ClientCard
              key={client.id}
              client={client}
              invoices={client.detailInvoices}
              outstanding={client.outstanding}
              reliabilityScore={client.reliabilityScore}
            />
          ))}
        </div>
      )}
    </div>
  )
}
