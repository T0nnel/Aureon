'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react'
import { runNovaScanAction } from './actions'

export function NovaScanButton() {
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  async function handleScan() {
    setScanning(true)
    setResult(null)
    try {
      const res = await runNovaScanAction()
      setResult(`Nova analyzed invoices & prepared ${res.count} follow-up drafts!`)
      setTimeout(() => setResult(null), 6000)
    } catch (e: any) {
      setResult(`Scan failed: ${e.message}`)
      setTimeout(() => setResult(null), 5000)
    } finally {
      setScanning(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
      {result && (
        <span className="text-xs flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-md border border-emerald-500/20 animate-in fade-in">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {result}
        </span>
      )}
      <Button
        variant="secondary"
        className="gap-2 border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary font-medium shadow-sm transition-all"
        onClick={handleScan}
        disabled={scanning}
      >
        {scanning ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Nova Scanning Invoices...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 text-primary" />
            Run Nova AI Scan
          </>
        )}
      </Button>
    </div>
  )
}
