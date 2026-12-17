'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { PlayCircle, PauseCircle, Trash2, Loader2 } from 'lucide-react'

export function RecurringActions({ id, status }: { id: string, status: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isPaused = status === 'paused'

  const toggleStatus = async () => {
    setLoading(true)
    try {
      const newStatus = isPaused ? 'active' : 'paused'
      const res = await fetch(`/api/recurring-invoices/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      if (!res.ok) throw new Error('Failed to update status')
      toast.success(`Recurring invoice ${isPaused ? 'resumed' : 'paused'}`)
      router.refresh()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('This will permanently delete this recurring invoice configuration and remove any unsent invoices from QuickBooks. Are you sure?')) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/recurring-invoices/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to delete')
      }
      toast.success('Recurring invoice deleted and removed from QuickBooks')
      router.push('/dashboard/recurring-invoices')
    } catch (err: any) {
      toast.error(err.message)
      setDeleting(false)
    }
  }

  return (
    <div className="flex w-full items-center gap-3 sm:w-auto">
      <button
        onClick={toggleStatus}
        disabled={loading || deleting}
        className={`flex flex-1 items-center justify-center gap-2 px-4 py-2.5 sm:flex-none sm:py-2 rounded-lg text-sm font-medium transition-colors ${
          isPaused
            ? 'bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20'
            : 'bg-amber-500/10 text-amber-600 hover:bg-amber-500/20'
        } disabled:opacity-50`}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isPaused ? (
          <PlayCircle className="w-4 h-4" />
        ) : (
          <PauseCircle className="w-4 h-4" />
        )}
        {isPaused ? 'Resume Automation' : 'Pause Automation'}
      </button>

      <button
        onClick={handleDelete}
        disabled={loading || deleting}
        className="flex items-center gap-2 px-3 py-2.5 sm:py-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-lg transition-colors disabled:opacity-50"
        title="Delete Automation"
      >
        {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
      </button>
    </div>
  )
}
