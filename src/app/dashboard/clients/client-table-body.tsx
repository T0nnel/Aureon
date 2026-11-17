'use client'

import { useState } from 'react'
import { TableBody, TableRow, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Mail, Building2 } from 'lucide-react'
import { ClientDetailModal } from './client-detail-modal'

interface ClientRow {
  id: string
  name: string
  email: string | null
  company: string | null
  status: string | null
  invoices: any[]
  healthGrade: { grade: string; label: string; color: string } | null
}

export function ClientTableBody({ clients }: { clients: ClientRow[] }) {
  const [selected, setSelected] = useState<ClientRow | null>(null)

  return (
    <>
      <TableBody>
        {clients.map((client) => (
          <TableRow
            key={client.id}
            className="hover:bg-muted/40 transition-colors cursor-pointer"
            onClick={() => setSelected(client)}
          >
            <TableCell className="font-medium text-foreground">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center text-xs shrink-0">
                  {client.name.charAt(0).toUpperCase()}
                </div>
                <span>{client.name}</span>
              </div>
            </TableCell>
            <TableCell className="text-muted-foreground">
              {client.company ? (
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 opacity-70" />
                  {client.company}
                </span>
              ) : (
                <span className="text-muted-foreground/60">—</span>
              )}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {client.email ? (
                <span className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 opacity-70" />
                  {client.email}
                </span>
              ) : (
                <span className="text-muted-foreground/60">—</span>
              )}
            </TableCell>
            <TableCell>
              {client.healthGrade ? (
                <Badge variant="outline" className={`font-bold px-2 py-0 ${client.healthGrade.color}`} title={client.healthGrade.label}>
                  {client.healthGrade.grade}
                </Badge>
              ) : (
                <span className="text-muted-foreground/60 text-xs">—</span>
              )}
            </TableCell>
            <TableCell>
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                {client.status || 'Active'}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>

      {selected && (
        <ClientDetailModal
          client={selected}
          invoices={selected.invoices}
          healthGrade={selected.healthGrade}
          open={!!selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}
