'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Calculator, ArrowRight, DollarSign, Clock } from 'lucide-react'
import Link from 'next/link'

export function AgencyOperationsCalculator() {
  const [teamSize, setTeamSize] = useState(8)
  const [hoursPerWeek, setHoursPerWeek] = useState(6)
  const [hourlyRate, setHourlyRate] = useState(65)

  // Calculations
  const weeklyHoursLost = teamSize * hoursPerWeek
  const monthlyHoursLost = weeklyHoursLost * 4.33
  const annualCostLost = monthlyHoursLost * hourlyRate * 12
  const monthlySavingsWithAureon = (monthlyHoursLost * 0.8 * hourlyRate) - 99

  return (
    <div className="rounded-2xl border border-border/80 bg-card/40 backdrop-blur-xl p-4 sm:p-8 shadow-xl">
      <div className="flex items-center gap-2 mb-6">
        <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Calculator className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-lg font-bold text-foreground">
            Agency Operations Cost Calculator
          </h3>
          <p className="text-xs text-muted-foreground">
            Calculate how much repetitive invoice tracking and admin is costing your agency.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div>
          <Label className="text-xs">Team Size (Employees)</Label>
          <Input
            type="number"
            min={1}
            max={200}
            value={teamSize}
            onChange={(e) => setTeamSize(Number(e.target.value))}
            className="mt-1 bg-background"
          />
        </div>
        <div>
          <Label className="text-xs">Admin / Invoicing Hrs/wk/person</Label>
          <Input
            type="number"
            min={1}
            max={40}
            value={hoursPerWeek}
            onChange={(e) => setHoursPerWeek(Number(e.target.value))}
            className="mt-1 bg-background"
          />
        </div>
        <div>
          <Label className="text-xs">Average Hourly Rate ($)</Label>
          <Input
            type="number"
            min={15}
            value={hourlyRate}
            onChange={(e) => setHourlyRate(Number(e.target.value))}
            className="mt-1 bg-background"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 sm:p-5 rounded-xl bg-muted/40 border border-border/60 mb-6">
        <div>
          <span className="text-xs text-muted-foreground block">Hours Lost to Manual Admin</span>
          <div className="text-xl sm:text-2xl font-bold text-foreground mt-0.5 flex flex-wrap items-center gap-1.5">
            <Clock className="h-5 w-5 text-amber-500" />
            {Math.round(monthlyHoursLost)} hrs / month
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Equal to {((monthlyHoursLost / (teamSize * 160)) * 100).toFixed(1)}% of total team capacity
          </p>
        </div>

        <div>
          <span className="text-xs text-muted-foreground block">Estimated Annual Financial Drain</span>
          <div className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400 mt-0.5 flex flex-wrap items-center gap-1.5">
            <DollarSign className="h-5 w-5" />
            ${Math.round(annualCostLost).toLocaleString()} / yr
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Potential net savings with Aureon: <strong className="text-emerald-500">${Math.round(monthlySavingsWithAureon).toLocaleString()}/mo</strong>
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground text-center sm:text-left">
          Deploying Nova as your AI Finance Assistant can eliminate up to 80% of repetitive receivables work.
        </p>
        <Link href="/login" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto gap-2">
            Recover Lost Hours Now
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  )
}
