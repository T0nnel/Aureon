'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AlertTriangle, Loader2, X } from 'lucide-react'
import { deleteWorkspaceAction } from './delete-action'

export function DeleteWorkspaceButton() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleClose = () => {
    if (loading) return
    setOpen(false)
    setPassword('')
    setError(null)
  }

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError('Please enter your password to confirm.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      await deleteWorkspaceAction(password)
      setOpen(false)
      router.push('/login')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete workspace.')
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        onClick={() => setOpen(true)}
        className="w-full bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 sm:w-auto"
      >
        <AlertTriangle className="mr-2 h-4 w-4" />
        Delete Workspace
      </Button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-workspace-title"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/65 backdrop-blur-sm p-3 sm:items-center sm:p-4"
        >
          <div className="relative my-auto w-full max-w-md rounded-2xl border border-red-500/30 bg-card p-5 sm:p-6 shadow-2xl text-foreground">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-md p-2 sm:right-4 sm:top-4 sm:p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 id="delete-workspace-title" className="text-lg font-bold text-foreground">
                  Delete workspace permanently?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  You will <span className="font-semibold text-red-500">permanently lose all your data</span>, including clients, invoices, recurring schedules, AI recommendations, and QuickBooks connections. This action cannot be undone.
                </p>
              </div>
            </div>

            <form onSubmit={handleDelete} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="delete-confirm-password">Re-enter your password to confirm</Label>
                <Input
                  id="delete-confirm-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your account password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button type="button" variant="ghost" onClick={handleClose} disabled={loading}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={loading || !password}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Permanently delete workspace'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
