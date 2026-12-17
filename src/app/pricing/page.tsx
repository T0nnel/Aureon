import Link from 'next/link'
import { CheckCircle2, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { DynamicBackground } from '@/components/landing/dynamic-background'
import { BackButton } from '@/components/ui/back-button'
import { getOrganizationId } from '@/utils/auth'
import { formatCurrency } from '@/lib/currency'
import { getProPrice, isCheckoutConfigured, isQuickBooksLive, SALES_EMAIL } from '@/lib/launch-flags'

export default async function PricingPage({
  searchParams,
}: {
  searchParams?: Promise<{ billing?: string }>
}) {
  const params = (await searchParams) ?? {}
  const checkoutReady = isCheckoutConfigured()
  const quickBooksLive = isQuickBooksLive()
  const upgradeMailto = `mailto:${SALES_EMAIL}?subject=${encodeURIComponent('Aureon Pro upgrade')}`
  const orgId = await getOrganizationId()
  const isLoggedIn = !!orgId
  const starterCheckoutUrl = process.env.NEXT_PUBLIC_STARTER_CHECKOUT_URL
  const { currency: baseCurrency, major: baseMajor } = getProPrice()

  return (
    <div className="min-h-dvh bg-background flex flex-col text-foreground selection:bg-primary/20 selection:text-primary relative overflow-hidden">
      <DynamicBackground />
      <BackButton />
      
      <main className="flex-1 relative z-10">
        <div className="max-w-7xl mx-auto px-4 pb-16 pt-20 sm:px-6 sm:py-16 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-16">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl mb-4">
              Start with a 14-day free trial.
            </h1>
            <p className="text-base sm:text-xl text-muted-foreground">
              Experience Aureon&apos;s Starter features. No credit card required.
            </p>
          </div>

          {params.billing === 'error' && (
            <div className="max-w-3xl mx-auto mb-10 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-foreground">
              We couldn&apos;t start or confirm your payment. You have not been charged twice. Please try again, or email{' '}
              <a className="font-semibold underline" href={upgradeMailto}>{SALES_EMAIL}</a>{' '}
              and we will sort it out right away.
            </div>
          )}
          {(params.billing === 'unavailable' || !checkoutReady) && (
            <div className="max-w-3xl mx-auto mb-10 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
              Online checkout is being switched on. To upgrade to Pro today, email{' '}
              <a className="font-semibold underline" href={upgradeMailto}>{SALES_EMAIL}</a>{' '}
              and we will set you up the same day.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 max-w-6xl mx-auto items-stretch">
            {/* Starter Plan */}
            <Card className="group flex flex-col relative border-border/50 bg-background/50 backdrop-blur-xl h-full lg:mt-6 hover:shadow-xl transition-all duration-500 md:hover:-translate-y-1 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              <CardHeader>
                <CardTitle className="text-2xl font-bold">STARTER</CardTitle>
                <CardDescription>Essential visibility.</CardDescription>
                <div className="mt-4 flex items-baseline text-5xl font-extrabold">
                  $19
                  <span className="ml-1 text-xl font-medium text-muted-foreground">/month</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground font-medium">
                  Know where your money is and what needs attention.
                </p>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-4">
                  {[
                    quickBooksLive ? 'QuickBooks Online integration only' : 'QuickBooks Online integration only (coming soon)',
                    'Cash flow dashboard',
                    'Client payment health tracking',
                    'Manual invoice tracking',
                    'CSV invoice import',
                    'Payment promise tracking',
                    'Basic Nova recommendations',
                    'Approval queue',
                  ].map((feature) => (
                    <li key={feature} className="flex items-start">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mr-3 mt-0.5" />
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="mt-auto">
                <Link
                  href={
                    isLoggedIn
                      ? (starterCheckoutUrl ? `/checkout?plan=starter` : '/dashboard')
                      : '/login?tab=signup'
                  }
                  className="w-full relative z-10"
                >
                  <Button variant="outline" className="w-full h-11 text-base hover:scale-[1.02] hover:bg-primary/5 hover:text-primary hover:border-primary/20 transition-all duration-300">
                    {isLoggedIn
                      ? starterCheckoutUrl ? 'Upgrade to Starter' : 'Go to Dashboard'
                      : 'Start Free Trial'}
                  </Button>
                </Link>
              </CardFooter>
            </Card>

            {/* Pro Plan */}
            <Card className="order-first md:order-none group flex flex-col relative border-primary/50 bg-background/50 shadow-lg shadow-primary/10 h-full hover:shadow-2xl hover:shadow-primary/20 transition-all duration-500 md:hover:-translate-y-2 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              <CardHeader>
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <CardTitle className="text-2xl font-bold">PRO</CardTitle>
                    <CardDescription>Automate your cash flow.</CardDescription>
                  </div>
                  <span className="bg-primary text-primary-foreground text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-sm shrink-0">
                    Most Popular
                  </span>
                </div>
                <div>
                  <div className="mt-4 flex items-baseline text-5xl font-extrabold">
                    $49
                    <span className="ml-1 text-xl font-medium text-muted-foreground">/month</span>
                  </div>
                  {baseCurrency !== 'USD' && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Billed as {formatCurrency(baseMajor, baseCurrency)}/mo at checkout
                    </p>
                  )}
                </div>
                <p className="mt-2 text-sm text-muted-foreground font-medium">
                  Connect your financial data and let Aureon continuously monitor what needs attention.
                </p>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-4">
                  <li className="flex items-start">
                    <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mr-3 mt-0.5" />
                    <span className="font-semibold text-foreground">Everything in Starter, plus:</span>
                  </li>
                  {[
                    quickBooksLive ? 'QuickBooks & all other invoicing software' : 'QuickBooks (coming soon) & all other invoicing software',
                    'Automatic Syncing',
                    'Daily Nova Monitoring',
                    'Automated overdue detection',
                    'Advanced AI recommendations',
                    'Unlimited Approval Queue actions',
                    'Recurring Invoice Automation',
                  ].map((feature) => (
                    <li key={feature} className="flex items-start">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mr-3 mt-0.5" />
                      <span className="text-muted-foreground font-medium">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="mt-auto">
                <Link
                  href={!checkoutReady ? upgradeMailto : isLoggedIn ? '/checkout' : '/login?tab=signup'}
                  className="w-full relative z-10"
                >
                  <Button className="w-full h-11 text-base group/btn hover:scale-[1.02] bg-gradient-to-r from-primary to-primary/80 hover:from-primary hover:to-primary shadow-md hover:shadow-primary/25 transition-all duration-300 border-0">
                    {checkoutReady ? 'Start with Pro' : 'Request Pro access'}
                    <ArrowRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>

            {/* Enterprise Plan */}
            <Card className="group flex flex-col relative border-border/50 bg-background/50 backdrop-blur-xl h-full lg:mt-6 hover:shadow-xl transition-all duration-500 md:hover:-translate-y-1 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              <CardHeader>
                <CardTitle className="text-2xl font-bold">ENTERPRISE</CardTitle>
                <CardDescription>Built for growing finance teams.</CardDescription>
                <div className="mt-4 flex items-baseline text-4xl sm:text-5xl font-extrabold">
                  <span className="text-2xl sm:text-3xl font-medium text-muted-foreground mr-2">From</span>
                  $199
                  <span className="ml-1 text-xl font-medium text-muted-foreground">/mo</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground font-medium">
                  Advanced controls, intelligence, and flexibility for businesses that need more.
                </p>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-4">
                  <li className="flex items-start">
                    <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mr-3 mt-0.5" />
                    <span className="font-semibold text-foreground">Everything in Pro, plus:</span>
                  </li>
                  {[
                    'Multiple team members',
                    'Custom AI rules & policies',
                    'White-labeled emails',
                    'Advanced roles & permissions',
                    'Priority support',
                  ].map((feature) => (
                    <li key={feature} className="flex items-start">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mr-3 mt-0.5" />
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="mt-auto">
                <Link href="mailto:aureonservices@outlook.com?subject=Aureon%20Enterprise%20enquiry" className="w-full">
                  <Button variant="outline" className="w-full h-11 text-base hover:scale-[1.02] hover:bg-primary/5 hover:text-primary hover:border-primary/20 transition-all duration-300">
                    Contact Us
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
