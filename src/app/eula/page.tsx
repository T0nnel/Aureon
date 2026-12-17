import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'

export const metadata = {
  title: 'End-User License Agreement | Aureon',
  description: 'The license terms for using the Aureon software and service.',
}

export default function EulaPage() {
  return (
    <div className="max-w-3xl mx-auto py-10 sm:py-16 px-4 sm:px-6 space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2 break-words">End-User License Agreement</h1>
        <p className="text-muted-foreground text-sm">Effective date: December 4, 2026</p>
      </div>

      <Card className="border-border/60">
        <CardHeader><CardTitle>1. Agreement</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>This End-User License Agreement (&quot;EULA&quot;) is a binding agreement between you (the individual or organization using Aureon) and Aureon (&quot;we&quot;, &quot;us&quot;). It governs your use of the Aureon web application, its APIs, and any related software and documentation (together, the &quot;Service&quot;).</p>
          <p>By creating an account, connecting a third-party service, or otherwise using the Service, you accept this EULA together with our <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link> and <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>. If you are accepting on behalf of an organization, you confirm you have authority to bind it. If you do not agree, do not use the Service.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>2. License Grant</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Subject to this EULA and payment of applicable fees, we grant you a limited, non-exclusive, non-transferable, non-sublicensable, revocable license to access and use the Service for your internal business purposes, for the duration of your subscription or trial.</p>
          <p>The Service is licensed, not sold. We and our licensors retain all rights, title, and interest in the Service, including all software, designs, models, and documentation.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>3. Restrictions</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>You agree not to, and not to allow others to:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>copy, modify, translate, or create derivative works of the Service;</li>
            <li>reverse engineer, decompile, or attempt to extract the source code of the Service, except where law permits despite this restriction;</li>
            <li>resell, rent, lease, or provide the Service to third parties as a competing product;</li>
            <li>circumvent usage limits, plan limits, or security controls, or probe or scan the Service for vulnerabilities without our written permission;</li>
            <li>use the Service to send unlawful, harassing, deceptive, or unsolicited bulk communications, or to violate anyone&apos;s rights;</li>
            <li>upload malicious code or interfere with the operation of the Service.</li>
          </ul>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>4. Your Data</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>You keep ownership of the invoices, client details, and other content you submit or connect (&quot;Your Data&quot;). You grant us a limited license to host, process, and display Your Data solely to provide and improve the Service as described in our Privacy Policy.</p>
          <p>You are responsible for the accuracy and lawfulness of Your Data, for having the right to share your clients&apos; information with us, and for the communications you approve and send through the Service.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>5. Third-Party Services</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>The Service can connect to third-party services such as Intuit QuickBooks, and relies on providers such as Supabase, Paystack, and email and AI providers. Your use of those services is subject to their own terms. When you connect QuickBooks you authorize us to access the data you permit in order to provide the Service; you can revoke that access at any time from the Service or from your Intuit account.</p>
          <p>We are not responsible for third-party services, their availability, or changes they make.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>6. AI-Generated Content</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>The Service uses AI to draft messages and surface insights. Output may be inaccurate or incomplete. You must review content before it is sent, and you remain responsible for it. The Service does not provide legal, tax, accounting, or financial advice.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>7. Trial, Fees, and Cancellation</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>New accounts may receive a free trial without a payment card. Paid plans are billed in advance on a recurring monthly basis at the price shown on our pricing page when you subscribe. Payments are processed by Paystack; we do not store your full card details.</p>
          <p>You can cancel at any time by contacting us at the address below. Cancellation stops future renewals, and you keep access until the end of the period you have paid for. Fees already paid are non-refundable except where required by law or where we agree otherwise in writing.</p>
          <p>If a payment fails, we may suspend or downgrade your account after a short grace period. We may change prices with reasonable notice; changes apply from your next renewal.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>8. Term and Termination</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>This EULA lasts while you use the Service. We may suspend or terminate your access if you breach this EULA, fail to pay, or use the Service in a way that risks harm to us or others. You may stop using the Service at any time. On termination your license ends; you may request an export or deletion of Your Data by contacting us, subject to the Privacy Policy.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>9. Disclaimer of Warranties</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>To the fullest extent permitted by law, the Service is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, non-infringement, and uninterrupted or error-free operation. We do not guarantee that using the Service will recover any invoice or improve your cash flow.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>10. Limitation of Liability</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>To the fullest extent permitted by law, we are not liable for indirect, incidental, special, consequential, or punitive damages, or for lost profits, revenue, data, or goodwill. Our total liability for all claims relating to the Service is limited to the amount you paid us for the Service in the three months before the event giving rise to the claim. Nothing in this EULA limits liability that cannot be limited by law.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>11. Governing Law and Changes</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>This EULA is governed by the laws of Kenya, and the courts of Kenya have jurisdiction, unless mandatory consumer law where you live requires otherwise. We may update this EULA; the effective date above shows the latest version, and continued use after an update means you accept it.</p>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader><CardTitle>12. Contact</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>Questions about this EULA? Contact us at <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.</p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground pt-4">
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
                <Link href="/terms" className="hover:underline">Terms of Service</Link>
                <Link href="/security" className="hover:underline">Security</Link>
                <Link href="/" className="hover:underline">Home</Link>
      </div>
    </div>
  )
}
