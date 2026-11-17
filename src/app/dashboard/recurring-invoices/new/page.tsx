import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { db } from '@/db'
import { clients, integrations } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { RecurringInvoiceSetup } from './setup-client'

export default async function NewRecurringInvoicePage() {
  const authData = await getAuthenticatedUserAndOrg()
  const org = authData?.organization
  if (!org) return null

  const orgClients = await db.select().from(clients).where(eq(clients.organizationId, org.id))

  const qbIntegration = await db.query.integrations.findFirst({
    where: and(eq(integrations.organizationId, org.id), eq(integrations.provider, 'quickbooks'))
  })

  const hasQuickBooks = !!qbIntegration && qbIntegration.status === 'connected'

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Create Recurring Invoice
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Set up a new automated invoicing schedule.
        </p>
      </div>
      
      <div>
        <RecurringInvoiceSetup 
          clients={orgClients} 
          hasQuickBooks={hasQuickBooks} 
          orgId={org.id} 
          plan={org.plan || 'trial'}
          orgName={org.name}
        />
      </div>
    </div>
  )
}
