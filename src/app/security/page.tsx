import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ShieldCheck, Lock, Database, Users, Eye, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'

export const metadata = {
  title: 'Security | Aureon',
  description: 'How Aureon protects your financial data and your clients.',
}

const securityItems = [
  {
    icon: Lock,
    title: 'Authentication & Session Management',
    description: 'All accounts are authenticated via Supabase Auth, which provides industry-standard JWT-based sessions, OAuth login, and secure password hashing. Sessions are validated on every server request.'
  },
  {
    icon: Database,
    title: 'Data Isolation & Multi-Tenancy',
    description: 'Aureon uses a strict application-layer multi-tenancy model. Every database query is scoped to the authenticated organization. No user can access another organization\'s clients, invoices, or approvals — even through direct API calls.'
  },
  {
    icon: ShieldCheck,
    title: 'Encryption at Rest',
    description: 'QuickBooks OAuth access and refresh tokens are encrypted using AES-256-GCM before being stored in the database. The encryption key is a server-side environment secret that is never exposed to the client.'
  },
  {
    icon: Eye,
    title: 'Human-in-the-Loop AI',
    description: 'Aureon\'s Nova AI generates email drafts and recommendations. The first email for a recurring invoice series requires human review and approval. After a real approved first send, later invoices in that same series may be emailed automatically to the same saved recipient. Other proposed communications still require human approval.'
  },
  {
    icon: Users,
    title: 'Role-Based Access Control',
    description: 'Team members are assigned roles (Owner, Admin, Finance Manager, Member, Viewer). Sensitive operations — such as modifying AI rules, inviting users, or changing the subscription plan — are restricted to Owner and Admin roles and are validated server-side.'
  },
  {
    icon: CheckCircle2,
    title: 'Webhook Integrity Verification',
    description: 'Inbound webhooks from QuickBooks are verified using HMAC-SHA256 signature validation against your Intuit client secret. Payloads that fail signature verification are rejected immediately, preventing spoofed webhook attacks.'
  }
]

export default function SecurityPage() {
  return (
    <div className="max-w-3xl mx-auto py-10 sm:py-16 px-4 sm:px-6 space-y-6 sm:space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold rounded-full mb-4 border border-emerald-500/20">
          <ShieldCheck className="h-3.5 w-3.5" />
          Security Overview
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2 break-words">Security at Aureon</h1>
        <p className="text-muted-foreground">
          Aureon is designed with security and data integrity as first-class priorities. This page describes the key technical measures we take to protect your financial data.
        </p>
      </div>

      <div className="grid gap-4">
        {securityItems.map((item) => (
          <Card key={item.title} className="border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <item.icon className="h-4 w-4 text-primary" />
                {item.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{item.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Responsible Disclosure</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            If you discover a security vulnerability, please report it responsibly to{' '}
            <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.
            We will respond within 72 hours and work with you to resolve the issue promptly.
            We ask that you do not publicly disclose vulnerabilities until they have been addressed.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground pt-4">
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
                <Link href="/terms" className="hover:underline">Terms of Service</Link>
                <Link href="/eula" className="hover:underline">EULA</Link>
                <Link href="/" className="hover:underline">Home</Link>
      </div>
    </div>
  )
}
