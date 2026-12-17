'use client'

import { useState } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { InvoiceActionsCell } from './invoice-actions-cell'
import { InvoiceDetailModal } from './invoice-detail-modal'

interface Invoice {
  id: string
  invoiceNumber: string
  amount: number
  currency: string
  status: string
  dueDate: string | Date
  issueDate: string | Date
  clientId: string
  clientName: string | null
  clientCompany: string | null
  clientEmail?: string | null
  paidAt?: string | Date | null
  syncSource?: string | null
  externalProvider?: string | null
  promiseDate?: string | Date | null
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'overdue') {
    return <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">Overdue</Badge>
  }
  if (status === 'paid') {
    return <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">Paid</Badge>
  }
  return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">Sent</Badge>
}

/**
 * Renders invoices as tappable cards below `md` and as a table from `md` up,
 * so phones never need to scroll sideways to read a row.
 */
export function InvoiceList({ invoices }: { invoices: Invoice[] }) {
  const [selected, setSelected] = useState<Invoice | null>(null)

  const rows = invoices.map((inv) => {
    const dueDate = new Date(inv.dueDate)
    const isOverdue = dueDate < new Date() && inv.status !== 'paid'
    return { inv, dueDate, status: isOverdue ? 'overdue' : inv.status }
  })

  return (
    <>
      {/* Mobile cards */}
      <ul className="divide-y divide-border/60 md:hidden">
        {rows.map(({ inv, dueDate, status }) => (
          <li key={inv.id} className="flex items-stretch">
            <button
              type="button"
              onClick={() => setSelected(inv)}
              className="min-w-0 flex-1 px-4 py-4 text-left transition-colors active:bg-muted/50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">#{inv.invoiceNumber}</p>
                  <p className="mt-0.5 truncate text-sm text-foreground/90">{inv.clientName || 'Unknown'}</p>
                  {inv.clientCompany && <p className="truncate text-xs text-muted-foreground">{inv.clientCompany}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums">${(inv.amount / 100).toFixed(2)}</p>
                  <div className="mt-1"><StatusBadge status={status} /></div>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Due {dueDate.toLocaleDateString()}</p>
            </button>
            <div className="flex items-start px-1 pt-3">
              <InvoiceActionsCell invoiceId={inv.id} currentStatus={inv.status} />
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop table */}
      <div className="hidden md:block">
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
          <TableBody>
            {rows.map(({ inv, dueDate, status }) => (
              <TableRow key={inv.id} className="cursor-pointer transition-colors hover:bg-muted/40" onClick={() => setSelected(inv)}>
                <TableCell className="font-semibold text-foreground">#{inv.invoiceNumber}</TableCell>
                <TableCell>
                  <div className="font-medium text-foreground">{inv.clientName || 'Unknown'}</div>
                  {inv.clientCompany && <div className="text-xs text-muted-foreground">{inv.clientCompany}</div>}
                </TableCell>
                <TableCell className="font-semibold text-foreground">${(inv.amount / 100).toFixed(2)}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{dueDate.toLocaleDateString()}</TableCell>
                <TableCell><StatusBadge status={status} /></TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <InvoiceActionsCell invoiceId={inv.id} currentStatus={inv.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {selected && <InvoiceDetailModal invoice={selected} open={!!selected} onClose={() => setSelected(null)} />}
    </>
  )
}
