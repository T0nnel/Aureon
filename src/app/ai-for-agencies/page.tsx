import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ArrowRight, Bot, Sparkles, Shield, CheckCircle2 } from 'lucide-react'
import { AgencyOperationsCalculator } from '@/components/landing/roi-calculator'

export const metadata: Metadata = {
  title: 'AI Employees for Digital & Marketing Agencies | Aureon',
  description: 'Scale your marketing or digital agency without bloating operations payroll. Deploy AI employees for invoicing, reporting, and client follow-ups.',
}

export default function AiForAgenciesPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <Link href="/" className="shrink-0 font-bold text-xl tracking-tight text-foreground flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">A</div>
          Aureon
        </Link>
        <Link href="/login">
          <Button size="sm">Get Started</Button>
        </Link>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-20 space-y-12 sm:space-y-16">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
            <Sparkles className="h-3.5 w-3.5" />
            Agency Operating System
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground">
            Scale Your Agency Without Hiring More Operations Staff
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground leading-relaxed">
            Most 5–50 person agencies spend 30+ hours every week on invoice chasing, status reporting, and admin chores. Aureon handles it autonomously.
          </p>
          <div className="pt-2 flex justify-center">
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" className="w-full gap-2 whitespace-normal sm:w-auto">
                Hire Your First AI Employee
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* ROI Calculator */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold text-center">Calculate Your Agency's Admin Loss</h2>
          <AgencyOperationsCalculator />
        </section>

        {/* Target Niche Matrix */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { title: 'Digital & Web Agencies', desc: 'Eliminate 45+ day payment delays on project milestones.' },
            { title: 'Marketing & SEO Firms', desc: 'Automate monthly retainer invoice notifications and payment confirmation.' },
            { title: 'Software & Dev Shops', desc: 'Track sprint billing, contract retainers, and client milestone approvals.' },
            { title: 'Consulting Practices', desc: 'Follow up on advisory fees without founder involvement.' },
            { title: 'Recruitment Agencies', desc: 'Manage placement fees and candidate hire billing cycles.' },
            { title: 'Creative Studios', desc: 'Secure project deposit clearances before release of final assets.' },
          ].map((item, idx) => (
            <div key={idx} className="p-5 rounded-xl border border-border/60 bg-card/40 space-y-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-base">{item.title}</h3>
              <p className="text-xs text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border/40 py-6 text-center text-xs text-muted-foreground">
        © 2026 Aureon Inc. Built for agencies worldwide.
      </footer>
    </div>
  )
}
