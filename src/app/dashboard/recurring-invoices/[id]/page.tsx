import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { db } from '@/db'
import { recurringInvoices, invoices, clients } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Repeat, Clock } from 'lucide-react'
import { RecurringActions } from './actions-client'
import { InvoicePreview } from '../new/setup-client'

export default async function RecurringInvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  
  const authData = await getAuthenticatedUserAndOrg()
  const org = authData?.organization
  if (!org) notFound()

  const data = await db
    .select({
      config: recurringInvoices,
      client: clients,
    })
    .from(recurringInvoices)
    .leftJoin(clients, eq(recurringInvoices.clientId, clients.id))
    .where(eq(recurringInvoices.id, id))
    .limit(1)

  if (data.length === 0 || data[0].config.organizationId !== org!.id) {
    notFound()
  }

  const { config, client } = data[0]

  const history = await db
    .select()
    .from(invoices)
    .where(eq(invoices.recurringInvoiceId, config.id))
    .orderBy(desc(invoices.createdAt))
    
  let lineItems: any[] = []
  try { lineItems = JSON.parse(config.lineItems) } catch (e) {}

  const totals = { total: config.total, subtotal: config.subtotal, tax: config.tax, discount: config.discount }

  return (
    <div>
      <div className="mb-6">
        <Link href="/dashboard/recurring-invoices" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-4">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Recurring Invoices
        </Link>
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className={`shrink-0 p-3 rounded-xl ${config.status === 'paused' ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'}`}>
              <Repeat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="break-words text-xl font-semibold tracking-tight sm:text-2xl">{config.title}</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                For {client?.name} {client?.company ? `(${client.company})` : ''}
              </p>
            </div>
          </div>
          
          <RecurringActions id={config.id} status={config.status} />
        </div>
      </div>
      
      <div className="mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left: Invoice preview + schedule info */}
        <div className="lg:col-span-2 space-y-8">
          {/* Invoice Document Preview */}
          <div>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">Invoice Template Preview</h2>
            <InvoicePreview
              orgName={org!.name}
              client={client}
              startDate={config.nextInvoiceDate.toISOString().split('T')[0]}
              paymentTerms={config.paymentTerms}
              lineItems={lineItems}
              totals={totals}
            />
          </div>

          {/* Schedule Info */}
          <div className="p-4 sm:p-6 bg-card border border-border rounded-xl shadow-sm">
            <h2 className="text-lg font-medium mb-4">Schedule Details</h2>
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-6 text-sm">
              <div>
                <span className="block text-muted-foreground mb-1">Schedule</span>
                <span className="font-medium capitalize">{config.scheduleType}</span>
              </div>
              <div>
                <span className="block text-muted-foreground mb-1">Next Generation Date</span>
                <span className="font-medium">{new Date(config.nextInvoiceDate).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="block text-muted-foreground mb-1">Payment Terms</span>
                <span className="font-medium">{config.paymentTerms.replace(/_/g, ' ')}</span>
              </div>
              <div>
                <span className="block text-muted-foreground mb-1">Auto-Send</span>
                <span className="font-medium">Requires approval for every customer message</span>
              </div>
            </div>
          </div>
        </div>
        
        {/* Right: History */}
        <div>
          <div className="p-4 sm:p-6 bg-card border border-border rounded-xl shadow-sm">
            <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-muted-foreground" />
              History
            </h2>
            
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No invoices generated yet.</p>
            ) : (
              <div className="space-y-4">
                {history.map((inv) => (
                  <div key={inv.id} className="flex flex-col pb-4 border-b border-border/50 last:border-0 last:pb-0">
                    <div className="flex justify-between items-center mb-1">
                      <Link href={`/dashboard/invoices/${inv.id}`} className="font-medium hover:text-primary transition-colors text-sm">
                        {inv.invoiceNumber}
                      </Link>
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                        inv.status === 'paid' ? 'bg-emerald-500/10 text-emerald-600' :
                        inv.status === 'overdue' ? 'bg-destructive/10 text-destructive' :
                        'bg-primary/10 text-primary'
                      }`}>
                        {inv.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Period: {inv.billingPeriod}</span>
                      <span>${(Number(inv.amount) / 100).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
