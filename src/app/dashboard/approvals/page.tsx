import { getOrganizationId } from '@/utils/auth'
import { db } from '@/db'
import { approvalRequests } from '@/db/schema'
import { and, desc, eq, inArray, notInArray } from 'drizzle-orm'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isApprovalPendingAction, isApprovalSnoozed, parseFollowUpPayload } from '@/lib/follow-up'
import { ApprovalCard } from './approval-card'
import { CheckCircle2, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

const HISTORY_LIMIT = 100

export default async function ApprovalsPage() {
  const orgId = await getOrganizationId()
  
  let allRequests: any[] = []
  
  if (orgId) {
    // Open items are always loaded in full; only closed history is capped so the
    // page stays fast for workspaces with a long approval trail.
    const open = ['pending', 'snoozed']
    const [openRows, closedRows] = await Promise.all([
      db.select().from(approvalRequests)
        .where(and(eq(approvalRequests.organizationId, orgId), inArray(approvalRequests.status, open)))
        .orderBy(desc(approvalRequests.createdAt)),
      db.select().from(approvalRequests)
        .where(and(eq(approvalRequests.organizationId, orgId), notInArray(approvalRequests.status, open)))
        .orderBy(desc(approvalRequests.createdAt))
        .limit(HISTORY_LIMIT),
    ])
    allRequests = [...openRows, ...closedRows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  }

  const pending = allRequests.filter(r => isApprovalPendingAction(r))
  const history = allRequests.filter(r => !isApprovalPendingAction(r))

  return (
    <div className="flex flex-col space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Approval Queue
            </h1>
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
              <ShieldCheck className="h-3.5 w-3.5" />
              Human-in-the-Loop Active
            </div>
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Nova generates professional actions autonomously, but requires your green light before executing.
          </p>
        </div>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 sm:w-[400px]">
          <TabsTrigger value="pending" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
            <span>Pending<span className="hidden sm:inline"> Approvals</span></span>
            <span className="px-1.5 py-0.2 rounded-full text-xs bg-primary text-primary-foreground font-semibold">
              {pending.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
            <span><span className="hidden sm:inline">Action </span>History</span>
            <span className="text-xs text-muted-foreground">({history.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6 space-y-4">
          {pending.length === 0 ? (
            <Card className="border-border/60 shadow-sm">
              <CardContent className="flex flex-col items-center justify-center px-4 py-10 text-center sm:p-12">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold">Approval queue is empty</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
                  No proposed actions pending. Head over to Invoices to run an AI scan and generate follow-ups.
                </p>
                <Link href="/dashboard/invoices">
                  <Button variant="outline" className="gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Go to Invoices & Scan
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 grid-cols-1">
              {pending.map((req) => (
                <ApprovalCard key={req.id} request={req} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-6 space-y-4">
          {history.length === 0 ? (
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-8 text-center text-muted-foreground text-sm">
                No past actions recorded yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {history.map((req) => {
                    const payload = parseFollowUpPayload(req.payload)
                return (
                  <div
                    key={req.id}
                    className="flex flex-col gap-2 p-4 rounded-lg border border-border/50 bg-card/40 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground">
                        {req.actionType.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <span className="text-muted-foreground text-xs ml-2">
                        {payload.invoiceNumber ? `Invoice #${payload.invoiceNumber}` : ''} ({payload.clientName || 'Client'})
                      </span>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={`self-start sm:self-auto shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                        req.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {req.status}
                      {isApprovalSnoozed(req) ? ' (snoozed)' : ''}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
