import { config } from 'dotenv';
import postgres from 'postgres';

config({ path: '.env.local' });

const sql = postgres(process.env.DATABASE_URL!);

async function check() {
  // Try selecting snoozed_until directly
  try {
    const result = await sql`SELECT id, snoozed_until FROM approval_requests LIMIT 1`;
    console.log('✓ snoozed_until is accessible:', result);
  } catch (e: any) {
    console.error('✗ Error selecting snoozed_until:', e.message);
  }

  // Check what schema the table is in
  const schemas = await sql`
    SELECT table_schema, table_name 
    FROM information_schema.tables 
    WHERE table_name = 'approval_requests'
  `;
  console.log('Table schemas:', schemas);

  // Check search_path
  const searchPath = await sql`SHOW search_path`;
  console.log('search_path:', searchPath);

  await sql.end();
}

check().catch(console.error);
