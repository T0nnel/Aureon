'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { updatePlanAction } from './actions'
import { toast } from 'sonner'
import { ShieldAlert, Loader2 } from 'lucide-react'

interface AdminPlanSwitcherProps {
  currentPlan: string | null
}

export function AdminPlanSwitcher({ currentPlan }: AdminPlanSwitcherProps) {
  const [isUpdating, setIsUpdating] = useState(false)
  const [activePlan, setActivePlan] = useState(currentPlan || 'trial')

  const handlePlanChange = async (plan: 'trial' | 'starter' | 'pro' | 'enterprise') => {
    setIsUpdating(true)
    try {
      await updatePlanAction(plan)
      setActivePlan(plan)
      toast.success(`Plan instantly switched to ${plan.toUpperCase()}`)
    } catch (e: any) {
      toast.error(e.message || 'Failed to switch plan')
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <Card className="border-red-500/30 bg-red-500/5 shadow-lg relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
        <ShieldAlert className="h-24 w-24 text-red-500" />
      </div>
      <CardHeader className="pb-3 border-b border-red-500/20">
        <CardTitle className="text-base font-semibold flex items-center gap-2 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-4 w-4" />
          Developer Tools ("God Mode")
        </CardTitle>
        <CardDescription className="text-xs">
          Instantly override your organization's subscription tier to test feature locks.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4 relative z-10">
        <div className="flex flex-wrap gap-3">
          <Button
            variant={activePlan === 'trial' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePlanChange('trial')}
            disabled={isUpdating}
            className={activePlan === 'trial' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}
          >
            {isUpdating && activePlan === 'trial' ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : null}
            Trial
          </Button>
          <Button
            variant={activePlan === 'starter' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePlanChange('starter')}
            disabled={isUpdating}
            className={activePlan === 'starter' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}
          >
            {isUpdating && activePlan === 'starter' ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : null}
            Starter
          </Button>
          <Button
            variant={activePlan === 'pro' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePlanChange('pro')}
            disabled={isUpdating}
            className={activePlan === 'pro' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}
          >
            {isUpdating && activePlan === 'pro' ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : null}
            Pro
          </Button>
          <Button
            variant={activePlan === 'enterprise' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePlanChange('enterprise')}
            disabled={isUpdating}
            className={activePlan === 'enterprise' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}
          >
            {isUpdating && activePlan === 'enterprise' ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : null}
            Enterprise
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
