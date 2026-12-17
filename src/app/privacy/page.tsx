import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'

export const metadata = {
  title: 'Privacy Policy | Aureon',
  description: 'How Aureon collects, uses, and protects your data.',
}

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto py-10 sm:py-16 px-4 sm:px-6 space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2 break-words">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm">Last updated: December 17, 2026</p>
      </div>

      <Card className="border-border/60">
        <CardHeader><CardTitle>1. What We Collect</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon collects information you provide directly, including your name, business email address, and organization details when you create an account.</p>
          <p>When you connect third-party services (such as QuickBooks), we collect and securely store the OAuth tokens required to retrieve your financial data on your behalf. We do not store your QuickBooks credentials.</p>
          <p>We collect information about your clients and invoices (names, email addresses, amounts, due dates) that you add, import, or sync, so that we can provide the service for you.</p>
          <p>When you subscribe, our payment processor Paystack collects your payment details. We receive confirmation of payment, a customer reference, and subscription status. We do not see or store your full card number.</p>
          <p>We may collect usage data such as page views and feature interactions to improve the product experience.</p>
          <p>On our public website (home, pricing, sign-in and legal pages) we run a simple, cookie-free visitor counter so we can see how many people visit and where they come from. For each page view we record the page visited, the website that referred you (host name only), your country, your device type (mobile, tablet or desktop), and an anonymous identifier. That identifier is a one-way hash of your IP address and browser details that changes every day, so it cannot be used to recognise you over time. We do not store your IP address or set tracking cookies for this purpose, we do not track you inside your workspace, and we delete these records after 180 days. We honour the Do Not Track and Global Privacy Control signals from your browser.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>2. How We Use Your Data</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>We use your data solely to provide the Aureon service, including syncing your financial data, generating AI-powered insights through Nova, and sending follow-up communications you explicitly approve.</p>
          <p>We never sell or rent your data to third parties for marketing purposes.</p>
          <p>Data we receive from QuickBooks is used only to provide the service to your organization. We do not use it to train AI models, we do not sell it, and we do not show it to anyone outside your organization. Our AI providers receive only what is needed to draft a message for you.</p>
          <p>If you enable Recurring Invoice Automation, Aureon creates invoices in your QuickBooks company on your behalf, and may delete unsent ones if you remove the schedule. Disconnecting QuickBooks revokes our access with Intuit and deletes the stored access tokens.</p>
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
          <p>Aureon uses the following types of service providers: Supabase (database and authentication), Render (application hosting), Paystack (payment processing), Google (Gmail SMTP) and Resend (email delivery), Intuit QuickBooks (financial data sync, when you connect it), and OpenAI and Nova AI (AI language models).</p>
          <p>These providers have their own privacy policies and are responsible for their own data handling practices.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>6. Your Rights and International Processing</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>You can ask us to access, correct, export, or delete your personal data, and to stop processing it where the law allows, including under Kenya&apos;s Data Protection Act, 2019 and other laws that apply to you. Email us and we will respond within a reasonable time.</p>
          <p>Our providers may process data on servers outside your country. We rely on providers that apply appropriate safeguards. If you add information about your own clients, you confirm you have a lawful basis to share it with us.</p>
          <p>You can disconnect QuickBooks at any time in Settings, which stops further syncing, and you can revoke access from your Intuit account.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>7. Contact Us</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>If you have questions about this policy, please contact us at <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.</p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground pt-4">
        <Link href="/terms" className="hover:underline">Terms of Service</Link>
                <Link href="/eula" className="hover:underline">EULA</Link>
                <Link href="/security" className="hover:underline">Security</Link>
                <Link href="/" className="hover:underline">Home</Link>
      </div>
    </div>
  )
}
