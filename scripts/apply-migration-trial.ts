import postgres from 'postgres'
import { config } from 'dotenv'
config({ path: '.env.local' })

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL is missing')
  }

  const sql = postgres(connectionString, { max: 1 })

  try {
    console.log('Applying migration updates...')

    await sql`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "trial_started_at" timestamp;`
    await sql`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "trial_ends_at" timestamp;`
    
    console.log('Added trial columns to organizations table.')

  } catch (error) {
    console.error('Migration failed:', error)
  } finally {
    await sql.end()
  }
}

main()
