import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'

export const metadata = {
  title: 'Terms of Service | Aureon',
  description: 'The terms governing your use of the Aureon platform.',
}

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto py-10 sm:py-16 px-4 sm:px-6 space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2 break-words">Terms of Service</h1>
        <p className="text-muted-foreground text-sm">Effective date: September 1, 2026</p>
      </div>

      <Card className="border-border/60">
        <CardHeader><CardTitle>1. Acceptance of Terms</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>By creating an account and using Aureon, you agree to be bound by these Terms of Service. If you do not agree, please do not use the service.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>2. Description of Service</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon is an AI-powered financial operations platform designed to help freelancers and agencies manage outstanding invoices, identify cash-flow risks, and automate professional follow-up communications.</p>
          <p>The first email for a recurring invoice series requires explicit human review and approval. After that first email is successfully approved and sent, later invoices in the same series may be emailed automatically to the same saved recipient. Other AI-generated communications require human approval before sending.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>3. User Responsibilities</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>You are responsible for ensuring any communications sent using Aureon comply with applicable laws, including anti-spam regulations (CAN-SPAM, GDPR).</p>
          <p>You must not use Aureon to send harassing, abusive, or unlawful communications.</p>
          <p>You are responsible for maintaining the security of your account credentials.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>4. AI-Generated Content Disclaimer</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Aureon uses large language models to generate email drafts and financial insights. AI-generated content may contain errors or inaccuracies. You are solely responsible for reviewing and approving all content before it is sent to your clients.</p>
          <p>Aureon does not provide legal, financial, or accounting advice. The platform is a tool to assist with operational tasks, not a substitute for professional advisors.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>5. Limitation of Liability</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>To the maximum extent permitted by law, Aureon shall not be liable for any indirect, incidental, special, or consequential damages arising out of your use of the service, including but not limited to lost revenue, lost clients, or failed invoice recovery.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>6. Modifications</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>We reserve the right to modify these terms at any time. Continued use of the service after changes constitutes your acceptance of the new terms. We will make reasonable efforts to notify users of significant changes.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>7. Contact</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>Questions about these terms? Contact us at <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.</p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground pt-4">
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
                <Link href="/eula" className="hover:underline">EULA</Link>
                <Link href="/security" className="hover:underline">Security</Link>
                <Link href="/" className="hover:underline">Home</Link>
      </div>
    </div>
  )
}
