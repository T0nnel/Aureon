'use client'

import { useEffect, useState } from 'react'
import { EyeOff, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OPT_OUT_KEY } from '@/lib/analytics-paths'

/** Lets the owner stop their own visits (this browser only) from inflating the numbers. */
export function ExcludeMeToggle() {
  const [excluded, setExcluded] = useState<boolean | null>(null)

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExcluded(localStorage.getItem(OPT_OUT_KEY) === '1')
    } catch {
      setExcluded(false)
    }
  }, [])

  const toggle = () => {
    const next = !excluded
    try {
      if (next) localStorage.setItem(OPT_OUT_KEY, '1')
      else localStorage.removeItem(OPT_OUT_KEY)
    } catch {
      return
    }
    setExcluded(next)
  }

  if (excluded === null) return null

  return (
    <Button variant="outline" size="sm" onClick={toggle} className="w-full gap-2 sm:w-auto">
      {excluded ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      {excluded ? 'Count my visits again' : "Don't count my visits"}
    </Button>
  )
}
