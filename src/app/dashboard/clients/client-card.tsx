'use client'

import { useState } from 'react'
import { Building2, Mail } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ClientDetailModal } from './client-detail-modal'

type ClientInvoice = {
  id: string
  invoiceNumber: string
  amount: number
  currency: string
  status: string
  dueDate: Date
  issueDate: Date
  paidAt: Date | null
}

type ClientRecord = {
  id: string
  name: string
  email: string | null
  company: string | null
  status: string | null
}

export function ClientCard({
  client,
  invoices,
  outstanding,
  reliabilityScore,
}: {
  client: ClientRecord
  invoices: ClientInvoice[]
  outstanding: number
  reliabilityScore: number | null
}) {
  const [open, setOpen] = useState(false)
  const healthGrade = reliabilityScore === null ? null : {
    grade: reliabilityScore >= 80 ? 'A' : reliabilityScore >= 60 ? 'B' : 'C',
    label: reliabilityScore >= 80 ? 'Reliable' : reliabilityScore >= 60 ? 'Watch' : 'At risk',
    color: reliabilityScore >= 80
      ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
      : reliabilityScore >= 60
        ? 'bg-amber-500/10 text-amber-700 border-amber-500/20'
        : 'bg-red-500/10 text-red-700 border-red-500/20',
  }

  return <>
    <Card className="border-border bg-card shadow-none transition-colors hover:border-foreground/20">
      <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-words font-semibold text-sm">{client.name}</span>
            {client.company && <Badge variant="outline" className="text-[10px] font-normal">{client.company}</Badge>}
            {client.status && client.status !== 'active' && <Badge variant="outline" className="text-[10px] capitalize">{client.status}</Badge>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {client.email ? <span className="inline-flex min-w-0 max-w-full items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{client.email}</span></span> : <span>No email on file</span>}
            {client.company && <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />{client.company}</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 items-center gap-x-4 gap-y-3 sm:flex sm:gap-8">
          <div className="sm:min-w-[90px] text-left sm:text-right"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Outstanding</p><p className="mt-1 font-semibold tabular-nums">{(outstanding / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}</p></div>
          <div className="text-left sm:text-right"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Invoices</p><p className="mt-1 font-semibold tabular-nums">{invoices.length}</p></div>
          <div className="col-span-2 text-left sm:col-span-1 sm:text-right"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Payment history</p><p className="mt-1">{healthGrade ? <Badge variant="outline" className={`text-[10px] ${healthGrade.color}`}>{healthGrade.label} · {reliabilityScore}</Badge> : <span className="text-xs text-muted-foreground">Not enough data</span>}</p></div>
          <Button variant="outline" size="sm" className="col-span-2 h-10 sm:col-span-1 sm:h-7" onClick={() => setOpen(true)}>View details</Button>
        </div>
      </CardContent>
    </Card>
    <ClientDetailModal client={client} invoices={invoices} healthGrade={healthGrade} open={open} onClose={() => setOpen(false)} />
  </>
}
