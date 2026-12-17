import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'
import { validateEnv } from '@/env'
import { CookieConsent } from '@/components/ui/cookie-consent'
import { VisitorTracker } from '@/components/visitor-tracker'

// Validate required environment variables at server startup.
// This runs once on the first server request and throws clearly if anything is misconfigured.
validateEnv()

// Plus Jakarta Sans is a variable font: omitting `weight` ships a single file covering every weight.
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  title: {
    default: 'Aureon — Receivables, made more manageable',
    template: '%s | Aureon'
  },
  description: 'Track outstanding invoices, spot overdue balances, and prepare thoughtful payment follow-ups. Every message stays under your control.',
  keywords: [
    'invoice tracking for service businesses',
    'invoice monitoring software',
    'overdue invoice detection',
    'payment risk management',
    'accounts receivable software',
    'receivables management',
    'automated payment reminder',
    'small business cash flow'
  ],
  authors: [{ name: 'Aureon Team' }],
  creator: 'Aureon',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://aureon.ai'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://aureon.ai',
    title: 'Aureon — Receivables, made more manageable',
    description: 'Know where your money is. Track outstanding invoices, identify payment risks, and take the right action before overdue payments become a bigger problem.',
    siteName: 'Aureon',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aureon — Receivables, made more manageable',
    description: 'Know where your money is. AI-powered invoice monitoring and payment risk detection for service businesses.',
    creator: '@aureon_ai',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${plusJakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans text-foreground selection:bg-primary/20 selection:text-primary">
        <Providers>
          {children}
          <CookieConsent />
          <VisitorTracker />
        </Providers>
      </body>
    </html>
  )
}
