'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Check, Trash2, Loader2, MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { updateInvoiceStatusAction, deleteInvoiceAction } from './actions'

export function InvoiceActionsCell({
  invoiceId,
  currentStatus,
}: {
  invoiceId: string
  currentStatus: string
}) {
  const [loading, setLoading] = useState(false)

  async function handleStatusChange(newStatus: string) {
    setLoading(true)
    try {
      await updateInvoiceStatusAction(invoiceId, newStatus)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirm('Are you sure you want to delete this invoice?')) return
    setLoading(true)
    try {
      await deleteInvoiceAction(invoiceId)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs">Set Status</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => handleStatusChange('paid')} className="gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Mark as Paid
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusChange('sent')} className="gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Mark as Sent
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusChange('overdue')} className="gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              Mark as Overdue
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleDelete} className="text-destructive gap-2">
            <Trash2 className="h-4 w-4" />
            Delete Invoice
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
