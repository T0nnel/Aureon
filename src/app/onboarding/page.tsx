'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { DynamicBackground } from '@/components/landing/dynamic-background'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Bot, CheckCircle2, Loader2, UploadCloud, FileText } from 'lucide-react'
import Image from 'next/image'
import { BackButton } from '@/components/ui/back-button'
import Papa from 'papaparse'
import { createOrganizationAction, importInvoicesAction, triggerInitialScanAction } from './actions'

type Step = 'welcome' | 'org_setup' | 'import_invoices' | 'nova_scan'

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('welcome')
  const [loading, setLoading] = useState(false)
  const [orgId, setOrgId] = useState<string | null>(null)
  
  // Org setup state
  const [orgName, setOrgName] = useState('')
  const [industry, setIndustry] = useState('')
  
  // CSV Import State
  const [csvData, setCsvData] = useState<any[]>([])
  const [scanStatus, setScanStatus] = useState<string>('Checking invoice statuses...')
  
  const handleOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await createOrganizationAction(orgName, industry, 'USD')
      if (res.success) {
        setOrgId(res.orgId)
        setStep('import_invoices')
      }
    } catch (e: any) {
      alert(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setCsvData(results.data)
      }
    })
  }

  const handleImportSubmit = async () => {
    if (!orgId) return
    setLoading(true)
    try {
      if (csvData.length > 0) {
        await importInvoicesAction(orgId, csvData)
      }
      setStep('nova_scan')
      startFakeScan()
    } catch (e: any) {
      alert(e.message)
    } finally {
      setLoading(false)
    }
  }

  const startFakeScan = () => {
    const statuses = [
      'Checking invoice statuses...',
      'Identifying overdue payments...',
      'Reviewing payment urgency...',
      'Preparing recommendations...'
    ]
    
    let i = 0
    const interval = setInterval(() => {
      i++
      if (i < statuses.length) {
        setScanStatus(statuses[i])
      } else {
        clearInterval(interval)
        
        // Server Action triggers the scan — NOVA_AI_SECRET never touches the browser
        triggerInitialScanAction()
          .finally(() => {
            router.push('/dashboard/approvals')
          })
      }
    }, 1500)
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center relative px-4 overflow-hidden">
      <DynamicBackground />
      <BackButton />
      
      <div className="w-full max-w-md bg-card/60 backdrop-blur-xl border border-border/50 rounded-2xl p-8 shadow-2xl relative z-10">
        <AnimatePresence mode="wait">
          
          {step === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center"
            >
              <Image 
                src="/logo.png" 
                alt="Aureon Logo" 
                width={160} 
                height={160} 
                className="mx-auto mb-6 object-contain"
                style={{ height: 'auto' }}
              />
              <h1 className="text-3xl font-bold mb-3 tracking-tight">Welcome to Aureon.</h1>
              <p className="text-muted-foreground mb-8">
                Let's help you get control of your outstanding invoices.
              </p>
              <Button size="lg" className="w-full h-12 text-md font-medium" onClick={() => setStep('org_setup')}>
                Get Started
              </Button>
            </motion.div>
          )}

          {step === 'org_setup' && (
            <motion.div
              key="org_setup"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <h2 className="text-2xl font-bold mb-2">Organization Setup</h2>
              <p className="text-muted-foreground mb-6 text-sm">
                Tell us about your business so Nova can personalize its communications.
              </p>
              
              <form onSubmit={handleOrgSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="orgName">Organization Name *</Label>
                  <Input 
                    id="orgName" 
                    placeholder="Acme Digital" 
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Business Type *</Label>
                  <select
                    id="industry"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    required
                  >
                    <option value="">Select industry...</option>
                    <option value="agency">Agency / Consulting</option>
                    <option value="freelance">Freelance</option>
                    <option value="saas">SaaS / Software</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <Button type="submit" className="w-full mt-4" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Continue
                </Button>
              </form>
            </motion.div>
          )}

          {step === 'import_invoices' && (
            <motion.div
              key="import_invoices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <h2 className="text-2xl font-bold mb-2">Connect Your Data</h2>
              <p className="text-muted-foreground mb-6 text-sm">
                Add your current outstanding invoices to let Nova start monitoring them instantly.
              </p>

              <div className="space-y-4 mb-6">
                <div className="border border-primary/20 bg-primary/5 rounded-xl p-6 text-center">
                  <div className="h-10 w-10 bg-green-100 text-green-700 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
                  </div>
                  <h3 className="font-semibold mb-1">Connect QuickBooks</h3>
                  <p className="text-xs text-muted-foreground mb-4">Automatically import your invoices and customers.</p>
                  <Button className="w-full" onClick={() => window.location.href = `/api/integrations/quickbooks/connect?orgId=${orgId}`}>
                    Connect QuickBooks
                  </Button>
                </div>

                <div className="border border-border/60 rounded-xl p-6 text-center bg-card">
                  <UploadCloud className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <h3 className="font-semibold mb-1">Upload CSV</h3>
                  <p className="text-xs text-muted-foreground mb-2">Import existing invoice data manually.</p>
                  <p className="text-[10px] text-muted-foreground mb-4 bg-muted/50 p-2 rounded text-left">
                    <strong>Expected Columns:</strong> Client Name, Client Email, Invoice Number, Amount, Currency, Issue Date, Due Date, Status (draft, sent, overdue, paid).
                  </p>
                  <Label htmlFor="csv-upload" className="cursor-pointer w-full">
                    <div className="w-full inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                      Browse Files
                    </div>
                    <Input id="csv-upload" type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
                  </Label>
                </div>
              </div>

              {csvData.length > 0 && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-md p-3 mb-6 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    Ready to import {csvData.length} invoices
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3">
                {csvData.length > 0 && (
                  <Button onClick={handleImportSubmit} disabled={loading}>
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Import and Scan'}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => {
                  setCsvData([])
                  handleImportSubmit() // Submits empty, jumps to scan
                }}>
                  Start Manually
                </Button>
              </div>
            </motion.div>
          )}

          {step === 'nova_scan' && (
            <motion.div
              key="nova_scan"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8"
            >
              <div className="relative w-24 h-24 mx-auto mb-6">
                <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                <div className="absolute inset-2 bg-primary/30 rounded-full animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center text-primary z-10">
                  <Bot className="h-10 w-10 animate-bounce" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-3">Nova is analyzing your invoices...</h2>
              <p className="text-muted-foreground animate-pulse font-medium h-6">
                {scanStatus}
              </p>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}
