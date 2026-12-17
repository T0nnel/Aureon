import { getOrganizationId } from '@/utils/auth'
import { db } from '@/db'
import { aiAgents, aiTasks } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Bot, CheckCircle2, Shield, Activity, Sparkles, Cpu, Clock, Zap, Lock } from 'lucide-react'

export default async function AgentsPage() {
  const orgId = await getOrganizationId()

  let agents: any[] = []
  let recentTasks: any[] = []

  if (orgId) {
    ;[agents, recentTasks] = await Promise.all([
      db.select().from(aiAgents).where(eq(aiAgents.organizationId, orgId)),
      db.select().from(aiTasks).where(eq(aiTasks.organizationId, orgId)).orderBy(desc(aiTasks.createdAt)).limit(10),
    ])
  }

  return (
    <div className="flex flex-col space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          AI Workforce
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your active AI employees, assign roles, monitor autonomous tasks, and configure boundaries.
        </p>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        {/* Nova Employee Card */}
        <Card className="lg:col-span-2 border-primary/30 bg-gradient-to-b from-card to-card/60 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 h-32 w-32 bg-primary/10 rounded-full blur-3xl -z-10" />
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shadow-inner">
                  <Bot className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-xl font-bold">Nova</CardTitle>
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
                      Active & Monitoring
                    </Badge>
                  </div>
                  <CardDescription className="text-sm font-medium text-foreground/80 mt-0.5">
                    AI Finance & Operations Assistant
                  </CardDescription>
                </div>
              </div>
              <Badge variant="secondary" className="gap-1.5 text-xs">
                <Shield className="h-3 w-3 text-primary" />
                Human Approval Required
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nova is deployed to monitor outstanding invoices, detect payment delays, draft personalized follow-ups, and summarize agency cashflow operations.
            </p>

            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                <span className="text-xs text-muted-foreground block">Response Tone</span>
                <span className="text-sm font-semibold mt-0.5 block">Professional & Firm</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                <span className="text-xs text-muted-foreground block">Scan Cadence</span>
                <span className="text-sm font-semibold mt-0.5 block">Continuous / On-demand</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                <span className="text-xs text-muted-foreground block">Safety Gate</span>
                <span className="text-sm font-semibold mt-0.5 block text-emerald-600 dark:text-emerald-400">Strict Human Approval</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                <span className="text-xs text-muted-foreground block">Tasks Executed</span>
                <span className="text-sm font-semibold mt-0.5 block">{recentTasks.length}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Connected Skills & Capabilities
              </h4>
              <div className="flex flex-wrap gap-2">
                {[
                  'Overdue Invoice Detection',
                  'Payment Follow-Up Email Generation',
                  'Client Aging Analysis',
                  'Payment Escalation Drafting',
                  'Cashflow Operation Reporting'
                ].map((skill, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-muted/60 text-xs font-medium text-foreground border border-border/40"
                  >
                    <CheckCircle2 className="h-3 w-3 text-primary" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Future AI Employees Roadmap */}
        <Card className="border-border/60 bg-muted/10 flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Available for Hire (Roadmap)
            </CardTitle>
            <CardDescription className="text-xs">
              Expand your AI operations workforce.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {[
              { name: 'Atlas', role: 'AI Sales & Lead Enrichment', locked: true },
              { name: 'Vera', role: 'AI Recruitment & Candidate Screening', locked: true },
              { name: 'Orion', role: 'AI Operations & Workflow Manager', locked: true },
            ].map((employee, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border/50 bg-background/50 text-xs"
              >
                <div>
                  <span className="font-semibold text-foreground">{employee.name}</span>
                  <p className="text-muted-foreground text-xs">{employee.role}</p>
                </div>
                <Badge variant="outline" className="gap-1 text-[10px] text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  Phase 4
                </Badge>
              </div>
            ))}
          </CardContent>
          <div className="p-4 pt-0">
            <p className="text-xs text-muted-foreground text-center">
              New AI employee profiles unlock as your agency scales.
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
