'use client'

import { useState } from 'react'
import { TableBody, TableRow, TableCell } from '@/components/ui/table'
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
  paidAt?: string | Date | null
  syncSource?: string | null
  externalProvider?: string | null
  promiseDate?: string | Date | null
}

export function InvoiceTableBody({ invoices }: { invoices: Invoice[] }) {
  const [selected, setSelected] = useState<Invoice | null>(null)

  return (
    <>
      <TableBody>
        {invoices.map((inv) => {
          const dueDate = new Date(inv.dueDate)
          const isOverdue = dueDate < new Date() && inv.status !== 'paid'
          const status = isOverdue ? 'overdue' : inv.status

          return (
            <TableRow
              key={inv.id}
              className="hover:bg-muted/40 transition-colors cursor-pointer"
              onClick={() => setSelected(inv)}
            >
              <TableCell className="font-semibold text-foreground">
                #{inv.invoiceNumber}
              </TableCell>
              <TableCell>
                <div className="font-medium text-foreground">{inv.clientName || 'Unknown'}</div>
                {inv.clientCompany && (
                  <div className="text-xs text-muted-foreground">{inv.clientCompany}</div>
                )}
              </TableCell>
              <TableCell className="font-semibold text-foreground">
                ${(inv.amount / 100).toFixed(2)}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {dueDate.toLocaleDateString()}
              </TableCell>
              <TableCell>
                {status === 'overdue' ? (
                  <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                    Overdue
                  </Badge>
                ) : status === 'paid' ? (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    Paid
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
                    Sent
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                <InvoiceActionsCell invoiceId={inv.id} currentStatus={inv.status} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>

      {selected && (
        <InvoiceDetailModal
          invoice={selected}
          open={!!selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}
