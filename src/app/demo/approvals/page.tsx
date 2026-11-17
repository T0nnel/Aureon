import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ShieldCheck, Bot, Edit3, X } from 'lucide-react'

const approvals = [
  {
    id: 'a1',
    invoiceNumber: 'INV-2026-042',
    client: 'Redwood Studios',
    amount: '$2,800.00',
    daysOverdue: 14,
    priority: 'HIGH',
    draft: `Hi Sarah,\n\nI'm writing to follow up on Invoice #INV-2026-042 for $2,800, which was due on August 17th and is now 14 days overdue.\n\nWe also noticed this was past the payment date you had committed to. Could you please advise on when we can expect payment, or process it today if possible?\n\nThank you,\nAcme Agency`,
  },
  {
    id: 'a2',
    invoiceNumber: 'INV-2026-039',
    client: 'Atlas Consulting',
    amount: '$1,400.00',
    daysOverdue: 8,
    priority: 'MEDIUM',
    draft: `Hi James,\n\nHope you're having a great week. Just a quick reminder that Invoice #INV-2026-039 for $1,400 was due on August 23rd and remains outstanding.\n\nPlease let us know if you have any questions about this invoice. We'd appreciate payment at your earliest convenience.\n\nBest,\nAcme Agency`,
  },
]

export default function DemoApprovalsPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-emerald-500" />
            Approval Queue
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Review and approve Nova&apos;s follow-up drafts before sending.</p>
        </div>
        <Badge className="bg-red-500/10 text-red-500 border-red-500/20 border text-sm px-3 py-1">
          {approvals.length} Pending
        </Badge>
      </div>

      <div className="space-y-6">
        {approvals.map(item => (
          <Card key={item.id} className="border-border/60 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/40">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bot className="h-4 w-4 text-primary" />
                    Follow-up for #{item.invoiceNumber}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {item.client} · {item.amount} · {item.daysOverdue} days overdue
                  </CardDescription>
                </div>
                <Badge variant="outline" className={`text-[10px] shrink-0 ${item.priority === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'}`}>
                  {item.priority}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="rounded-lg bg-muted/40 border border-border/40 p-4">
                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Nova&apos;s Draft</p>
                <pre className="text-sm text-foreground whitespace-pre-wrap font-sans leading-relaxed">{item.draft}</pre>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" className="gap-1.5 pointer-events-none">
                  <ShieldCheck className="h-3.5 w-3.5" /> Approve & Send
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 pointer-events-none">
                  <Edit3 className="h-3.5 w-3.5" /> Edit Draft
                </Button>
                <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground pointer-events-none ml-auto">
                  <X className="h-3.5 w-3.5" /> Dismiss
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
