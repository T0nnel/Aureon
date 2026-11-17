'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Mail, Building2, Hash, TrendingUp, DollarSign, FileText, Calendar, AlertTriangle, CheckCircle2 } from 'lucide-react'

interface ClientDetailModalProps {
  client: {
    id: string
    name: string
    email: string | null
    company: string | null
    status: string | null
  }
  invoices: Array<{
    id: string
    invoiceNumber: string
    amount: number
    currency: string
    status: string
    dueDate: string | Date
    issueDate: string | Date
    paidAt?: string | Date | null
  }>
  healthGrade: { grade: string; label: string; color: string } | null
  open: boolean
  onClose: () => void
}

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export function ClientDetailModal({ client, invoices, healthGrade, open, onClose }: ClientDetailModalProps) {
  const outstanding = invoices.filter(i => i.status !== 'paid').reduce((sum, i) => sum + i.amount, 0)
  const totalPaid = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + i.amount, 0)
  const overdueCount = invoices.filter(i => i.status === 'overdue').length

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[55vw] max-w-none h-[85vh] p-6 overflow-y-auto bg-card/95 backdrop-blur-xl border-border/60 shadow-2xl flex flex-col">
        <DialogHeader className="pb-5 border-b border-border/40">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-gradient-to-br from-primary/60 to-primary flex items-center justify-center text-primary-foreground font-bold text-2xl shrink-0 shadow-lg shadow-primary/20">
              {client.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl font-bold truncate">{client.name}</DialogTitle>
              {client.company && (
                <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {client.company}
                </p>
              )}
            </div>
            {healthGrade && (
              <Badge variant="outline" className={`text-xl font-extrabold px-4 py-1.5 ${healthGrade.color}`}>
                {healthGrade.grade}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {/* Metrics */}
        <div className="grid grid-cols-3 gap-6 py-6 border-b border-border/40">
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Outstanding</p>
            <p className="text-lg font-bold text-foreground">{fmt(outstanding)}</p>
          </div>
          <div className="text-center border-x border-border/40">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Paid</p>
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{fmt(totalPaid)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Overdue</p>
            <p className={`text-lg font-bold ${overdueCount > 0 ? 'text-red-500' : 'text-foreground'}`}>{overdueCount}</p>
          </div>
        </div>

        {/* Contact Details */}
        <div className="space-y-3 py-4 border-b border-border/40">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Contact</p>
          <div className="grid grid-cols-1 gap-3">
            {client.email && (
              <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-muted/30">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">{client.email}</span>
              </div>
            )}
            {client.company && (
              <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-muted/30">
                <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">{client.company}</span>
              </div>
            )}
          </div>
        </div>

        {/* Invoice History */}
        <div className="space-y-3 pt-4 pb-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Invoice History ({invoices.length})</p>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No invoices yet.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {invoices
                .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime())
                .map(inv => {
                const isOverdue = new Date(inv.dueDate) < new Date() && inv.status !== 'paid'
                const status = isOverdue ? 'overdue' : inv.status
                return (
                  <div key={inv.id} className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">#{inv.invoiceNumber}</p>
                        <p className="text-xs text-muted-foreground">Due {new Date(inv.dueDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold">{fmt(inv.amount)}</span>
                      {status === 'paid' ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
                          Paid
                        </Badge>
                      ) : status === 'overdue' ? (
                        <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 text-xs">
                          Overdue
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-xs">
                          Sent
                        </Badge>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
