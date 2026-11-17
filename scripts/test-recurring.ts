import { config } from 'dotenv'
config({ path: '.env.local' })

async function main() {
  const { db } = await import('@/db')
  const { organizations } = await import('@/db/schema')
  const { processRecurringInvoices } = await import('@/lib/recurring-cron')

  const orgs = await db.select().from(organizations)
  console.log(`Found ${orgs.length} organizations. Processing recurring invoices...`)
  
  for (const org of orgs) {
    console.log(`Processing ${org.name} (${org.id})...`)
    try {
      await processRecurringInvoices(org.id)
      console.log(`✅ Success for ${org.name}`)
    } catch (e: any) {
      console.error(`❌ Error for ${org.name}:`, e.message)
    }
  }
  
  console.log('Done.')
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
