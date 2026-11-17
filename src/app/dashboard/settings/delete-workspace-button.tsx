'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { deleteWorkspaceAction } from './delete-action'

export function DeleteWorkspaceButton() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!window.confirm('Are you absolutely sure? This will permanently delete your organization and all its data. This action cannot be undone.')) {
      return
    }

    setLoading(true)
    try {
      await deleteWorkspaceAction()
      // Since it's deleted, redirect to onboarding or login
      router.push('/login')
    } catch (e: any) {
      alert(e.message || 'Failed to delete workspace')
      setLoading(false)
    }
  }

  return (
    <Button 
      variant="destructive" 
      onClick={handleDelete} 
      disabled={loading}
      className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20"
    >
      {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <AlertTriangle className="mr-2 h-4 w-4" />}
      Delete Workspace
    </Button>
  )
}
