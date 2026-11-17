/**
 * Aureon Admin Seed Script
 * =========================
 * Creates a pre-confirmed admin user in Supabase, bypassing email verification.
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local
 *
 * Usage:
 *   npx tsx scripts/seed-admin.ts
 */

import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

// ─── Credentials you want to use ─────────────────────────────────────────────
const ADMIN_EMAIL    = 'admin@aureon.dev'
const ADMIN_PASSWORD = 'aureon-admin-2024!'
// ─────────────────────────────────────────────────────────────────────────────

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('\n❌  Missing env vars.')
  console.error('   Make sure .env.local has:')
  console.error('   NEXT_PUBLIC_SUPABASE_URL=...')
  console.error('   SUPABASE_SERVICE_ROLE_KEY=...\n')
  console.error('   You can get the service role key from:')
  console.error('   Supabase Dashboard → Project Settings → API → service_role\n')
  process.exit(1)
}

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

async function main() {
  console.log('\n🌱  Aureon Admin Seed Script')
  console.log('────────────────────────────')
  console.log(`   Supabase URL : ${SUPABASE_URL}`)
  console.log(`   Admin email  : ${ADMIN_EMAIL}\n`)

  // 1. Check if user already exists
  const { data: existingUsers } = await adminClient.auth.admin.listUsers()
  const existing = existingUsers?.users?.find(u => u.email === ADMIN_EMAIL)

  if (existing) {
    console.log('✅  Admin user already exists — updating password...')
    await adminClient.auth.admin.updateUserById(existing.id, {
      password: ADMIN_PASSWORD,
      email_confirm: true,
    })
    console.log('✅  Password updated successfully.\n')
  } else {
    // 2. Create the user with email already confirmed
    const { data, error } = await adminClient.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true, // ← bypasses email verification
      user_metadata: {
        full_name: 'Aureon Admin',
      },
    })

    if (error) {
      console.error('❌  Failed to create admin user:', error.message)
      process.exit(1)
    }

    console.log(`✅  Admin user created: ${data.user?.id}\n`)
  }

  console.log('═══════════════════════════════════════')
  console.log('  🔑  YOUR ADMIN CREDENTIALS')
  console.log('═══════════════════════════════════════')
  console.log(`  Email    : ${ADMIN_EMAIL}`)
  console.log(`  Password : ${ADMIN_PASSWORD}`)
  console.log('═══════════════════════════════════════')
  console.log('\n  👉  Go to: http://localhost:3000/login')
  console.log('      Use the "Sign In" tab\n')
}

main().catch(e => {
  console.error('Unexpected error:', e)
  process.exit(1)
})
