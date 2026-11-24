const enabled = process.env.AUREON_SCAN_ENABLED === 'true'
if (!enabled) {
  console.error('Aureon scan is disabled. Set AUREON_SCAN_ENABLED=true only after sandbox validation.')
  process.exit(2)
}

const appUrlValue = process.env.AUREON_APP_URL
const cronSecret = process.env.CRON_SECRET
if (!appUrlValue || !cronSecret) {
  console.error('AUREON_APP_URL and CRON_SECRET are required.')
  process.exit(2)
}

let appUrl
try {
  appUrl = new URL(appUrlValue)
} catch {
  console.error('AUREON_APP_URL must be a valid HTTPS URL.')
  process.exit(2)
}
if (appUrl.protocol !== 'https:') {
  console.error('AUREON_APP_URL must use HTTPS.')
  process.exit(2)
}

const scanUrl = new URL('/api/cron/scan', appUrl)
let cursor = 0
let batches = 0
const maxBatches = 100

while (batches < maxBatches) {
  if (cursor > 0) scanUrl.searchParams.set('cursor', String(cursor))
  else scanUrl.searchParams.delete('cursor')

  let response
  try {
    response = await fetch(scanUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cronSecret}` },
      signal: AbortSignal.timeout(55_000),
    })
  } catch (error) {
    console.error(`Aureon scan request failed: ${error instanceof Error ? error.message : 'network error'}`)
    process.exit(1)
  }

  if (!response.ok) {
    console.error(`Aureon scan failed with HTTP ${response.status}; inspect Render logs for details.`)
    process.exit(1)
  }

  let result
  try {
    result = await response.json()
  } catch {
    console.error('Aureon scan returned invalid JSON.')
    process.exit(1)
  }

  batches += 1
  const nextCursor = result.nextCursor
  const processed = Number(result.processed) || 0
  const orgsScanned = Number(result.orgsScanned) || 0
  const errorCount = Array.isArray(result.orgErrors) ? result.orgErrors.length : 0
  console.log(`Scan batch ${batches}: orgs=${orgsScanned}, approvals=${processed}, errors=${errorCount}`)

  if (nextCursor === null || nextCursor === undefined) {
    console.log('Aureon scan completed.')
    process.exit(errorCount > 0 ? 1 : 0)
  }

  const parsedCursor = Number(nextCursor)
  if (!Number.isInteger(parsedCursor) || parsedCursor <= cursor) {
    console.error('Aureon scan cursor did not advance; stopping to prevent an infinite retry loop.')
    process.exit(1)
  }
  cursor = parsedCursor
}

console.error(`Aureon scan stopped after the safety limit of ${maxBatches} batches.`)
process.exit(1)
