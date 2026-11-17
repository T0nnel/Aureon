import { config } from 'dotenv'
config({ path: '.env.local' })
import postgres from 'postgres'
import fs from 'fs'

const sql = postgres(process.env.DATABASE_URL!, { ssl: 'require' })

async function main() {
  const query = fs.readFileSync('supabase/migrations/0002_big_shocker.sql', 'utf8')
  
  // Split by statement-breakpoint
  const statements = query.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)
  
  for (let i = 0; i < statements.length; i++) {
    console.log(`Executing statement ${i + 1}/${statements.length}...`)
    try {
      await sql.unsafe(statements[i])
    } catch (err: any) {
      if (err.message.includes('already exists') || err.message.includes('multiple primary keys')) {
        console.log('Skipping (already exists)')
      } else {
        throw err
      }
    }
  }
  console.log('✅ Migration complete!')
  await sql.end()
}

main().catch(async (e) => {
  console.error('Error:', e.message)
  await sql.end()
  process.exit(1)
})
