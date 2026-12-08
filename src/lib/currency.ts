/**
 * Country-based currency detection and approximate display conversion for /pricing.
 *
 * Paystack bills in the merchant's configured currency (PAYSTACK_CURRENCY / PAYSTACK_PRO_PRICE).
 * This module converts that base price into the visitor's local currency for display and
 * pairs it with a clear "Billed as <base>" note when the currencies differ.
 */

export const SUPPORTED_CURRENCIES = [
  'USD',
  'KES',
  'NGN',
  'GHS',
  'ZAR',
  'UGX',
  'TZS',
  'RWF',
  'GBP',
  'EUR',
  'CAD',
  'AUD',
  'INR',
  'AED',
  'JPY',
] as const

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number]

/** Approximate units per 1 USD for display conversion. */
const USD_RATES: Record<SupportedCurrency, number> = {
  USD: 1,
  KES: 129,
  NGN: 1600,
  GHS: 15.5,
  ZAR: 18,
  UGX: 3700,
  TZS: 2650,
  RWF: 1350,
  GBP: 0.79,
  EUR: 0.92,
  CAD: 1.39,
  AUD: 1.54,
  INR: 84,
  AED: 3.67,
  JPY: 150,
}

const EUROZONE_COUNTRIES = [
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK',
]

const COUNTRY_TO_CURRENCY: Record<string, SupportedCurrency> = {
  KE: 'KES',
  NG: 'NGN',
  GH: 'GHS',
  ZA: 'ZAR',
  UG: 'UGX',
  TZ: 'TZS',
  RW: 'RWF',
  US: 'USD',
  GB: 'GBP',
  UK: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  IN: 'INR',
  AE: 'AED',
  JP: 'JPY',
  ...Object.fromEntries(EUROZONE_COUNTRIES.map((c) => [c, 'EUR' as const])),
}

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Africa/Nairobi': 'KE',
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Johannesburg': 'ZA',
  'Africa/Kampala': 'UG',
  'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kigali': 'RW',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Amsterdam': 'NL',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Tokyo': 'JPY',
}

export function currencyForCountry(countryCode: string | null | undefined): SupportedCurrency {
  if (!countryCode) return 'USD'
  const code = countryCode.trim().toUpperCase()
  return COUNTRY_TO_CURRENCY[code] ?? 'USD'
}

export function countryFromTimezone(tz: string | null | undefined): string | null {
  if (!tz) return null
  if (TIMEZONE_TO_COUNTRY[tz]) return TIMEZONE_TO_COUNTRY[tz]
  if (tz.startsWith('America/')) return 'US'
  if (tz.startsWith('Europe/')) return 'DE'
  return null
}

export function countryFromLocale(locale: string | null | undefined): string | null {
  if (!locale) return null
  // Extract region subtag like en-KE, fr-FR, en_US
  const first = locale.split(',')[0]?.split(';')[0]?.trim()
  if (!first) return null
  const match = first.match(/[-_]([A-Za-z]{2})\b/)
  return match ? match[1].toUpperCase() : null
}

export function detectCountryFromHeaders(hdrs: { get(name: string): string | null }): string | null {
  const geoHeaders = [
    'cf-ipcountry',
    'x-vercel-ip-country',
    'x-country-code',
    'x-geo-country',
  ]
  for (const name of geoHeaders) {
    const val = hdrs.get(name)?.trim().toUpperCase()
    if (val && val !== 'XX' && val !== 'T1' && /^[A-Z]{2}$/.test(val)) {
      return val
    }
  }
  return countryFromLocale(hdrs.get('accept-language'))
}

export function convertPrice(amount: number, fromCurrency: string, toCurrency: string): number {
  const from = fromCurrency.toUpperCase() as SupportedCurrency
  const to = toCurrency.toUpperCase() as SupportedCurrency
  if (from === to) return Math.round(amount)

  const fromRate = USD_RATES[from]
  const toRate = USD_RATES[to]
  if (!fromRate || !toRate) return Math.round(amount)

  const usdAmount = amount / fromRate
  const converted = usdAmount * toRate

  // Round larger-denomination currencies (e.g. KES, NGN, UGX) to nearest 50 for clean display
  if (toRate >= 50) {
    return Math.max(1, Math.round(converted / 50) * 50)
  }
  return Math.max(1, Math.round(converted))
}

export function formatCurrency(amount: number, currency: string): string {
  const code = currency.toUpperCase()
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${code} ${amount.toLocaleString('en-US')}`
  }
}
