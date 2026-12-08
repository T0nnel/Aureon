import { describe, expect, it } from 'vitest'
import {
  convertPrice,
  countryFromLocale,
  countryFromTimezone,
  currencyForCountry,
  detectCountryFromHeaders,
  formatCurrency,
} from '@/lib/currency'

describe('currency localization', () => {
  it('maps countries to expected currencies', () => {
    expect(currencyForCountry('KE')).toBe('KES')
    expect(currencyForCountry('NG')).toBe('NGN')
    expect(currencyForCountry('GB')).toBe('GBP')
    expect(currencyForCountry('DE')).toBe('EUR')
    expect(currencyForCountry('US')).toBe('USD')
    expect(currencyForCountry('ZZ')).toBe('USD')
  })

  it('detects country from proxy headers and falls back to accept-language', () => {
    const cf = new Headers({ 'cf-ipcountry': 'KE' })
    expect(detectCountryFromHeaders(cf)).toBe('KE')

    const vercel = new Headers({ 'x-vercel-ip-country': 'NG' })
    expect(detectCountryFromHeaders(vercel)).toBe('NG')

    const lang = new Headers({ 'accept-language': 'en-GB,en;q=0.9' })
    expect(detectCountryFromHeaders(lang)).toBe('GB')

    const empty = new Headers()
    expect(detectCountryFromHeaders(empty)).toBeNull()
  })

  it('extracts country from timezone and locale', () => {
    expect(countryFromTimezone('Africa/Nairobi')).toBe('KE')
    expect(countryFromTimezone('Europe/London')).toBe('GB')
    expect(countryFromLocale('en-KE')).toBe('KE')
    expect(countryFromLocale('en')).toBeNull()
  })

  it('converts between KES base and other currencies cleanly', () => {
    expect(convertPrice(6300, 'KES', 'KES')).toBe(6300)
    expect(convertPrice(6300, 'KES', 'USD')).toBe(49)
    expect(convertPrice(6300, 'KES', 'GBP')).toBe(39)
    expect(convertPrice(6300, 'KES', 'NGN')).toBe(78150)
  })

  it('formats currency strings', () => {
    expect(formatCurrency(49, 'USD')).toBe('$49')
    expect(formatCurrency(6300, 'KES')).toContain('6,300')
  })
})
