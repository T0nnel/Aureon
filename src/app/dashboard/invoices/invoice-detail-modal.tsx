'use client'

import { useState } from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { CheckCircle2, ShieldAlert, AlertTriangle, Printer } from 'lucide-react'
import { addPaymentPromiseAction } from './actions'
import { toast } from 'sonner'

interface InvoiceDetailModalProps {
  invoice: {
    id: string
    clientId?: string
    invoiceNumber: string
    amount: number
    currency: string
    status: string
    dueDate: string | Date
    issueDate: string | Date
    clientName: string | null
    clientCompany: string | null
    clientEmail?: string | null
    paidAt?: string | Date | null
    syncSource?: string | null
    externalProvider?: string | null
    promiseDate?: string | Date | null
  }
  open: boolean
  onClose: () => void
}

export function InvoiceDetailModal({ invoice, open, onClose }: InvoiceDetailModalProps) {
  const dueDate = new Date(invoice.dueDate)
  const issueDate = new Date(invoice.issueDate)
  const isOverdue = dueDate < new Date() && invoice.status !== 'paid'
  const status = isOverdue ? 'overdue' : invoice.status

  const daysOverdue = isOverdue
    ? Math.ceil((new Date().getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
    : null

  const amountFormatted = (invoice.amount / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: invoice.currency || 'USD',
    minimumFractionDigits: 2,
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [promiseDateStr, setPromiseDateStr] = useState('')

  const handleAddPromise = async () => {
    if (!promiseDateStr) return
    setIsSubmitting(true)
    try {
      await addPaymentPromiseAction(invoice.id, invoice.clientId || '', invoice.amount, promiseDateStr)
      toast.success('Payment promise logged')
      onClose()
    } catch (e: any) {
      toast.error(e.message || 'Failed to log promise')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-none h-[90dvh] p-0 sm:w-[min(92vw,48rem)] lg:w-[55vw] lg:h-[85vh] overflow-hidden bg-card/95 backdrop-blur-xl border-border/60 shadow-2xl">
        
        {/* A4-style invoice document */}
        <div className="flex flex-col h-full overflow-y-auto">
          
          {/* Header Banner */}
          <div className="shrink-0 bg-gradient-to-r from-primary/90 to-primary px-5 py-6 pr-12 text-primary-foreground sm:px-10 sm:py-8 relative overflow-hidden">
            <div className="absolute inset-0 opacity-5">
              <div className="absolute top-2 right-4 text-[8rem] font-black leading-none select-none">INV</div>
            </div>
            <div className="relative z-10 flex items-start justify-between gap-3 sm:gap-6">
              <div>
                <p className="text-primary-foreground/70 text-xs font-semibold uppercase tracking-widest mb-1">Invoice</p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight break-all">#{invoice.invoiceNumber}</h1>
                <p className="text-primary-foreground/80 text-sm mt-1.5">
                  {invoice.syncSource === 'quickbooks' ? 'QuickBooks Online' : invoice.syncSource || 'Aureon'}
                </p>
              </div>
              <div className="text-right">
                {status === 'paid' && (
                  <span className="inline-flex items-center gap-1.5 bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider shadow">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Paid
                  </span>
                )}
                {status === 'overdue' && (
                  <span className="inline-flex items-center gap-1.5 bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider shadow">
                    <AlertTriangle className="h-3.5 w-3.5" /> Overdue
                  </span>
                )}
                {status === 'sent' && (
                  <span className="inline-flex items-center gap-1.5 bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider shadow">
                    Sent
                  </span>
                )}
                {daysOverdue && (
                  <p className="text-red-200 text-xs mt-2 font-medium">{daysOverdue} days past due</p>
                )}
                {status === 'paid' && invoice.paidAt && (
                  <p className="text-primary-foreground/70 text-xs mt-2">
                    Paid {new Date(invoice.paidAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="px-5 py-6 space-y-6 sm:px-10 sm:py-8 sm:space-y-8">
            
            {/* Billed To + Dates row */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Billed To</p>
                <div className="space-y-1">
                  <p className="font-bold text-foreground text-base">{invoice.clientName || 'Unknown Client'}</p>
                  {invoice.clientCompany && (
                    <p className="text-sm text-muted-foreground">{invoice.clientCompany}</p>
                  )}
                  {invoice.clientEmail && (
                    <p className="text-sm text-muted-foreground">{invoice.clientEmail}</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Invoice Details</p>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Issue Date</span>
                    <span className="font-medium">{issueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Due Date</span>
                    <span className={`font-medium ${isOverdue ? 'text-red-500' : ''}`}>
                      {dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Invoice #</span>
                    <span className="font-mono font-medium">{invoice.invoiceNumber}</span>
                  </div>
                </div>
              </div>
            </div>

            <Separator className="border-border/40" />

            {/* Line Items table */}
            <div>
              <div className="grid grid-cols-12 gap-2 sm:gap-4 pb-2 border-b border-border/40">
                <p className="col-span-6 sm:col-span-7 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Description</p>
                <p className="col-span-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground text-center">Qty</p>
                <p className="col-span-4 sm:col-span-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground text-right">Amount</p>
              </div>
              <div className="grid grid-cols-12 gap-2 sm:gap-4 py-4 border-b border-border/30">
                <p className="col-span-6 sm:col-span-7 text-sm font-medium text-foreground break-words">
                  Services — Invoice #{invoice.invoiceNumber}
                </p>
                <p className="col-span-2 text-sm text-center text-muted-foreground">1</p>
                <p className="col-span-4 sm:col-span-3 text-sm font-semibold text-foreground text-right">{amountFormatted}</p>
              </div>
            </div>

            {/* Total */}
            <div className="flex justify-end">
              <div className="w-full min-w-[200px] space-y-2 sm:w-auto">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{amountFormatted}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-extrabold text-xl text-foreground pt-1">
                  <span>Total</span>
                  <span>{amountFormatted}</span>
                </div>
                <p className="text-xs text-muted-foreground text-right">{invoice.currency}</p>
              </div>
            </div>

            {/* Payment Promise */}
            {status !== 'paid' && (
              <>
                <Separator className="border-border/40" />
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <h4 className="text-sm font-semibold flex items-center gap-2 mb-3">
                    <ShieldAlert className="h-4 w-4 text-primary" />
                    Payment Promise
                  </h4>
                  {invoice.promiseDate ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span className="text-muted-foreground">Client promised payment by</span>
                      <span className="font-semibold text-foreground">
                        {new Date(invoice.promiseDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">Log a verbal payment commitment from this client.</p>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          type="date"
                          className="h-10 flex-1 sm:h-8 sm:text-xs"
                          value={promiseDateStr}
                          onChange={(e) => setPromiseDateStr(e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                        />
                        <Button size="sm" className="h-10 shrink-0 text-xs sm:h-8" disabled={!promiseDateStr || isSubmitting} onClick={handleAddPromise}>
                          Log Promise
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

          </div>

          {/* Footer */}
          <div className="px-5 py-4 sm:px-10 sm:py-5 bg-muted/20 border-t border-border/40 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Generated by Aureon AI Finance</p>
            <Badge
              variant="outline"
              className="text-[10px] bg-card/60"
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Badge>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
