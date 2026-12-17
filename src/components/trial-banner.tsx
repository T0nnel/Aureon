'use client'

import { getTrialStatus, getTrialDaysRemaining } from '@/lib/plans'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'

export function TrialBanner({ 
  plan, 
  trialEndsAt 
}: { 
  plan: string | null | undefined
  trialEndsAt: Date | null | undefined 
}) {
  const status = getTrialStatus({ plan, trialEndsAt })
  
  if (status === 'not_trial') return null

  const daysLeft = getTrialDaysRemaining({ trialEndsAt })

  if (status === 'active') {
    if (daysLeft > 7) return null
    return (
      <div className="bg-primary/10 border-b border-primary/20 text-primary-foreground/90 px-4 py-2 text-sm flex items-center justify-center gap-2 sm:gap-3 text-center">
        <AlertCircle className="h-4 w-4 shrink-0 text-primary" />
        <span className="text-foreground font-medium">You have {daysLeft} days left in your Aureon trial.</span>
      </div>
    )
  }

  if (status === 'expiring_soon') {
    const timeText = daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`
    return (
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 text-sm flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
        <span className="text-foreground font-medium">Your free trial ends {timeText}.</span>
        <Link href="/pricing" className="text-amber-600 dark:text-amber-400 font-bold hover:underline">
          Choose a plan to continue monitoring your cash flow.
        </Link>
      </div>
    )
  }

  if (status === 'expired') {
    return (
      <div className="bg-red-500/10 border-b border-red-500/20 px-4 py-3 text-sm flex flex-col sm:flex-row items-center justify-center gap-2 text-center">
        <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
        <span className="text-foreground font-medium">Your 14-day trial has ended.</span>
        <span className="text-muted-foreground">Your financial workspace is safe and ready when you are.</span>
        <Link href="/pricing" className="bg-red-500 text-white px-3 py-1 rounded-md font-medium text-xs hover:bg-red-600 ml-2">
          Select a Plan
        </Link>
      </div>
    )
  }

  return null
}
