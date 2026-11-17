import { config } from 'dotenv';
import postgres from 'postgres';

config({ path: '.env.local' });

const sql = postgres(process.env.DATABASE_URL!);

async function fullSync() {
  console.log('Running full schema sync...\n');

  // invoices - ensure all columns exist
  await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP`;
  await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS external_id VARCHAR(255)`;
  await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS external_provider VARCHAR(50)`;
  await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS external_updated_at TIMESTAMP`;
  await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS sync_source VARCHAR(50) DEFAULT 'manual'`;
  console.log('✓ invoices');

  // clients - ensure all columns exist
  await sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS external_id VARCHAR(255)`;
  await sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS external_provider VARCHAR(50)`;
  await sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS external_updated_at TIMESTAMP`;
  await sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS sync_source VARCHAR(50) DEFAULT 'manual'`;
  console.log('✓ clients');

  // approval_requests - snoozed_until and idempotency_key
  await sql`ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS snoozed_until TIMESTAMP`;
  await sql`ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255)`;
  console.log('✓ approval_requests');

  // payment_promises - updatedAt
  await sql`ALTER TABLE payment_promises ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()`;
  console.log('✓ payment_promises');

  // recommendations - all columns
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS suggested_action TEXT`;
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS related_entity_type TEXT`;
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS related_entity_id UUID`;
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS deduplication_key VARCHAR(255)`;
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS dismissed_at TIMESTAMP`;
  await sql`ALTER TABLE recommendations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()`;
  console.log('✓ recommendations');

  // organizations - billing columns
  await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'active'`;
  await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'free'`;
  await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS provider_customer_id VARCHAR(255)`;
  await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS provider_subscription_id VARCHAR(255)`;
  await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMP`;
  console.log('✓ organizations');

  // integrations table (create if not exists)
  await sql`
    CREATE TABLE IF NOT EXISTS integrations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      provider VARCHAR(50) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'disconnected',
      external_account_id VARCHAR(255),
      external_company_name TEXT,
      access_token_encrypted TEXT,
      refresh_token_encrypted TEXT,
      token_expires_at TIMESTAMP,
      last_synced_at TIMESTAMP,
      last_sync_status VARCHAR(50),
      last_sync_error TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;
  console.log('✓ integrations');

  // RLS (Row Level Security) Enforcement
  console.log('\nEnforcing Row Level Security (RLS)...');
  const tables = await sql`
    SELECT tablename 
    FROM pg_catalog.pg_tables 
    WHERE schemaname = 'public';
  `;
  
  for (const table of tables) {
    console.log(`Enabling RLS on ${table.tablename}...`);
    await sql.unsafe(`ALTER TABLE "${table.tablename}" ENABLE ROW LEVEL SECURITY;`);
    
    // Check if organization_id exists in the table to create a generic policy
    const columns = await sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = ${table.tablename} AND column_name = 'organization_id';
    `;
    
    if (columns.length > 0) {
      console.log(`Adding organization_id policy for ${table.tablename}...`);
      await sql.unsafe(`DROP POLICY IF EXISTS "Tenant Isolation Policy" ON "${table.tablename}";`);
      await sql.unsafe(`
        CREATE POLICY "Tenant Isolation Policy" ON "${table.tablename}" 
        FOR ALL 
        USING (organization_id = (select auth.jwt()->>'organization_id')::uuid);
      `);
    }
  }

  await sql.end();
  console.log('\n✅ Full schema sync and RLS enforcement complete!');
}

fullSync().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
