'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { X, Clock, Edit3, Send, Sparkles, Loader2, Copy, CheckCircle2, ChevronDown, ChevronUp, Mail } from 'lucide-react'
import { approveRequestAction, rejectRequestAction, snoozeRequestAction } from './actions'
import { parseFollowUpPayload } from '@/lib/follow-up'
import { isQuickBooksInvoiceLink } from '@/lib/approval-safety'

interface ApprovalCardProps {
  request: {
    id: string
    actionType: string
    status: string
    payload: string | null
    createdAt: Date
  }
}

export function ApprovalCard({ request }: ApprovalCardProps) {
  const data = parseFollowUpPayload(request.payload)

  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [emailBody, setEmailBody] = useState(data.body || '')
  const [loading, setLoading] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function handleApprove() {
    setLoading('approve')
    setActionError(null)
    try {
      const result = await approveRequestAction(request.id, emailBody)
      if (!result.success) setActionError(result.error || 'The message was not sent.')
    } catch {
      setActionError('The request could not be processed. Check its status before taking further action.')
    } finally {
      setLoading(null)
    }
  }

  async function handleReject() {
    setLoading('reject')
    try {
      await rejectRequestAction(request.id)
    } finally {
      setLoading(null)
    }
  }

  async function handleSnooze() {
    setLoading('snooze')
    try {
      await snoozeRequestAction(request.id)
    } finally {
      setLoading(null)
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(emailBody)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const urgencyColor = data.daysOverdue > 21
    ? 'text-red-500 bg-red-500/10 border-red-500/20'
    : data.daysOverdue > 7
    ? 'text-amber-500 bg-amber-500/10 border-amber-500/20'
    : 'text-blue-500 bg-blue-500/10 border-blue-500/20'

  return (
    <div className="rounded-xl border border-border/60 bg-card/60 overflow-hidden transition-all duration-200 hover:border-border/80">
      
      {/* Collapsed Row — always visible */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex flex-col gap-2.5 px-4 py-3.5 text-left sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              {data.clientName || 'Unknown Client'}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              Invoice #{data.invoiceNumber || '—'} · {data.clientEmail || 'No email'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-11 sm:ml-3 sm:pl-0">
          <Badge variant="outline" className={`text-xs font-medium ${urgencyColor}`}>
            {data.daysOverdue > 0 ? `${data.daysOverdue}d overdue` : 'Pre-due'}
          </Badge>
          <Badge variant="secondary" className="text-xs font-semibold">
            {data.amountFormatted}
          </Badge>
          {expanded
            ? <ChevronUp className="ml-auto h-4 w-4 text-muted-foreground sm:ml-0" />
            : <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground sm:ml-0" />
          }
        </div>
      </button>

      {/* Expanded Panel */}
      {expanded && (
        <div className="border-t border-border/40 px-4 py-4 space-y-4 bg-muted/5">

          {actionError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {actionError}
            </div>
          )}

            {data.reasoning && (
            <div className="text-xs bg-primary/5 border border-primary/15 p-2.5 rounded-lg text-muted-foreground flex items-start gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span><span className="font-semibold text-primary">Nova&apos;s Strategy:</span> {data.reasoning}</span>
            </div>
            )}

            {request.actionType === 'send_invoice' && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                <p className="mb-1 font-medium">QuickBooks invoice link</p>
                {isQuickBooksInvoiceLink(data.invoiceUrl) ? (
                  <a
                    href={data.invoiceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="break-all text-primary underline underline-offset-2"
                  >
                    {data.invoiceUrl}
                  </a>
                ) : (
                  <p className="text-destructive">No valid hosted invoice link is available; this email cannot be sent.</p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs text-muted-foreground">
              <span className="min-w-0 break-words font-medium text-foreground">Subject: {data.subject}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded-md px-2 py-2 hover:text-foreground transition-colors sm:p-0"
                >
                  {copied ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  onClick={() => setEditing(!editing)}
                  className="flex items-center gap-1 rounded-md px-2 py-2 hover:text-foreground transition-colors sm:p-0"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>{editing ? 'Preview' : 'Edit'}</span>
                </button>
              </div>
            </div>

            {editing ? (
              <Textarea
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                rows={7}
                className="text-sm font-mono leading-relaxed bg-background"
              />
            ) : (
              <div className="bg-muted/30 border border-border/50 rounded-lg p-3.5 text-xs sm:text-sm text-foreground/90 whitespace-pre-wrap font-mono leading-relaxed max-h-48 overflow-y-auto">
                {emailBody}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSnooze}
              disabled={!!loading}
              className="h-10 gap-1 text-xs text-muted-foreground hover:text-foreground sm:h-8"
            >
              {loading === 'snooze' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}
              Snooze 3d
            </Button>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReject}
                disabled={!!loading}
                className="h-10 text-xs text-destructive hover:bg-destructive/10 sm:h-8"
              >
                {loading === 'reject' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="mr-1 h-3.5 w-3.5" />}
                Dismiss
              </Button>
              <Button
                size="sm"
                onClick={handleApprove}
                disabled={!!loading}
                className="h-10 gap-1 bg-primary text-xs font-medium text-primary-foreground shadow-sm sm:h-8"
              >
                {loading === 'approve' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Approve & Send
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
