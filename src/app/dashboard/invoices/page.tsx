import { getOrganizationId } from '@/utils/auth'
import { db } from '@/db'
import { invoices, clients, paymentPromises } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { AddInvoiceDialog } from './add-invoice-dialog'
import { NovaScanButton } from './nova-scan-button'
import { InvoiceActionsCell } from './invoice-actions-cell'
import { InvoiceTableBody } from './invoice-table-body'
import { DollarSign, Clock, AlertTriangle, CheckCircle2, FileText } from 'lucide-react'

export default async function InvoicesPage() {
  const orgId = await getOrganizationId()
  
  let orgInvoices: any[] = []
  let orgClients: any[] = []
  
  if (orgId) {
    const [fetchedInvoices, fetchedClients, orgPromises] = await Promise.all([
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          amount: invoices.amount,
          currency: invoices.currency,
          status: invoices.status,
          dueDate: invoices.dueDate,
          issueDate: invoices.issueDate,
          clientId: invoices.clientId,
          clientName: clients.name,
          clientCompany: clients.company,
          clientEmail: clients.email,
          paidAt: invoices.paidAt,
          syncSource: invoices.syncSource,
          externalProvider: invoices.externalProvider,
        })
        .from(invoices)
        .leftJoin(clients, eq(invoices.clientId, clients.id))
        .where(eq(invoices.organizationId, orgId))
        .orderBy(desc(invoices.dueDate)),
      db
        .select({
          id: clients.id,
          name: clients.name,
          company: clients.company,
        })
        .from(clients)
        .where(eq(clients.organizationId, orgId)),
      db
        .select()
        .from(paymentPromises)
        .where(eq(paymentPromises.organizationId, orgId)),
    ])

    orgInvoices = fetchedInvoices
    orgClients = fetchedClients

    // Attach active promise if any (status === 'waiting')
    for (const inv of orgInvoices) {
      const activePromise = orgPromises.find(p => p.invoiceId === inv.id && p.status === 'waiting')
      if (activePromise) {
        inv.promiseDate = activePromise.expectedPaymentDate
      }
    }
  }

  // Calculate totals
  const totalOutstandingCents = orgInvoices
    .filter(i => i.status !== 'paid')
    .reduce((sum, i) => sum + i.amount, 0)

  const overdueInvoices = orgInvoices.filter(i => {
    const isPastDue = new Date(i.dueDate) < new Date()
    return isPastDue && i.status !== 'paid'
  })

  const overdueTotalCents = overdueInvoices.reduce((sum, i) => sum + i.amount, 0)

  const paidTotalCents = orgInvoices
    .filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + i.amount, 0)

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Invoices
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Track receivables, detect overdue deadlines, and automate reminders with Nova.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <NovaScanButton />
          <AddInvoiceDialog clients={orgClients} />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur-sm border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Outstanding</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${(totalOutstandingCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {orgInvoices.filter(i => i.status !== 'paid').length} pending invoices
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-red-600 dark:text-red-400">Overdue Amount</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
              ${(overdueTotalCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {overdueInvoices.length} invoices past due date
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Collected Payments</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              ${(paidTotalCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {orgInvoices.filter(i => i.status === 'paid').length} completed invoices
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Invoices Table Card */}
      <Card className="border-border/60 shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border/40 bg-muted/20 pb-4">
          <CardTitle className="text-lg font-semibold">All Invoices</CardTitle>
          <CardDescription>
            Live synchronization of invoices across all client accounts.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {orgInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold">No invoices recorded</h3>
              <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
                Add an invoice or sample client to test how Nova AI detects overdue invoices and creates follow-ups.
              </p>
              <AddInvoiceDialog clients={orgClients} />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <InvoiceTableBody invoices={orgInvoices} />
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
