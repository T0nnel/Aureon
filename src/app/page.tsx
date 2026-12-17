import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Check, CircleDollarSign, FileSpreadsheet, FileText, ShieldCheck, Users, WalletCards } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Menu } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { InvoiceEmailGenerator } from '@/components/landing/invoice-email-generator'
import { AgencyOperationsCalculator } from '@/components/landing/roi-calculator'
import { RequestDemoButton, RequestDemoForm } from '@/components/landing/request-demo-modal'
import { isQuickBooksLive } from '@/lib/launch-flags'
import { createClient } from '@/utils/supabase/server'

const getSteps = () => [
  { number: '01', title: 'Bring in your receivables', description: isQuickBooksLive() ? 'Connect QuickBooks or upload a spreadsheet. Add a single invoice whenever you need to.' : 'Upload a spreadsheet or add invoices one at a time. Takes minutes, no integration needed.' },
  { number: '02', title: 'See what needs attention', description: 'Keep upcoming due dates, overdue balances, and client payment patterns in one place.' },
  { number: '03', title: 'Follow up on your terms', description: 'Review a suggested reminder, make it yours, and approve it before anything is sent.' },
]

const benefits = [
  { icon: WalletCards, title: 'A clear view of cash owed', description: 'See what is outstanding, what is late, and what is likely to arrive—without piecing it together from a spreadsheet.' },
  { icon: FileText, title: 'A more considered follow-up', description: 'Draft client-ready reminders with the right invoice details and tone. Edit every word before approval.' },
  { icon: ShieldCheck, title: 'You remain in control', description: 'No email goes out on its own. Approve, revise, or leave a recommendation in the queue.' },
]

function InvoicePreview() {
  return <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xl shadow-foreground/[0.06]">
    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
      <div><p className="text-sm font-semibold">Receivables overview</p><p className="mt-0.5 text-xs text-muted-foreground">Northstar Studio · Example data</p></div>
      <span className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground">This month</span>
    </div>
    <div className="grid grid-cols-3 divide-x divide-border border-b border-border [&>div]:p-3 sm:[&>div]:p-4">
      <div><p className="text-[11px] text-muted-foreground">Outstanding</p><p className="mt-1 text-base sm:text-lg font-semibold tabular-nums">$18,450</p></div>
      <div><p className="text-[11px] text-muted-foreground">Overdue</p><p className="mt-1 text-base sm:text-lg font-semibold tabular-nums text-amber-700">$3,200</p></div>
      <div><p className="text-[11px] text-muted-foreground">Collected</p><p className="mt-1 text-base sm:text-lg font-semibold tabular-nums">$24,800</p></div>
    </div>
    <div className="p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between"><p className="text-xs font-medium">Needs a follow-up</p><span className="text-[11px] text-muted-foreground">2 invoices</span></div>
      <div className="divide-y divide-border rounded-lg border border-border">
        <div className="flex items-center justify-between gap-3 p-3.5">
          <div className="min-w-0"><p className="truncate text-sm font-medium">INV-1048 <span className="font-normal text-muted-foreground">· Meridian Co.</span></p><p className="mt-1 text-xs text-muted-foreground">Due 8 days ago</p></div>
          <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">$2,400</p><span className="mt-1 inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Overdue</span></div>
        </div>
        <div className="flex items-center justify-between gap-3 p-3.5">
          <div className="min-w-0"><p className="truncate text-sm font-medium">INV-1039 <span className="font-normal text-muted-foreground">· Fieldwork Labs</span></p><p className="mt-1 text-xs text-muted-foreground">Due 12 days ago</p></div>
          <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">$800</p><span className="mt-1 inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Overdue</span></div>
        </div>
      </div>
      <div className="mt-4 flex items-start gap-3 rounded-lg bg-muted/50 p-3.5">
        <div className="shrink-0 rounded-md bg-background p-1.5 text-primary"><FileSpreadsheet className="h-4 w-4" /></div>
        <div className="min-w-0"><p className="text-xs font-semibold">A reminder is ready for your review</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Check the draft, adjust the tone, then decide whether to send it.</p></div>
        <span className="ml-auto mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Awaiting your review" />
      </div>
    </div>
  </div>
}

