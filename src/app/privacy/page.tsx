import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'

export const metadata = {
  title: 'Privacy Policy | Aureon',
  description: 'How Aureon collects, uses, and protects your data.',
}

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto py-16 px-4 space-y-8">
      <div>
        <h1 className="text-4xl font-bold tracking-tight mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm">Effective date: September 1, 2026</p>
      </div>

      <Card className="border-border/60">
        <CardHeader><CardTitle>1. What We Collect</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon collects information you provide directly, including your name, business email address, and organization details when you create an account.</p>
          <p>When you connect third-party services (such as QuickBooks), we collect and securely store the OAuth tokens required to retrieve your financial data on your behalf. We do not store your QuickBooks credentials.</p>
          <p>We may collect usage data such as page views and feature interactions to improve the product experience.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>2. How We Use Your Data</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>We use your data solely to provide the Aureon service, including syncing your financial data, generating AI-powered insights through Nova, and sending follow-up communications you explicitly approve.</p>
          <p>We never sell or rent your data to third parties for marketing purposes.</p>
          <p>We may use aggregated, anonymized data to improve our AI models and product features.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>3. Data Isolation</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon uses a multi-tenant architecture. Each organization&apos;s data is logically isolated. We enforce strict access controls at the application level to ensure your invoice, client, and financial data is never accessible to other users or organizations.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>4. Data Retention</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>We retain your data for as long as your account is active. You may request deletion of your account and associated data at any time by contacting support.</p>
          <p>Aureon does not currently have a verified managed backup-retention period. Please contact support for current recovery information and maintain your own copies of important records.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>5. Third-Party Services</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon integrates with the following third-party services: Supabase (database and authentication), Resend (email delivery), Intuit QuickBooks (financial data sync), and OpenAI and Nova AI (AI language models).</p>
          <p>These providers have their own privacy policies and are responsible for their own data handling practices.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>6. Contact Us</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>If you have questions about this policy, please contact us at <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.</p>
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground text-center pt-4">
        <Link href="/terms" className="hover:underline">Terms of Service</Link>
        {' · '}
        <Link href="/security" className="hover:underline">Security</Link>
        {' · '}
        <Link href="/" className="hover:underline">Home</Link>
      </div>
    </div>
  )
}
