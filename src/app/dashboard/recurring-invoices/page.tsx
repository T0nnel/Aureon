import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { db } from '@/db'
import { recurringInvoices, clients } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { Plus, Repeat, Settings, PauseCircle, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { hasFeature } from '@/lib/plans'

export default async function RecurringInvoicesPage() {
  const authData = await getAuthenticatedUserAndOrg()
  const org = authData?.organization
  const isPro = hasFeature(org?.plan ?? 'starter', 'recurring_invoices')

  if (!org) return null

  const recurringList = await db
    .select({
      config: recurringInvoices,
      client: clients,
    })
    .from(recurringInvoices)
    .leftJoin(clients, eq(recurringInvoices.clientId, clients.id))
    .where(eq(recurringInvoices.organizationId, org.id))
    .orderBy(desc(recurringInvoices.createdAt))

  const active = recurringList.filter((r) => r.config.status === 'active')
  const others = recurringList.filter((r) => r.config.status !== 'active')

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Repeat className="h-7 w-7 text-primary/80" />
            Recurring Invoices
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-xl">
            Set a schedule for invoice preparation and QuickBooks sync. Review and approve every customer message before it is sent.
          </p>
        </div>
        <Link
          href="/dashboard/recurring-invoices/new"
          className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 sm:w-auto sm:py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Create Recurring Invoice
        </Link>
      </div>

      {!isPro && (
        <div className="mb-6 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-medium text-amber-500">Recurring Automation is a Pro Feature</h3>
            <p className="text-xs text-amber-500/80 mt-1">
              You can explore the configuration interface, but automated QuickBooks syncing and invoice generation requires a Pro or Enterprise plan.
            </p>
            <Link href="/dashboard/settings" className="text-xs font-semibold text-amber-500 hover:underline mt-2 inline-block">
              Upgrade to Pro &rarr;
            </Link>
          </div>
        </div>
      )}

      <div>
        {recurringList.length === 0 ? (
          <div className="h-full min-h-[320px] sm:min-h-[400px] flex flex-col items-center justify-center text-center p-5 sm:p-8 bg-card/30 rounded-2xl border border-border/50 border-dashed">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4 text-primary">
              <Repeat className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-medium mb-2">No recurring invoices yet</h3>
            <p className="text-muted-foreground max-w-md mx-auto mb-6">
              Get paid without rebuilding the same invoice every month. Aureon generates each invoice on schedule.
            </p>
            <Link
              href="/dashboard/recurring-invoices/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-xl hover:bg-primary/90 transition-colors shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Set up automation
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {active.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Active Automations</h2>
                <div className="grid gap-4">
                  {active.map(({ config, client }) => (
                    <RecurringInvoiceCard key={config.id} config={config} client={client} />
                  ))}
                </div>
              </div>
            )}
            
            {others.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Paused &amp; Completed</h2>
                <div className="grid gap-4">
                  {others.map(({ config, client }) => (
                    <RecurringInvoiceCard key={config.id} config={config} client={client} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function RecurringInvoiceCard({ config, client }: { config: any, client: any }) {
  const isPaused = config.status === 'paused'
  
  return (
    <Link 
      href={`/dashboard/recurring-invoices/${config.id}`}
      className="group block p-4 sm:p-5 rounded-xl border border-border bg-card hover:border-primary/30 transition-all shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <div className={`shrink-0 p-2.5 rounded-lg ${isPaused ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'}`}>
            <Repeat className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="break-words text-base font-semibold group-hover:text-primary transition-colors">
              {config.title}
            </h3>
            <p className="break-words text-sm text-muted-foreground">
              {client?.name} &middot; ${(config.total / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} &middot; {config.scheduleType}
            </p>
          </div>
        </div>
        
        <div className="flex shrink-0 items-center gap-3 sm:gap-6">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Next Invoice</p>
            <p className="text-sm font-medium">
              {isPaused ? 'Paused' : new Date(config.nextInvoiceDate).toLocaleDateString()}
            </p>
          </div>
          
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border">
            <><PauseCircle className="h-3.5 w-3.5 text-amber-500" /> Review First</>
          </div>
          
          <div className="text-muted-foreground group-hover:text-foreground transition-colors">
            <Settings className="h-5 w-5" />
          </div>
        </div>
      </div>
    </Link>
  )
}
