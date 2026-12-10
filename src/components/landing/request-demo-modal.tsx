'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CheckCircle2, Loader2, Mail, X } from 'lucide-react'
import type { ComponentProps } from 'react'

interface RequestDemoButtonProps extends ComponentProps<typeof Button> {
  label?: string
}

export function RequestDemoButton({
  label = 'Request a demo',
  ...buttonProps
}: RequestDemoButtonProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleClose = () => {
    if (loading) return
    setOpen(false)
    setError(null)
    if (sent) {
      setSent(false)
      setName('')
      setEmail('')
      setCompany('')
      setNotes('')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, company, notes }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send demo request.')
      }
      setSent(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send demo request.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} {...buttonProps}>
        {label}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-demo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl text-foreground">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            {sent ? (
              <div className="py-4 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 id="request-demo-title" className="text-lg font-semibold">
                  Demo request sent
                </h3>
                <p className="text-sm text-muted-foreground">
                  Thanks, {name}. We&apos;ve received your request and will reach out to {email} shortly.
                </p>
                <Button type="button" onClick={handleClose} className="mt-2 w-full">
                  Done
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-1 pr-6">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                    <Mail className="h-3.5 w-3.5" />
                    <span>Live walkthrough</span>
                  </div>
                  <h3 id="request-demo-title" className="text-xl font-bold">
                    Request a demo
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Tell us a bit about your team and we&apos;ll email you to schedule a personalized walkthrough.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-name">Your name</Label>
                    <Input
                      id="demo-name"
                      required
                      placeholder="Jane Doe"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-email">Work email</Label>
                    <Input
                      id="demo-email"
                      type="email"
                      required
                      placeholder="jane@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-company">Company (optional)</Label>
                    <Input
                      id="demo-company"
                      placeholder="Northstar Studio"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-notes">What would you like to see? (optional)</Label>
                    <textarea
                      id="demo-notes"
                      rows={3}
                      placeholder="e.g. QuickBooks sync, automated follow-ups, approval workflow..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>

                  {error && (
                    <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {error}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="ghost" onClick={handleClose} disabled={loading}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        'Send request'
                      )}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
