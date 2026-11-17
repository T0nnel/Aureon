import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ThemeToggle } from '@/components/theme-toggle'
import {
  Bot,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Clock,
  Zap,
  Lock,
  ChevronRight,
  FileText,
  Activity,
  Layers,
  Send
} from 'lucide-react'
import { InvoiceEmailGenerator } from '@/components/landing/invoice-email-generator'
import { AgencyOperationsCalculator } from '@/components/landing/roi-calculator'
import { DynamicBackground } from '@/components/landing/dynamic-background'

export default function LandingPage() {
  return (
    <div className="relative flex flex-col min-h-screen overflow-x-hidden text-foreground bg-background selection:bg-primary/20 selection:text-primary">
      <DynamicBackground />

      {/* Navigation */}
      <header className="relative z-50 sticky top-0 w-full bg-transparent">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <Image 
              src="/logo.png" 
              alt="Aureon Logo" 
              width={140} 
              height={140} 
              className="group-hover:scale-105 transition-transform object-contain"
              style={{ height: 'auto' }}
            />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <Link href="#features" className="hover:text-foreground transition-colors">
              Features
            </Link>
            <Link href="#tools" className="hover:text-foreground transition-colors">
              Free Tools
            </Link>
            <Link href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link href="/ai-invoice-follow-up" className="hover:text-foreground transition-colors">
              Invoice AI
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/demo">
              <Button variant="ghost" size="sm" className="text-xs sm:text-sm font-medium hidden sm:inline-flex">
                Try Demo
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-xs sm:text-sm font-medium">
                Sign In
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm" className="text-xs sm:text-sm font-medium shadow-sm shadow-primary/20 gap-1.5">
                <span>Start Free Trial</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col">
        {/* HERO SECTION */}
        <section className="relative pt-20 pb-16 sm:pt-28 sm:pb-24 px-4 sm:px-8 max-w-7xl mx-auto w-full text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-8 animate-in fade-in slide-in-from-bottom-3 duration-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Nova — Your AI Cash Flow Assistant</span>
            <ChevronRight className="h-3 w-3 opacity-60" />
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight max-w-5xl leading-[1.1] text-foreground">
            Stop Chasing
            <span className="bg-gradient-to-r from-primary via-primary/80 to-blue-400 bg-clip-text text-transparent">
              {' '}Payments.
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-base sm:text-xl text-muted-foreground leading-relaxed">
            Aureon keeps your business on top of every dollar you&apos;re owed. Monitor invoices, identify payment risks, understand client payment behavior, and let Nova tell you exactly what needs your attention.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto h-12 px-8 text-base font-semibold shadow-lg shadow-primary/25 gap-2">
                Start Free
              </Button>
            </Link>
            <Link href="/demo" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 px-8 text-base font-medium gap-2">
                <Zap className="h-4 w-4" />
                Explore Demo
              </Button>
            </Link>
          </div>

          <p className="mt-4 text-xs text-muted-foreground flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Human approval required for every action • No credit card required to start
          </p>

          {/* Interactive AI Cash Flow Dashboard Preview */}
          <div className="mt-14 w-full max-w-4xl rounded-2xl border border-border/80 bg-card/60 backdrop-blur-xl shadow-2xl p-4 sm:p-6 text-left relative overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm sm:text-base">Nova</span>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                      Active
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">AI Cash Flow Assistant • Monitoring Invoices</span>
                </div>
              </div>
              <Badge variant="secondary" className="text-xs font-mono">
                $4,200 Overdue · $7,500 Expected
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
              <div className="p-3 rounded-lg bg-muted/40 border border-border/40 text-xs">
                <span className="text-muted-foreground block">Outstanding</span>
                <span className="font-semibold text-foreground text-sm">$12,400</span>
              </div>
              <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/20 text-xs">
                <span className="text-muted-foreground block">Overdue</span>
                <span className="font-semibold text-red-500 text-sm">$4,200</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border/40 text-xs">
                <span className="text-muted-foreground block">Expected In</span>
                <span className="font-semibold text-emerald-500 text-sm">$7,500</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border/40 text-xs">
                <span className="text-muted-foreground block">Collected</span>
                <span className="font-semibold text-foreground text-sm">$9,800</span>
              </div>
            </div>
                       <div className="p-4 rounded-xl bg-background/80 border border-border/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-red-500">⚠ High Risk • ABC Agency</span>
                <Badge variant="outline" className="text-[10px] bg-red-500/10 text-red-500 border-red-500/20">21 days overdue</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Nova detected Invoice #1042 ($4,200) is significantly overdue. Client reliability score: 38/100.
              </p>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="text-xs h-8">Snooze</Button>
                <Link href="/login">
                  <Button size="sm" className="text-xs h-8 gap-1">
                    <Send className="h-3 w-3" />
                    Approve Follow-up
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* TARGET NICHE SOCIAL PROOF */}
        <section className="py-12 border-y border-border/40 bg-muted/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Built specifically for 2–50 person service businesses
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-sm font-medium text-foreground/80">
              <span className="px-4 py-2 rounded-lg bg-card/60 border border-border/50">Digital & Software Agencies</span>
              <span className="px-4 py-2 rounded-lg bg-card/60 border border-border/50">Marketing & SEO Consultancies</span>
              <span className="px-4 py-2 rounded-lg bg-card/60 border border-border/50">Recruitment & Staffing Firms</span>
              <span className="px-4 py-2 rounded-lg bg-card/60 border border-border/50">Remote Service Businesses</span>
            </div>
          </div>
        </section>

        {/* FREE TOOLS SECTION */}
        <section id="tools" className="py-20 px-4 sm:px-8 max-w-7xl mx-auto w-full space-y-16">
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
              <Sparkles className="h-3.5 w-3.5" />
              Free Interactive Tools
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Test Our AI Operations Engine For Free
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base">
              Try our free invoice reminder generator or calculate how much money repetitive admin is draining from your firm.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <InvoiceEmailGenerator />
            <AgencyOperationsCalculator />
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="py-20 px-4 sm:px-8 bg-muted/10 border-t border-border/40">
          <div className="max-w-7xl mx-auto space-y-16">
            <div className="text-center space-y-4 max-w-3xl mx-auto">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                How Hiring an AI Employee Works
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base">
                No complex automation builders or fragile zaps. Just select your AI employee and set their boundaries.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: '01',
                  title: 'Add Your Invoices',
                  desc: 'Import existing invoices via CSV or add them manually. Nova begins monitoring outstanding balances immediately.',
                },
                {
                  step: '02',
                  title: 'Nova Monitors Your Cash',
                  desc: 'Aureon tracks all upcoming due dates, detects overdue payments, and scores each client\'s payment reliability.',
                },
                {
                  step: '03',
                  title: 'Understand What\'s at Risk',
                  desc: 'Get a daily brief on your cash position: what\'s outstanding, what\'s overdue, and which clients need attention.',
                },
                {
                  step: '04',
                  title: 'Take Action',
                  desc: 'Review Nova\'s recommendations. Approve, edit, or snooze. You stay in control — Aureon never sends without permission.',
                },
              ].map((item, idx) => (
                <div key={idx} className="p-6 rounded-2xl border border-border/60 bg-card/40 relative space-y-3">
                  <span className="text-3xl font-extrabold text-primary/40 font-mono">{item.step}</span>
                  <h3 className="text-lg font-bold text-foreground">{item.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING SECTION */}
        <section id="pricing" className="py-20 px-4 sm:px-8 max-w-7xl mx-auto w-full space-y-16">
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
              Simple, Transparent Pricing
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Invest in AI Employees, Not More Payroll
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base">
              Start small, validate immediate cashflow recovery, and scale as your agency grows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Starter Plan */}
            <div className="rounded-2xl border border-border/70 bg-card/50 p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold">Starter</h3>
                  <p className="text-xs text-muted-foreground">For boutique agencies & small teams.</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold">$29</span>
                  <span className="text-xs text-muted-foreground">/month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    1 AI Employee (Nova Finance Assistant)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Up to 50 active invoices monitored
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    AI Payment Reminder follow-up generation
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Human-in-the-loop approval queue
                  </li>
                </ul>
              </div>
              <Link href="/login">
                <Button variant="outline" className="w-full">
                  Start with Starter
                </Button>
              </Link>
            </div>

            {/* Growth Plan (Featured) */}
            <div className="rounded-2xl border-2 border-primary bg-card p-8 flex flex-col justify-between space-y-6 relative shadow-xl shadow-primary/10">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 pl-8.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold tracking-wide">
                MOST POPULAR FOR <span className="pl-8">AGENCIES</span>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold">Growth</h3>
                  <p className="text-xs text-muted-foreground">For scaling agencies & consultancies.</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold">$99</span>
                  <span className="text-xs text-muted-foreground">/month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Nova Finance Assistant + Weekly Ops Reporter
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Unlimited invoices & clients
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Recurring Invoice Automation
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Multi-stage automated reminder schedules
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Executive aging analysis & client health scores
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Priority email support
                  </li>
                </ul>
              </div>
              <Link href="/login">
                <Button className="w-full shadow-md shadow-primary/20">
                  Deploy Growth Plan
                </Button>
              </Link>
            </div>

            {/* Business Plan */}
            <div className="rounded-2xl border border-border/70 bg-card/50 p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold">Business</h3>
                  <p className="text-xs text-muted-foreground">For multi-team service organizations.</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold">$249</span>
                  <span className="text-xs text-muted-foreground">/month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Multiple AI Employees (Finance + Sales + Ops)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Team workspace & unlimited users
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Recurring Invoice Automation
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Custom AI policy programming
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Advanced roles & permissions
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    White-labeled client communications
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Dedicated onboarding engineer
                  </li>
                </ul>
              </div>
              <Link href="/login">
                <Button variant="outline" className="w-full">
                  Deploy Business
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="py-20 px-4 sm:px-8 border-t border-border/40 bg-gradient-to-b from-card/30 to-background text-center">
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Ready to automate your agency operations?
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
              Set up your workspace in under 2 minutes and let Nova handle your receivables starting today.
            </p>
            <div className="pt-2">
              <Link href="/login">
                <Button size="lg" className="h-12 px-8 text-base font-semibold gap-2 shadow-lg shadow-primary/20">
                  Hire Your First AI Employee Now
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-border/40 py-12 px-4 sm:px-8 bg-card/20 text-xs text-muted-foreground">
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-8">
          <div className="space-y-3 col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2 font-bold text-sm text-foreground">
              <Image src="/logo.png" alt="Aureon Logo" width={80} height={80} className="object-contain" style={{ height: 'auto' }} />
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Your AI Cash Flow Assistant. Know where your money is, understand what needs your attention, and let Nova handle the follow-ups.
            </p>
          </div>

          <div className="space-y-2">
            <span className="font-semibold text-foreground block">Product</span>
            <ul className="space-y-1.5">
              <li><Link href="#features" className="hover:underline">Nova Finance Assistant</Link></li>
              <li><Link href="#how-it-works" className="hover:underline">Approval Engine</Link></li>
              <li><Link href="#pricing" className="hover:underline">Pricing</Link></li>
            </ul>
          </div>

          <div className="space-y-2">
            <span className="font-semibold text-foreground block">Solutions</span>
            <ul className="space-y-1.5">
              <li><Link href="/ai-invoice-follow-up" className="hover:underline">AI Invoice Follow-Ups</Link></li>
              <li><Link href="/ai-for-agencies" className="hover:underline">AI for Digital Agencies</Link></li>
              <li><Link href="#tools" className="hover:underline">Free Reminder Generator</Link></li>
              <li><Link href="#tools" className="hover:underline">Agency Loss Calculator</Link></li>
            </ul>
          </div>

          <div className="space-y-2">
            <span className="font-semibold text-foreground block">Company</span>
            <ul className="space-y-1.5">
              <li><Link href="/login" className="hover:underline">Sign In</Link></li>
              <li><Link href="/demo" className="hover:underline">Interactive Demo</Link></li>
              <li><Link href="/pricing" className="hover:underline">Pricing</Link></li>
              <li><Link href="/privacy" className="hover:underline">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:underline">Terms of Service</Link></li>
              <li><Link href="/security" className="hover:underline">Security</Link></li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-border/30 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Aureon Inc. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Built with Next.js, Supabase, and Drizzle ORM.
          </p>
        </div>
      </footer>
    </div>
  )
}
