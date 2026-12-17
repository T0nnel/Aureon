import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { CheckCircle2, ArrowRight, ShieldCheck, Sparkles, Bot, DollarSign } from 'lucide-react'
import { InvoiceEmailGenerator } from '@/components/landing/invoice-email-generator'

export const metadata: Metadata = {
  title: 'AI Invoice Follow-Up Software for Agencies & Consultancies',
  description: 'Automate polite, firm, and urgent payment reminders with Nova, your AI Finance Assistant. Prevent overdue invoices without awkward client conversations.',
}

export default function AiInvoiceFollowUpPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <Link href="/" className="shrink-0 font-bold text-xl tracking-tight text-foreground flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">A</div>
          Aureon
        </Link>
        <Link href="/login">
          <Button size="sm" className="px-3">Deploy AI Assistant</Button>
        </Link>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-20 space-y-12 sm:space-y-16">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
            <Sparkles className="h-3.5 w-3.5" />
            AI Receivables Automation
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground">
            Automate Client Invoice Follow-Ups Without Awkwardness
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground leading-relaxed">
            Stop manually emailing late-paying clients. Let Nova monitor payment deadlines, draft strategic reminders, and notify you when action is needed.
          </p>
          <div className="pt-2 flex justify-center">
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" className="w-full gap-2 whitespace-normal sm:w-auto">
                Hire Nova for $29/mo
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Free Tool Demo */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold text-center">Interactive Reminder Generator</h2>
          <InvoiceEmailGenerator />
        </section>

        {/* Use Cases & Problem Breakdown */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          <div className="p-6 rounded-xl border border-border/60 bg-card/40 space-y-2">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold">1</div>
            <h3 className="font-semibold text-base">Gentle Pre-Due Notices</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Nova proactively checks upcoming invoices 3 days before the deadline, asking if PO numbers or accounts payable confirmations are required.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-border/60 bg-card/40 space-y-2">
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">2</div>
            <h3 className="font-semibold text-base">Firm Overdue Reminders</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When an invoice surpasses 7 days past due, Nova crafts a structured, professional follow-up requesting a firm wire or card payment date.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-border/60 bg-card/40 space-y-2">
            <div className="h-10 w-10 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center font-bold">3</div>
            <h3 className="font-semibold text-base">Executive Escalations</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Invoices over 21 days past due are flagged for executive sign-off, drafting urgent communications that protect agency cashflow without alienating clients.
            </p>
          </div>
        </section>

        {/* CTA Box */}
        <div className="p-5 sm:p-8 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold">Get Paid 14 Days Faster on Average</h2>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Small agencies lose over $18,000 annually to invoice lag and uncollected balances. Deploy Aureon today.
          </p>
          <Link href="/login" className="block sm:inline-block">
            <Button size="lg" className="w-full gap-2 sm:w-auto">
              Start Free Trial
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </main>

      <footer className="border-t border-border/40 py-6 text-center text-xs text-muted-foreground">
        © 2026 Aureon Inc. Built for agencies, consultancies, and modern service businesses.
      </footer>
    </div>
  )
}
