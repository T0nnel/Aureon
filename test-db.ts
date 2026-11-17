import 'dotenv/config'
import postgres from 'postgres'

async function check() {
  const sql = postgres(process.env.DATABASE_URL!)
  try {
    const res = await sql`select * from users limit 1`
    console.log("Success:", res)
  } catch (err: any) {
    console.error("Postgres Error:", err.message)
    console.error("Code:", err.code)
  }
  process.exit(0)
}

check()
