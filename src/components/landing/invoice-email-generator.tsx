'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Copy, CheckCircle2, Sparkles, Send } from 'lucide-react'
import Link from 'next/link'

export function InvoiceEmailGenerator() {
  const [clientName, setClientName] = useState('Acme Corp')
  const [amount, setAmount] = useState('4,850')
  const [invoiceNo, setInvoiceNo] = useState('INV-2049')
  const [daysOverdue, setDaysOverdue] = useState(9)
  const [copied, setCopied] = useState<string | null>(null)

  const friendlyEmail = `Subject: Friendly Reminder: Invoice #${invoiceNo} for $${amount}\n\nHi ${clientName},\n\nI hope you are having a wonderful week!\n\nThis is a quick friendly reminder regarding Invoice #${invoiceNo} ($${amount}) which was due a few days ago.\n\nCould you please check with your accounts payable team to confirm the expected payment schedule? Please let us know if you need another copy of the invoice.\n\nWarm regards,\nFinance Operations Team`

  const firmEmail = `Subject: Follow-up on Overdue Invoice #${invoiceNo} ($${amount})\n\nDear ${clientName},\n\nI am following up on Invoice #${invoiceNo} for $${amount}, which is now ${daysOverdue} days past due.\n\nTo ensure our account remains in good standing, please confirm when we can expect the remittance transfer, or let us know if you have any questions.\n\nThank you for your prompt attention to this matter.\n\nBest regards,\nAccounts Receivable Team`

  const urgentEmail = `Subject: URGENT: Outstanding Payment Notice for Invoice #${invoiceNo}\n\nDear ${clientName},\n\nOur records indicate that Invoice #${invoiceNo} ($${amount}) remains unpaid and is currently ${daysOverdue} days past due.\n\nTo avoid any interruption in your active services, please process this payment today or provide the transaction confirmation number.\n\nIf you require special payment accommodations, please contact us immediately.\n\nSincerely,\nExecutive Finance Department`

  function handleCopy(text: string, type: string) {
    navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="rounded-2xl border border-primary/20 bg-card/60 backdrop-blur-xl p-4 sm:p-8 shadow-2xl shadow-primary/5">
      <div className="flex items-center gap-2 mb-6">
        <span className="p-2 rounded-lg bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-lg font-bold text-foreground">
            Free AI Invoice Reminder Generator
          </h3>
          <p className="text-xs text-muted-foreground">
            Try our instant generator below or deploy Nova to handle this automatically on autopilot.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div>
          <Label className="text-xs">Client Name</Label>
          <Input
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="mt-1 bg-background/80"
          />
        </div>
        <div>
          <Label className="text-xs">Amount ($ USD)</Label>
          <Input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 bg-background/80"
          />
        </div>
        <div>
          <Label className="text-xs">Days Overdue</Label>
          <Input
            type="number"
            value={daysOverdue}
            onChange={(e) => setDaysOverdue(Number(e.target.value))}
            className="mt-1 bg-background/80"
          />
        </div>
      </div>

      <Tabs defaultValue="firm" className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-3 mb-4 bg-muted/60">
          <TabsTrigger value="friendly" className="whitespace-normal text-center text-xs"><span className="sm:hidden">1. Friendly</span><span className="hidden sm:inline">1. Friendly (1-7d)</span></TabsTrigger>
          <TabsTrigger value="firm" className="whitespace-normal text-center text-xs"><span className="sm:hidden">2. Firm</span><span className="hidden sm:inline">2. Firm (8-20d)</span></TabsTrigger>
          <TabsTrigger value="urgent" className="whitespace-normal text-center text-xs"><span className="sm:hidden">3. Urgent</span><span className="hidden sm:inline">3. Urgent (21d+)</span></TabsTrigger>
        </TabsList>

        <TabsContent value="friendly" className="space-y-3">
          <div className="p-4 rounded-xl bg-background/90 border border-border/60 font-mono text-xs text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
            {friendlyEmail}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(friendlyEmail, 'friendly')}
              className="w-full text-xs gap-1.5 sm:w-auto"
            >
              {copied === 'friendly' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === 'friendly' ? 'Copied to Clipboard' : 'Copy Friendly Email'}
            </Button>
            <Link href="/login" className="sm:w-auto">
              <Button size="sm" className="w-full text-xs gap-1.5 sm:w-auto">
                <Send className="h-3.5 w-3.5" />
                Automate with Nova
              </Button>
            </Link>
          </div>
        </TabsContent>

        <TabsContent value="firm" className="space-y-3">
          <div className="p-4 rounded-xl bg-background/90 border border-border/60 font-mono text-xs text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
            {firmEmail}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(firmEmail, 'firm')}
              className="w-full text-xs gap-1.5 sm:w-auto"
            >
              {copied === 'firm' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === 'firm' ? 'Copied to Clipboard' : 'Copy Firm Email'}
            </Button>
            <Link href="/login" className="sm:w-auto">
              <Button size="sm" className="w-full text-xs gap-1.5 sm:w-auto">
                <Send className="h-3.5 w-3.5" />
                Automate with Nova
              </Button>
            </Link>
          </div>
        </TabsContent>

        <TabsContent value="urgent" className="space-y-3">
          <div className="p-4 rounded-xl bg-background/90 border border-border/60 font-mono text-xs text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
            {urgentEmail}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(urgentEmail, 'urgent')}
              className="w-full text-xs gap-1.5 sm:w-auto"
            >
              {copied === 'urgent' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === 'urgent' ? 'Copied to Clipboard' : 'Copy Urgent Email'}
            </Button>
            <Link href="/login" className="sm:w-auto">
              <Button size="sm" className="w-full text-xs gap-1.5 sm:w-auto">
                <Send className="h-3.5 w-3.5" />
                Automate with Nova
              </Button>
            </Link>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
