import 'dotenv/config'
import postgres from 'postgres'

async function enableRLS() {
  const sql = postgres(process.env.DATABASE_URL!)
  try {
    // Get all tables in the public schema
    const tables = await sql`
      SELECT tablename 
      FROM pg_catalog.pg_tables 
      WHERE schemaname = 'public';
    `
    
    for (const table of tables) {
      console.log(`Enabling RLS on ${table.tablename}...`)
      await sql.unsafe(`ALTER TABLE "${table.tablename}" ENABLE ROW LEVEL SECURITY;`)
      
      // Check if organization_id exists in the table to create a generic policy
      const columns = await sql`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = ${table.tablename} AND column_name = 'organization_id';
      `
      
      if (columns.length > 0) {
        console.log(`Adding organization_id policy for ${table.tablename}...`)
        // Drop it first just in case
        await sql.unsafe(`DROP POLICY IF EXISTS "Tenant Isolation Policy" ON "${table.tablename}";`)
        await sql.unsafe(`
          CREATE POLICY "Tenant Isolation Policy" ON "${table.tablename}" 
          FOR ALL 
          USING (organization_id = (select auth.jwt()->>'organization_id')::uuid);
        `)
      }
    }
    
    console.log('✅ RLS successfully enabled on all tables.')
  } catch (err: any) {
    console.error('Error:', err.message)
  } finally {
    await sql.end()
  }
}

enableRLS()
