// scripts/apply-migration.ts
import { config } from 'dotenv'
config({ path: '.env.local' })

import postgres from 'postgres'

const sql = postgres(process.env.DATABASE_URL!, { ssl: 'require' })

async function main() {
  console.log('Checking existing columns on organizations...')
  
  const cols = await sql`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'organizations' AND table_schema = 'public'
    ORDER BY column_name
  `
  console.log('Current columns:', cols.map((c: any) => c.column_name))
  
  const hasNovaRules = cols.some((c: any) => c.column_name === 'nova_custom_rules')
  const hasWhiteLabel = cols.some((c: any) => c.column_name === 'white_label_emails')
  const hasInvites = await sql`
    SELECT 1 FROM information_schema.tables 
    WHERE table_name = 'invites' AND table_schema = 'public'
  `

  console.log('\nMissing nova_custom_rules:', !hasNovaRules)
  console.log('Missing white_label_emails:', !hasWhiteLabel)
  console.log('invites table exists:', hasInvites.length > 0)

  if (!hasNovaRules) {
    console.log('\nAdding nova_custom_rules column...')
    await sql`ALTER TABLE "organizations" ADD COLUMN "nova_custom_rules" text`
    console.log('Done.')
  }
  
  if (!hasWhiteLabel) {
    console.log('\nAdding white_label_emails column...')
    await sql`ALTER TABLE "organizations" ADD COLUMN "white_label_emails" boolean DEFAULT false NOT NULL`
    console.log('Done.')
  }

  if (hasInvites.length === 0) {
    console.log('\nCreating invites table...')
    await sql`
      CREATE TABLE "invites" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid NOT NULL,
        "email" text NOT NULL,
        "role" text DEFAULT 'member' NOT NULL,
        "token" varchar(255) NOT NULL,
        "status" text DEFAULT 'pending' NOT NULL,
        "expires_at" timestamp NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "invites_token_unique" UNIQUE("token")
      )
    `
    await sql`
      ALTER TABLE "invites" 
      ADD CONSTRAINT "invites_organization_id_organizations_id_fk" 
      FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade
    `
    console.log('Done.')
  }

  // Apply indexes (safe to run with IF NOT EXISTS)
  console.log('\nApplying indexes...')
  try { await sql`CREATE INDEX IF NOT EXISTS "approvals_org_status_idx" ON "approval_requests" USING btree ("organization_id","status")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "approvals_created_at_idx" ON "approval_requests" USING btree ("created_at")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "clients_org_idx" ON "clients" USING btree ("organization_id")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "clients_external_idx" ON "clients" USING btree ("external_provider","external_id")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "invoices_org_idx" ON "invoices" USING btree ("organization_id")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON "invoices" USING btree ("organization_id","status")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "invoices_due_date_idx" ON "invoices" USING btree ("due_date")` } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS "invoices_external_idx" ON "invoices" USING btree ("external_provider","external_id")` } catch {}
  
  console.log('\n✅ Migration complete!')

  await sql.end()
}

main().catch(async (e) => {
  console.error('Error:', e.message)
  await sql.end()
  process.exit(1)
})
