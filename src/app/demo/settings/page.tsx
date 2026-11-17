import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Settings, Building2, Plug, Bell, Shield, ArrowRight } from 'lucide-react'
import Link from 'next/link'

export default function DemoSettingsPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your workspace, integrations, and notifications.</p>
      </div>

      {/* Org Settings */}
      <Card className="border-border/60">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" /> Organization
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'Organization Name', value: 'Acme Agency (Demo)' },
              { label: 'Industry', value: 'Digital Agency' },
              { label: 'Plan', value: 'Enterprise' },
              { label: 'Currency', value: 'USD' },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium mt-0.5">{value}</p>
              </div>
            ))}
          </div>
          <Button size="sm" variant="outline" className="pointer-events-none">Save Changes</Button>
        </CardContent>
      </Card>

      {/* Integrations */}
      <Card className="border-border/60">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base flex items-center gap-2">
            <Plug className="h-4 w-4 text-primary" /> Integrations
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
            <div>
              <p className="text-sm font-medium">QuickBooks Online</p>
              <p className="text-xs text-muted-foreground">Last synced: Today at 7:02 AM · 22 invoices</p>
            </div>
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 border text-[10px]">Connected</Badge>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-card/50">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Xero</p>
              <p className="text-xs text-muted-foreground">Not connected</p>
            </div>
            <Button size="sm" variant="outline" className="text-xs pointer-events-none">Connect</Button>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card className="border-border/60">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" /> Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          {[
            { label: 'Daily Brief email', enabled: true },
            { label: 'New approval draft ready', enabled: true },
            { label: 'Invoice marked overdue', enabled: true },
            { label: 'Weekly cash flow summary', enabled: false },
          ].map(({ label, enabled }) => (
            <div key={label} className="flex items-center justify-between py-2">
              <span className="text-sm">{label}</span>
              <Badge variant="outline" className={`text-[10px] ${enabled ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'text-muted-foreground'}`}>
                {enabled ? 'On' : 'Off'}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* CTA */}
      <div className="p-6 rounded-xl border border-primary/20 bg-primary/5 text-center space-y-3">
        <p className="text-sm font-semibold">This is a demo workspace.</p>
        <p className="text-xs text-muted-foreground">Sign up to configure your real organization, connect your accounting software, and deploy Nova.</p>
        <Link href="/login">
          <Button size="sm" className="gap-1.5">
            Get Started Free <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </div>
  )
}
