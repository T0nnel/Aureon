import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata = {
  title: 'QuickBooks disconnected | Aureon',
  description: 'Aureon no longer has access to your QuickBooks company.',
  robots: { index: false },
}

// Intuit sends customers here after they disconnect Aureon from QuickBooks (the app's "Disconnect URL").
export default function QuickBooksDisconnectedPage() {
  return (
    <div className="max-w-xl mx-auto py-12 sm:py-20 px-4">
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle>Aureon is disconnected from QuickBooks</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-3">
          <p>Aureon&apos;s access to your QuickBooks company has been removed, and we will not sync or write to it any more.</p>
          <p>The invoices and customers already imported stay in your Aureon workspace. To remove them, or to ask us to delete your data, email{' '}
            <a href="mailto:aureonservices@outlook.com" className="text-primary hover:underline">aureonservices@outlook.com</a>.</p>
          <p>Changed your mind? Sign in and use <strong>Settings &gt; Integrations &gt; Reconnect QuickBooks</strong>.</p>
          <div className="pt-2 flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/dashboard/settings" className="text-primary hover:underline">Go to Integrations</Link>
            <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
