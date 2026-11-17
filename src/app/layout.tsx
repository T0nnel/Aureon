import type { Metadata } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'
import { validateEnv } from '@/env'
import { CookieConsent } from '@/components/ui/cookie-consent'

// Validate required environment variables at server startup.
// This runs once on the first server request and throws clearly if anything is misconfigured.
validateEnv()

const plusJakarta = Plus_Jakarta_Sans({ 
  subsets: ['latin'], 
  variable: '--font-sans',
  weight: ['300', '400', '500', '600', '700', '800']
})

export const metadata: Metadata = {
  title: {
    default: 'Aureon — Your AI Cash Flow Assistant',
    template: '%s | Aureon'
  },
  description: 'Know where your money is. Aureon monitors invoices, identifies payment risks, tracks outstanding cash, and tells you exactly what needs your attention.',
  keywords: [
    'AI cash flow assistant',
    'invoice monitoring software',
    'overdue invoice detection',
    'payment risk management',
    'accounts receivable AI',
    'AI finance assistant',
    'automated payment reminder',
    'small business cash flow'
  ],
  authors: [{ name: 'Aureon Team' }],
  creator: 'Aureon',
  metadataBase: new URL('https://aureon.ai'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://aureon.ai',
    title: 'Aureon — Your AI Cash Flow Assistant',
    description: 'Know where your money is. Track outstanding invoices, identify payment risks, and take the right action before overdue payments become a bigger problem.',
    siteName: 'Aureon',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aureon — Your AI Cash Flow Assistant',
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
        </Providers>
      </body>
    </html>
  )
}
