'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Bot, Loader2, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { saveNovaSettingsAction } from './actions'

interface NovaSettingsProps {
  isEnterprise: boolean
  initialRules?: string | null
  initialWhiteLabel?: boolean
}

export function NovaSettings({ isEnterprise, initialRules, initialWhiteLabel }: NovaSettingsProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [rules, setRules] = useState(initialRules || '')
  const [whiteLabel, setWhiteLabel] = useState(initialWhiteLabel || false)
  const [saved, setSaved] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const result = await saveNovaSettingsAction({ rules, whiteLabel })
      if (result.success) {
        setSaved(true)
        toast.success('Nova AI configuration saved — she will follow your rules on the next scan.')
        setTimeout(() => setSaved(false), 3000)
      }
    } catch {
      toast.error('Failed to save settings. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const isDirty = rules !== (initialRules || '') || whiteLabel !== (initialWhiteLabel || false)

  return (
    <Card className="border-border/60 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-3 border-b border-border/40">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              Advanced AI Rules &amp; Branding
            </CardTitle>
            <CardDescription className="text-xs">
              Give Nova strict guidelines for drafting emails and controlling your agency&apos;s brand.
            </CardDescription>
          </div>
          <Badge variant="outline" className="bg-purple-500/10 text-purple-500 border-purple-500/20">
            Enterprise
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-5 space-y-6">
        
        <div className="space-y-3">
          <Label className="text-sm font-semibold">Custom AI Rules</Label>
          <p className="text-xs text-muted-foreground -mt-1">
            Nova reads these rules before every scan. Examples: &quot;Never send emails on Fridays&quot;, &quot;Always CC accounts@company.com&quot;, &quot;Use an aggressive tone for clients over 30 days late.&quot;
          </p>
          <Textarea 
            placeholder="Enter custom instructions for Nova..."
            className="h-28 resize-none text-sm font-mono"
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            maxLength={2000}
          />
          <p className="text-xs text-muted-foreground text-right">{rules.length}/2000</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border/50 p-4">
          <div className="space-y-0.5">
            <Label className="text-sm font-semibold">White-label Emails</Label>
            <p className="text-xs text-muted-foreground">
              Remove &quot;Powered by Aureon&quot; branding from all AI-generated email drafts.
            </p>
          </div>
          <Switch 
            className="shrink-0"
            checked={whiteLabel} 
            onCheckedChange={setWhiteLabel}
          />
        </div>

      </CardContent>
      <CardFooter className="bg-muted/10 border-t border-border/40 py-3 flex items-center justify-between">
        {saved && (
          <span className="text-xs text-emerald-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> Saved successfully
          </span>
        )}
        {!saved && <span />}
        <Button 
          size="sm" 
          onClick={handleSave} 
          disabled={isSaving || !isDirty}
        >
          {isSaving && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}
          Save Configuration
        </Button>
      </CardFooter>
    </Card>
  )
}