export default async function LandingPage() {
  let isLoggedIn = false
  try {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()
    isLoggedIn = !!session?.user
  } catch {
    isLoggedIn = false
  }

  return <div className="min-h-dvh bg-background text-foreground selection:bg-primary/15 selection:text-primary">
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Aureon home" className="shrink-0"><Image src="/aureon-logo.png" alt="Aureon" width={455} height={112} priority className="h-5 sm:h-6 w-auto object-contain object-left" /></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <Link href="#product" className="transition-colors hover:text-foreground">Product</Link>
          <Link href="#how-it-works" className="transition-colors hover:text-foreground">How it works</Link>
          <Link href="#tools" className="transition-colors hover:text-foreground">Free tools</Link>
          <Link href="#request-demo" className="transition-colors hover:text-foreground">Request demo</Link>
          <Link href="/pricing" className="transition-colors hover:text-foreground">Pricing</Link>
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <RequestDemoButton label="Request demo" variant="outline" size="sm" className="hidden sm:inline-flex" />
          {isLoggedIn ? (
            <Link href="/dashboard"><Button size="sm">Dashboard <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button></Link>
          ) : (
            <>
              <Link href="/login?tab=signin" className="hidden sm:inline-flex"><Button variant="ghost" size="sm">Sign in</Button></Link>
              <Link href="/login?tab=signup"><Button size="sm">Start free <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button></Link>
            </>
          )}
          <details className="group relative md:hidden">
            <summary aria-label="Open menu" className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"><Menu className="h-5 w-5" /></summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-full z-50 mt-3 w-56 overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-xl">
              {[['#product', 'Product'], ['#how-it-works', 'How it works'], ['#tools', 'Free tools'], ['#request-demo', 'Request demo'], ['/pricing', 'Pricing']].map(([href, label]) => <Link key={href} href={href} className="block rounded-lg px-3 py-3 text-sm text-foreground hover:bg-muted">{label}</Link>)}
              {!isLoggedIn && <Link href="/login?tab=signin" className="block rounded-lg border-t border-border px-3 py-3 text-sm text-foreground hover:bg-muted">Sign in</Link>}
            </nav>
          </details>
        </div>
      </div>
    </header>

    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16 lg:px-8 lg:py-24">
        <div>
          <div className="mb-5 flex items-center gap-2 text-xs font-medium text-muted-foreground"><span className="h-px w-6 bg-primary" />RECEIVABLES FOR SERVICE BUSINESSES</div>
          <h1 className="max-w-xl text-[2rem] font-semibold leading-[1.15] tracking-tight min-[400px]:text-4xl sm:text-5xl lg:text-[3.55rem]">Spend less time chasing invoices.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">Aureon brings your outstanding invoices into one clear view, flags what needs attention, and helps you follow up—without taking the decision out of your hands.</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {isLoggedIn ? (
              <Link href="/dashboard" className="sm:w-auto"><Button size="lg" className="w-full sm:w-auto">Go to Dashboard <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
            ) : (
              <Link href="/login?tab=signup" className="sm:w-auto"><Button size="lg" className="w-full sm:w-auto">Start your 14-day trial <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
            )}
            <RequestDemoButton label="Request a demo" size="lg" variant="outline" className="w-full sm:w-auto" />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-700" />No card required</span><span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-700" />You approve every email</span></div>
          <div className="mt-10 border-t border-border pt-5">
            <p className="text-xs font-medium text-foreground">Designed for small teams that invoice for their work</p>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">Independent consultants · Creative and digital agencies · Professional services</p>
          </div>
        </div>
        <div className="relative"><InvoicePreview /></div>
      </section>

      <section id="product" className="border-y border-border bg-muted/25">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">One calmer workflow</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Know what’s outstanding. Take the next step.</h2><p className="mt-4 text-sm leading-6 text-muted-foreground">Aureon makes receivables easier to see and follow through on—without another complicated automation builder.</p></div>
          <div className="mt-9 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
            {benefits.map(({ icon: Icon, title, description }) => <article key={title} className="bg-card p-6 sm:p-7">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-primary"><Icon className="h-4 w-4" /></div>
              <h3 className="mt-5 text-base font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">How it works</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">From invoice list to considered follow-up.</h2></div>
        <div className="mt-9 grid gap-7 md:grid-cols-3">
          {getSteps().map((step) => <article key={step.number} className="border-t border-border pt-4"><span className="font-mono text-xs text-muted-foreground">{step.number}</span><h3 className="mt-3 text-base font-semibold">{step.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p></article>)}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8">
          <div className="flex items-start gap-4"><div className="rounded-lg border border-border bg-card p-2.5 text-primary"><ShieldCheck className="h-5 w-5" /></div><div><h2 className="font-semibold">Built around human approval</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">Nova can draft a recommendation. You remain responsible for the message, the timing, and whether it is sent at all.</p></div></div>
          <Link href="/security" className="w-full sm:w-auto"><Button variant="outline" className="w-full sm:w-auto">How we handle security <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        </div>
      </section>

      <section id="tools" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Useful, even before you sign up</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Two free tools for the day-to-day.</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Try a client-friendly invoice reminder or estimate the hours your team spends on collections admin.</p></div>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-2"><InvoiceEmailGenerator /><AgencyOperationsCalculator /></div>
      </section>

      <section id="request-demo" className="border-t border-border bg-muted/25">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:px-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Request a demo</p>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Want a live walkthrough?</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Send us a quick note and we&apos;ll email you back to schedule a personalized demo tailored to your receivables workflow.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
            <RequestDemoForm submitLabel="Request demo" />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div><div className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4 text-primary" />Built for lean service teams</div><p className="mt-1 text-sm text-muted-foreground">Clear receivables, thoughtful follow-up, no black-box sending.</p></div>
          <Link href={isLoggedIn ? '/dashboard' : '/login?tab=signup'} className="w-full md:w-auto"><Button className="w-full md:w-auto">{isLoggedIn ? 'Open your dashboard' : 'Set up your workspace'} <CircleDollarSign className="ml-2 h-4 w-4" /></Button></Link>
        </div>
      </section>
    </main>

    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p>© {new Date().getFullYear()} Aureon. Receivables, made more manageable.</p>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-3"><Link href="/privacy" className="hover:text-foreground">Privacy</Link><Link href="/terms" className="hover:text-foreground">Terms</Link><Link href="/eula" className="hover:text-foreground">EULA</Link><Link href="/security" className="hover:text-foreground">Security</Link><Link href="/ai-invoice-follow-up" className="hover:text-foreground">Invoice reminder tool</Link></nav>
      </div>
    </footer>
  </div>
}
