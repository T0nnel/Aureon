import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Bot, Zap, CheckCircle2, Clock } from 'lucide-react'

const agents = [
  {
    id: 'ag1',
    name: 'Nova',
    role: 'Finance Assistant',
    description: 'Monitors all outstanding invoices, identifies payment risks, scores client reliability, and generates intelligent follow-up drafts for your approval.',
    status: 'active',
    stats: { actionsThisMonth: 47, followUpsSent: 12, invoicesMonitored: 22 },
    skills: ['Payment Risk Detection', 'Client Reliability Scoring', 'Follow-up Generation', 'Cash Flow Briefing'],
  },
  {
    id: 'ag2',
    name: 'Atlas',
    role: 'Operations Reporter',
    description: 'Generates weekly operations summaries, tracks team performance metrics, and surfaces operational bottlenecks before they impact revenue.',
    status: 'coming_soon',
    stats: null,
    skills: ['Weekly Ops Reports', 'Team Performance Tracking', 'Bottleneck Detection'],
  },
]

export default function DemoAgentsPage() {
  return (
    <div className="flex flex-col space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Team</h1>
        <p className="text-muted-foreground text-sm mt-1">Your deployed AI employees and their performance.</p>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        {agents.map(agent => (
          <Card key={agent.id} className={`border-border/60 shadow-sm ${agent.status === 'coming_soon' ? 'opacity-60' : ''}`}>
            <CardHeader className="pb-3 border-b border-border/40">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{agent.name}</CardTitle>
                    <CardDescription className="text-xs">{agent.role}</CardDescription>
                  </div>
                </div>
                {agent.status === 'active' ? (
                  <Badge className="bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-[10px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-1.5 inline-block" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground">
                    <Clock className="h-3 w-3 mr-1" /> Coming Soon
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">{agent.description}</p>

              {agent.stats && (
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: 'Actions', value: agent.stats.actionsThisMonth },
                    { label: 'Follow-ups', value: agent.stats.followUpsSent },
                    { label: 'Monitoring', value: agent.stats.invoicesMonitored },
                  ].map(stat => (
                    <div key={stat.label} className="p-2 rounded-lg bg-muted/40 border border-border/40">
                      <p className="text-lg font-bold">{stat.value}</p>
                      <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {agent.skills.map(skill => (
                  <Badge key={skill} variant="secondary" className="text-[10px]">
                    <CheckCircle2 className="h-2.5 w-2.5 mr-1 text-primary" />{skill}
                  </Badge>
                ))}
              </div>

              <Button size="sm" variant={agent.status === 'active' ? 'outline' : 'secondary'} className="w-full pointer-events-none" disabled={agent.status !== 'active'}>
                <Zap className="h-3.5 w-3.5 mr-1.5" />
                {agent.status === 'active' ? 'Configure Agent' : 'Coming Soon'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
