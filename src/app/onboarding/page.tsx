'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import Papa from 'papaparse'
import { AlertCircle, ArrowRight, CheckCircle2, FileText, Loader2, UploadCloud } from 'lucide-react'
import { createOrganizationAction, importInvoicesAction } from './actions'
import { validateInvoiceImport, type CsvInvoiceRow, type InvoiceImportPreview } from '@/lib/invoice-import'
import { BackButton } from '@/components/ui/back-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const steps = ['Workspace', 'Your data', 'Ready']
type Step = 'welcome' | 'org_setup' | 'import_invoices' | 'complete'

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('welcome')
  const [loading, setLoading] = useState(false)
  const [orgId, setOrgId] = useState<string | null>(null)
  const [orgName, setOrgName] = useState('')
  const [industry, setIndustry] = useState('')
  const [csvData, setCsvData] = useState<CsvInvoiceRow[]>([])
  const [csvPreview, setCsvPreview] = useState<InvoiceImportPreview | null>(null)
  const [importedCount, setImportedCount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const activeStep = step === 'welcome' || step === 'org_setup' ? 0 : step === 'import_invoices' ? 1 : 2

  async function handleOrgSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const result = await createOrganizationAction(orgName, industry)
      if (result.success) {
        setOrgId(result.orgId)
        setStep('import_invoices')
      }
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'We could not create your workspace. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setError(null)
    if (file.size > 1024 * 1024) {
      setError('Choose a CSV smaller than 1 MB.')
      event.target.value = ''
      return
    }

    Papa.parse<CsvInvoiceRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        if (result.errors.length > 0) {
          setCsvData([])
          setCsvPreview(null)
          setError(`We could not read the CSV near row ${(result.errors[0].row ?? 0) + 2}. Check the file format and try again.`)
          return
        }
        setCsvData(result.data)
        setCsvPreview(validateInvoiceImport(result.data))
      },
      error: () => setError('We could not read that file. Please choose a valid CSV.'),
    })
  }

  async function finishSetup(importFile: boolean) {
    if (!orgId) {
      setError('Create your workspace before continuing.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      let count = 0
      if (importFile && csvData.length > 0) {
        if (!csvPreview || csvPreview.issues.length > 0) {
          setError('Fix the CSV issues below before importing.')
          return
        }
        const result = await importInvoicesAction(orgId, csvData)
        count = result.count
      }
      setImportedCount(count)
      setStep('complete')
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The import did not complete. Please review the file and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <BackButton href="/" />
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Image src="/logo.png" alt="Aureon" width={128} height={36} className="h-9 w-auto object-contain object-left" />
          <div className="flex items-center gap-2" aria-label={`Step ${activeStep + 1} of 3`}>
            {steps.map((label, index) => <div key={label} className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${index <= activeStep ? 'bg-primary' : 'bg-border'}`} />
              <span className={`hidden text-xs sm:inline ${index === activeStep ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{label}</span>
            </div>)}
          </div>
        </div>

        {error && <p role="alert" className="mb-5 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}

        <AnimatePresence mode="wait">
          {step === 'welcome' && <motion.div key="welcome" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Get set up</p>
            <h1 className="text-3xl font-semibold tracking-tight">Know what’s owed. Know what to do.</h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">Set up your workspace, bring in your outstanding invoices, and keep every follow-up under your control.</p>
            <div className="mt-7 rounded-xl border border-border bg-muted/25 p-4">
              <div className="flex items-start gap-3"><div className="rounded-lg bg-background p-2 text-primary"><FileText className="h-4 w-4" /></div><p className="text-sm leading-5 text-muted-foreground"><span className="font-medium text-foreground">Your data stays yours.</span> Aureon prepares recommendations; you decide what gets sent.</p></div>
            </div>
            <Button size="lg" className="mt-7 w-full" onClick={() => { setError(null); setStep('org_setup') }}>Set up workspace <ArrowRight className="ml-2 h-4 w-4" /></Button>
          </motion.div>}

          {step === 'org_setup' && <motion.div key="org_setup" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Step 1 of 3</p>
            <h1 className="text-2xl font-semibold tracking-tight">Tell us about your business</h1>
            <p className="mt-2 text-sm text-muted-foreground">This helps us tailor your workspace and follow-up tone.</p>
            <form onSubmit={handleOrgSubmit} className="mt-6 space-y-5">
              <div className="space-y-2"><Label htmlFor="orgName">Business name</Label><Input id="orgName" autoComplete="organization" placeholder="e.g. Northstar Studio" value={orgName} onChange={(event) => setOrgName(event.target.value)} required /></div>
              <div className="space-y-2"><Label htmlFor="industry">Business type</Label><select id="industry" className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" value={industry} onChange={(event) => setIndustry(event.target.value)} required>
                <option value="">Choose a type</option><option value="agency">Agency / Consulting</option><option value="freelance">Freelance</option><option value="saas">SaaS / Software</option><option value="other">Other</option>
              </select></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continue</Button>
            </form>
          </motion.div>}

          {step === 'import_invoices' && <motion.div key="import_invoices" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Step 2 of 3</p>
            <h1 className="text-2xl font-semibold tracking-tight">Bring your invoices in</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Connect QuickBooks or import a CSV. You can also skip this and add your first client later.</p>

            <a href={`/api/integrations/quickbooks/connect?orgId=${orgId}`} className="mt-6 flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85">Connect QuickBooks</a>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />OR IMPORT A CSV<span className="h-px flex-1 bg-border" /></div>
            <div className="rounded-xl border border-dashed border-border bg-muted/15 p-5">
              <Label htmlFor="csv-upload" className="flex cursor-pointer flex-col items-center gap-2 text-center">
                <UploadCloud className="h-6 w-6 text-muted-foreground" />
                <span className="text-sm font-medium">Choose an invoice CSV</span>
                <span className="text-xs text-muted-foreground">Up to 1 MB · Invoice Number, Client Name, Amount, Issue Date, Due Date</span>
                <Input id="csv-upload" type="file" accept=".csv,text/csv" className="mt-2 max-w-xs" onChange={handleFileUpload} />
              </Label>
            </div>

            {csvPreview && <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/20 p-4">
              <div className="flex items-start gap-3">
                {csvPreview.issues.length ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />}
                <div><p className="text-sm font-semibold">{csvPreview.issues.length ? `${csvPreview.issues.length} issue${csvPreview.issues.length === 1 ? '' : 's'} to fix` : `${csvPreview.rows.length} invoices ready to import`}</p><p className="mt-1 text-xs text-muted-foreground">We validate the entire file before saving anything.</p></div>
              </div>
              {csvPreview.issues.length > 0 && <ul className="max-h-32 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-amber-700 dark:text-amber-300">{csvPreview.issues.slice(0, 8).map((issue, index) => <li key={`${issue.rowNumber}-${index}`}>{issue.rowNumber ? `Row ${issue.rowNumber}: ` : ''}{issue.message}</li>)}</ul>}
              {csvPreview.rows.length > 0 && <div className="overflow-x-auto rounded-md border border-border/70 bg-background"><table className="w-full text-left text-xs"><thead className="bg-muted/50 text-muted-foreground"><tr><th className="px-3 py-2">Invoice</th><th className="px-3 py-2">Client</th><th className="px-3 py-2 text-right">Amount</th></tr></thead><tbody>{csvPreview.rows.slice(0, 3).map((row) => <tr className="border-t border-border/60" key={`${row.rowNumber}-${row.invoiceNumber}`}><td className="px-3 py-2">{row.invoiceNumber}</td><td className="px-3 py-2">{row.clientName}</td><td className="px-3 py-2 text-right">{(row.amount / 100).toLocaleString('en-US', { style: 'currency', currency: row.currency })}</td></tr>)}</tbody></table>{csvPreview.rows.length > 3 && <p className="border-t border-border/60 px-3 py-2 text-muted-foreground">And {csvPreview.rows.length - 3} more…</p>}</div>}
            </div>}

            <div className="mt-6 flex flex-col gap-2">
              {csvData.length > 0 && <Button onClick={() => finishSetup(true)} disabled={loading || !csvPreview || csvPreview.issues.length > 0}>{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Import {csvPreview?.rows.length ?? ''} invoices</Button>}
              <Button variant={csvData.length > 0 ? 'ghost' : 'default'} onClick={() => finishSetup(false)} disabled={loading}>{csvData.length > 0 ? 'Skip for now' : 'Continue without importing'}</Button>
            </div>
            <p className="mt-4 text-center text-xs text-muted-foreground">Accepted status values: draft, sent, overdue, paid. Imports must be in USD; missing currency defaults to USD.</p>
          </motion.div>}

          {step === 'complete' && <motion.div key="complete" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="py-4">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700"><CheckCircle2 className="h-6 w-6" /></div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Step 3 of 3</p>
            <h1 className="text-2xl font-semibold tracking-tight">Your workspace is ready.</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{importedCount > 0 ? `${importedCount} invoice${importedCount === 1 ? '' : 's'} imported successfully. Review your receivables and run a scan whenever you’re ready.` : 'Add a client and your first invoice to start tracking what you’re owed.'}</p>
            <Button className="mt-7 w-full" onClick={() => router.push(importedCount > 0 ? '/dashboard' : '/dashboard/clients')}>{importedCount > 0 ? 'Open dashboard' : 'Add your first client'} <ArrowRight className="ml-2 h-4 w-4" /></Button>
          </motion.div>}
        </AnimatePresence>
      </section>
    </main>
  )
}
