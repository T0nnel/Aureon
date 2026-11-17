import { db } from '@/db'
import { recommendations, invoices, clients } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { Invoice, Client, calculateInvoiceRisk, calculateClientReliability } from './financial-intelligence'
import { randomUUID } from 'crypto'

export interface StructuredFact {
  type: string
  priority: string
  title: string
  suggestedAction: string
  relatedEntityType: string
  relatedEntityId: string
  deduplicationKey: string
  context: any // Data to pass to Python for explanation generation
}

/**
 * 1. Takes all invoices and clients for an organization
 * 2. Applies deterministic rules to generate "Structured Facts"
 * 3. Calls Python to get a human explanation
 * 4. Persists the recommendation to the database safely using deduplication keys
 */
export async function generateAndPersistRecommendations(orgId: string, orgInvoices: Invoice[], orgClients: Client[]) {
  const facts: StructuredFact[] = []
  
  // Create a client lookup for quick access
  const clientMap = new Map<string, Client>()
  const clientInvoicesMap = new Map<string, Invoice[]>()
  
  for (const c of orgClients) {
    clientMap.set(c.id, c)
    clientInvoicesMap.set(c.id, [])
  }
  
  for (const inv of orgInvoices) {
    if (clientInvoicesMap.has(inv.clientId)) {
      clientInvoicesMap.get(inv.clientId)!.push(inv)
    }
  }

  const now = new Date()
  const todayStr = now.toISOString().split('T')[0]

  // Rule 1: High Risk Overdue Invoices
  for (const inv of orgInvoices) {
    if (inv.status === 'paid') continue

    const c = clientMap.get(inv.clientId)
    if (!c) continue

    const clientInvoices = clientInvoicesMap.get(c.id) || []
    const reliability = calculateClientReliability(clientInvoices)
    const risk = calculateInvoiceRisk(inv, reliability)
    const daysOverdue = inv.status === 'overdue' 
      ? Math.floor((now.getTime() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24))
      : 0

    if (risk === 'HIGH' && daysOverdue > 0) {
      facts.push({
        type: 'HIGH_RISK_INVOICE',
        priority: 'HIGH',
        title: `High Risk Invoice: #${inv.invoiceNumber}`,
        suggestedAction: 'Review Invoice',
        relatedEntityType: 'invoice',
        relatedEntityId: inv.id,
        // Deduplicate per invoice, per week roughly, or just per invoice if it's still HIGH risk
        deduplicationKey: `HIGH_RISK_INVOICE_${inv.id}_${todayStr}`,
        context: {
          clientName: c.name,
          invoiceNumber: inv.invoiceNumber,
          amountFormatted: `$${(inv.amount / 100).toFixed(2)}`,
          daysOverdue,
          clientReliability: reliability
        }
      })
    } else if (risk === 'MEDIUM' && daysOverdue > 0) {
      facts.push({
        type: 'OVERDUE_INVOICE',
        priority: 'MEDIUM',
        title: `Overdue Invoice: #${inv.invoiceNumber}`,
        suggestedAction: 'Generate Follow-up',
        relatedEntityType: 'invoice',
        relatedEntityId: inv.id,
        deduplicationKey: `OVERDUE_INVOICE_${inv.id}_${todayStr}`,
        context: {
          clientName: c.name,
          invoiceNumber: inv.invoiceNumber,
          amountFormatted: `$${(inv.amount / 100).toFixed(2)}`,
          daysOverdue,
          clientReliability: reliability
        }
      })
    }
  }

  // Add more rules here (e.g. PAYMENT_PROMISE_MISSED)

  // Persist facts
  for (const fact of facts) {
    // Check if recommendation already exists for today
    const existing = await db.query.recommendations.findFirst({
      where: eq(recommendations.deduplicationKey, fact.deduplicationKey)
    })

    if (!existing) {
      // Get human explanation from Python
      let explanation = `This item requires your attention.`
      try {
        const aiResponse = await fetch(`${process.env.NOVA_AI_URL || 'http://127.0.0.1:8000'}/explain-recommendation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-nova-secret': process.env.NOVA_AI_SECRET || ''
          },
          body: JSON.stringify(fact)
        })

        if (aiResponse.ok) {
          const data = await aiResponse.json()
          explanation = data.explanation || explanation
        }
      } catch (e) {
        console.error('Failed to get explanation from Nova', e)
        // Fallback deterministic explanations
        if (fact.type === 'HIGH_RISK_INVOICE') {
          explanation = `Invoice #${fact.context.invoiceNumber} for ${fact.context.amountFormatted} is ${fact.context.daysOverdue} days overdue and requires immediate attention.`
        } else if (fact.type === 'OVERDUE_INVOICE') {
          explanation = `Invoice #${fact.context.invoiceNumber} for ${fact.context.amountFormatted} is ${fact.context.daysOverdue} days overdue.`
        }
      }

      await db.insert(recommendations).values({
        id: randomUUID(),
        organizationId: orgId,
        type: fact.type,
        priority: fact.priority,
        title: fact.title,
        explanation,
        suggestedAction: fact.suggestedAction,
        relatedEntityType: fact.relatedEntityType,
        relatedEntityId: fact.relatedEntityId,
        deduplicationKey: fact.deduplicationKey,
      }).onConflictDoNothing({ target: recommendations.deduplicationKey })
    }
  }
}
