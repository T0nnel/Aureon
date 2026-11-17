'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, Trash2, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'
import { hasFeature } from '@/lib/plans'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { LineItem } from '@/lib/recurring-invoices'

interface ClientOption {
  id: string
  name: string
  company?: string | null
  email?: string | null
  address?: string | null
  externalId?: string | null
}

interface RecurringInvoiceSetupProps {
  clients: ClientOption[]
  hasQuickBooks: boolean
  orgId: string
  plan: string
  orgName: string
}

export function RecurringInvoiceSetup({ clients, hasQuickBooks, orgId, plan, orgName }: RecurringInvoiceSetupProps) {
  const router = useRouter()
  const isPro = hasFeature(plan, 'recurring_invoices')

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)

  const [formData, setFormData] = useState({
    clientId: '',
    title: '',
    scheduleType: 'monthly',
    scheduleDay: 1,
    startDate: new Date().toISOString().split('T')[0],
    currency: 'USD',
    paymentTerms: 'net_30',
    notes: '',
    customerMessage: '',
    autoSend: false,
    lineItems: [] as LineItem[]
  })

  const addLineItem = () => {
    setFormData(prev => ({
      ...prev,
      lineItems: [...prev.lineItems, { description: '', quantity: 1, unitPrice: 0, taxRate: 0, discount: 0 }]
    }))
  }

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const updated = [...formData.lineItems]
    updated[index] = { ...updated[index], [field]: value }
    setFormData(prev => ({ ...prev, lineItems: updated }))
  }
  
  const removeLineItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== index)
    }))
  }
  
  const calculateTotals = () => {
    let subtotal = 0
    let tax = 0
    let discount = 0
    
    for (const item of formData.lineItems) {
      const itemSubtotal = item.quantity * item.unitPrice
      const itemDiscount = Math.round(itemSubtotal * (item.discount / 100))
      const itemTax = Math.round((itemSubtotal - itemDiscount) * (item.taxRate / 100))
      
      subtotal += itemSubtotal
      discount += itemDiscount
      tax += itemTax
    }
    
    return { subtotal, tax, discount, total: subtotal - discount + tax }
  }
  
  const handleSave = async () => {
    setLoading(true)
    
    try {
      const totals = calculateTotals()
      const selected = clients.find((c: any) => c.id === formData.clientId)
      
      const payload = {
        ...formData,
        ...totals,
        quickbooksCustomerId: selected?.externalId || null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      }
      
      const res = await fetch('/api/recurring-invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      
      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to save recurring invoice')
      }
      
      toast.success('Recurring invoice automation activated!')
      router.push('/dashboard/recurring-invoices')
      router.refresh()
      
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }
  
  const selectedClient = clients.find((c: any) => c.id === formData.clientId)
  const totals = calculateTotals()

  return (
    <div className="max-w-3xl mx-auto">
      {/* Stepper */}
      <div className="flex items-center mb-8">
        {[1, 2, 3, 4].map(s => (
          <div key={s} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step === s ? 'bg-primary text-primary-foreground' : step > s ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
              {step > s ? <CheckCircle2 className="w-5 h-5" /> : s}
            </div>
            {s < 4 && <div className={`w-12 h-1 mx-2 rounded-full ${step > s ? 'bg-primary/20' : 'bg-muted'}`} />}
          </div>
        ))}
      </div>
      
      {/* Step 1: Client */}
      {step === 1 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div>
            <h2 className="text-xl font-medium mb-1">Select Client</h2>
            <p className="text-sm text-muted-foreground mb-6">Choose the client you want to automatically invoice.</p>
            
            <div className="space-y-4">
              {clients.length === 0 ? (
                <div className="p-4 border border-dashed rounded-lg text-center text-muted-foreground text-sm">
                  No clients found. Go to Clients to add one first.
                </div>
              ) : (
                <Select 
                  value={formData.clientId} 
                  onValueChange={(val: string | null) => { if (val) setFormData(prev => ({ ...prev, clientId: val })) }}
                >
                  <SelectTrigger className="w-full h-12 bg-background border-border">
                    <SelectValue placeholder="-- Select a client --" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c: ClientOption) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.company ? `(${c.company})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            {selectedClient && !selectedClient.externalId && hasQuickBooks && (
              <div className="mt-4 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 flex gap-3 text-amber-600">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p className="text-sm">This client is not linked to a QuickBooks customer. The automated sync will fail unless they are mapped first.</p>
              </div>
            )}
          </div>
          
          <div className="flex justify-end pt-6">
            <button 
              disabled={!formData.clientId}
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              Next Step <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      
      {/* Step 2: Schedule */}
      {step === 2 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div>
            <h2 className="text-xl font-medium mb-1">Schedule & Terms</h2>
            <p className="text-sm text-muted-foreground mb-6">When should Aureon generate this invoice?</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2">Schedule Type</label>
                <Select 
                  value={formData.scheduleType}
                  onValueChange={(val: string | null) => { if (val) setFormData(prev => ({ ...prev, scheduleType: val })) }}
                >
                  <SelectTrigger className="w-full h-12 bg-background border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {formData.scheduleType === 'monthly' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Day of Month</label>
                  <input 
                    type="number" min="1" max="31"
                    className="w-full p-3 bg-background border border-border rounded-lg shadow-sm focus:ring-2 focus:ring-primary/50 outline-none"
                    value={formData.scheduleDay}
                    onChange={e => setFormData(prev => ({ ...prev, scheduleDay: parseInt(e.target.value) || 1 }))}
                  />
                  <p className="text-xs text-muted-foreground mt-1">For 31, shorter months will use their last day.</p>
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium mb-2">First Invoice Date</label>
                <input 
                  type="date" 
                  className="w-full p-3 bg-background border border-border rounded-lg shadow-sm focus:ring-2 focus:ring-primary/50 outline-none"
                  value={formData.startDate}
                  onChange={e => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Payment Terms</label>
                <Select 
                  value={formData.paymentTerms}
                  onValueChange={(val: string | null) => { if (val) setFormData(prev => ({ ...prev, paymentTerms: val })) }}
                >
                  <SelectTrigger className="w-full h-12 bg-background border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="due_on_receipt">Due on receipt</SelectItem>
                    <SelectItem value="net_7">Net 7</SelectItem>
                    <SelectItem value="net_14">Net 14</SelectItem>
                    <SelectItem value="net_30">Net 30</SelectItem>
                    <SelectItem value="net_60">Net 60</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          
          <div className="flex justify-between pt-6">
            <button 
              onClick={() => setStep(1)}
              className="flex items-center gap-2 px-5 py-2.5 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button 
              onClick={() => setStep(3)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              Next Step <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      
      {/* Step 3: Template */}
      {step === 3 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div>
            <h2 className="text-xl font-medium mb-1">Invoice Template</h2>
            <p className="text-sm text-muted-foreground mb-6">Set up the line items that will appear on every invoice. You can use variables like {'{{billing_period}}'}</p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Internal Title (e.g., Acme Monthly Retainer)</label>
              <input 
                type="text" 
                placeholder="Acme Monthly Retainer"
                className="w-full p-3 bg-background border border-border rounded-lg shadow-sm focus:ring-2 focus:ring-primary/50 outline-none"
                value={formData.title}
                onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>
            
            <div className="space-y-4 mb-6">
              <label className="block text-sm font-medium">Line Items</label>
              {formData.lineItems.map((item, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-3 items-start p-4 border border-border rounded-lg bg-card/50">
                  <div className="flex-1 w-full">
                    <input 
                      type="text" placeholder="Description"
                      className="w-full p-2 bg-background border border-border rounded-md text-sm shadow-sm focus:ring-2 focus:ring-primary/50 outline-none mb-2"
                      value={item.description}
                      onChange={e => updateLineItem(index, 'description', e.target.value)}
                    />
                    <div className="flex gap-2">
                      <div className="w-20">
                          <input 
                            type="number" placeholder="Qty" min="1"
                            className="w-full p-2 bg-background border border-border rounded-md text-sm shadow-sm focus:ring-2 focus:ring-primary/50 outline-none"
                            value={item.quantity || ''}
                            onChange={e => updateLineItem(index, 'quantity', e.target.value === '' ? 0 : (parseFloat(e.target.value) || 0))}
                          />
                      </div>
                      <div className="flex-1">
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-muted-foreground text-sm">$</span>
                          <input 
                            type="number" placeholder="Unit Price"
                            className="w-full p-2 pl-7 bg-background border border-border rounded-md text-sm shadow-sm focus:ring-2 focus:ring-primary/50 outline-none"
                            value={item.unitPrice ? item.unitPrice / 100 : ''}
                            onChange={e => updateLineItem(index, 'unitPrice', e.target.value === '' ? 0 : Math.round((parseFloat(e.target.value) || 0) * 100))}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => removeLineItem(index)}
                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              
              <button 
                onClick={addLineItem}
                className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add Line Item
              </button>
            </div>
            
            <div className="flex justify-end pt-4 border-t border-border">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Subtotal: ${(totals.subtotal / 100).toFixed(2)}</p>
                <p className="text-lg font-bold text-foreground mt-1">Total: ${(totals.total / 100).toFixed(2)}</p>
              </div>
            </div>
          </div>
          
          <div className="flex justify-between pt-6">
            <button 
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-5 py-2.5 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button 
              disabled={!formData.title || formData.lineItems.length === 0}
              onClick={() => setStep(4)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              Preview & Save <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      
      {/* Step 4: Preview & Settings */}
      {step === 4 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div>
            <h2 className="text-xl font-medium mb-1">Preview & Activate</h2>
            <p className="text-sm text-muted-foreground mb-6">This is how the invoice will look when generated. It will not be created in QuickBooks until the automation runs.</p>

            {/* Invoice Document */}
            <InvoicePreview
              orgName={orgName}
              client={selectedClient}
              startDate={formData.startDate}
              paymentTerms={formData.paymentTerms}
              lineItems={formData.lineItems}
              totals={totals}
            />

            <div className="p-4 bg-muted/50 rounded-lg border border-border mt-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 rounded border-border text-primary focus:ring-primary"
                  checked={formData.autoSend}
                  onChange={e => setFormData(prev => ({ ...prev, autoSend: e.target.checked }))}
                  disabled={!isPro}
                />
                <div>
                  <span className="font-medium block">Automatically send recurring invoices</span>
                  <span className="text-sm text-muted-foreground block">
                    {!isPro ? 'This automation requires a Pro plan.' : 'When enabled, Aureon will generate, sync, and send without requiring approval.'}
                  </span>
                </div>
              </label>
            </div>
          </div>
          
          <div className="flex justify-between pt-6">
            <button 
              onClick={() => setStep(3)}
              className="flex items-center gap-2 px-5 py-2.5 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
              disabled={loading}
            >
              <ArrowLeft className="w-4 h-4" /> Edit
            </button>
            <button 
              onClick={handleSave}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Activating...' : 'Activate Automation'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function formatTermsLabel(terms: string) {
  const map: Record<string, string> = {
    due_on_receipt: 'Due on Receipt',
    net_7: 'Net 7',
    net_14: 'Net 15',
    net_30: 'Net 30',
    net_60: 'Net 60',
  }
  return map[terms] || terms
}

function calcDueDate(startDate: string, terms: string) {
  const d = new Date(startDate)
  if (terms === 'net_7') d.setDate(d.getDate() + 7)
  else if (terms === 'net_14') d.setDate(d.getDate() + 14)
  else if (terms === 'net_30') d.setDate(d.getDate() + 30)
  else if (terms === 'net_60') d.setDate(d.getDate() + 60)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '/')
}

export function InvoicePreview({ orgName, client, startDate, paymentTerms, lineItems, totals }: any) {
  const invoiceDate = startDate
    ? new Date(startDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '/')
    : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '/')
  const dueDate = startDate ? calcDueDate(startDate, paymentTerms) : '—'
  const invoiceNum = `PREVIEW`

  return (
    <div className="bg-white text-gray-900 rounded-xl border border-gray-200 shadow-lg overflow-hidden font-sans">
      {/* Header */}
      <div className="px-10 pt-10 pb-6 flex justify-between items-start">
        <div>
          <p className="font-bold text-base text-gray-900">{orgName || 'Your Company'}</p>
          <p className="text-xs text-gray-500 mt-1 leading-5">
            {client?.address || ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-light text-gray-400 tracking-widest uppercase">Invoice</p>
        </div>
      </div>

      {/* INVOICE label + meta */}
      <div className="px-10 pb-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs font-semibold text-[#0077cc] uppercase tracking-widest mb-2">INVOICE</p>
            <div className="border-t-2 border-gray-200 pt-2">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-1">INVOICE TO</p>
              <p className="font-bold text-sm text-gray-900">{client?.name || '—'}</p>
              {client?.company && <p className="text-xs text-gray-500">{client.company}</p>}
              {client?.email && <p className="text-xs text-gray-400">{client.email}</p>}
            </div>
          </div>
          <div className="text-right">
            <table className="text-xs text-right">
              <tbody>
                <tr>
                  <td className="text-gray-500 pr-6 py-0.5">INVOICE</td>
                  <td className="font-semibold text-gray-900">{invoiceNum}</td>
                </tr>
                <tr>
                  <td className="text-gray-500 pr-6 py-0.5">DATE</td>
                  <td className="font-semibold text-gray-900">{invoiceDate}</td>
                </tr>
                <tr>
                  <td className="text-gray-500 pr-6 py-0.5">TERMS</td>
                  <td className="font-semibold text-gray-900">{formatTermsLabel(paymentTerms)}</td>
                </tr>
                <tr>
                  <td className="text-gray-500 pr-6 py-0.5">DUE DATE</td>
                  <td className="font-semibold text-gray-900">{dueDate}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-[#eaf4fb] text-[#0077cc] uppercase tracking-wider">
            <th className="px-10 py-2.5 text-left font-semibold">Date</th>
            <th className="px-4 py-2.5 text-left font-semibold">Description</th>
            <th className="px-4 py-2.5 text-center font-semibold">Qty</th>
            <th className="px-4 py-2.5 text-right font-semibold">Rate</th>
            <th className="px-10 py-2.5 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(lineItems || []).map((item: any, i: number) => (
            <tr key={i} className="border-b border-dashed border-gray-100 last:border-0">
              <td className="px-10 py-3 text-gray-400">{invoiceDate}</td>
              <td className="px-4 py-3">
                <p className="font-medium text-gray-800">{item.description || '—'}</p>
              </td>
              <td className="px-4 py-3 text-center text-gray-700">{item.quantity}</td>
              <td className="px-4 py-3 text-right text-gray-700">{(item.unitPrice / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td className="px-10 py-3 text-right text-gray-700">{((item.quantity * item.unitPrice) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Balance Due */}
      <div className="px-10 py-6 flex justify-end">
        <div className="text-right">
          <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Balance Due</p>
          <p className="text-xl font-bold text-gray-900">
            USD {((totals?.total || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>
    </div>
  )
}
