'use client'

import { useEffect, useState } from 'react'
import {
  SUPPORTED_CURRENCIES,
  SupportedCurrency,
  convertPrice,
  countryFromLocale,
  countryFromTimezone,
  currencyForCountry,
  formatCurrency,
} from '@/lib/currency'

interface LocalizedProPriceProps {
  baseCurrency: string
  baseMajor: number
  initialCountry: string | null
}

export function LocalizedProPrice({
  baseCurrency,
  baseMajor,
  initialCountry,
}: LocalizedProPriceProps) {
  const initialCurrency: SupportedCurrency = initialCountry
    ? currencyForCountry(initialCountry)
    : (SUPPORTED_CURRENCIES.includes(baseCurrency.toUpperCase() as SupportedCurrency)
        ? (baseCurrency.toUpperCase() as SupportedCurrency)
        : 'USD')

  const [currency, setCurrency] = useState<SupportedCurrency>(initialCurrency)

  useEffect(() => {
    if (initialCountry) return
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const detected =
      countryFromTimezone(tz) ?? countryFromLocale(navigator.language)
    if (detected) {
      setCurrency(currencyForCountry(detected))
    }
  }, [initialCountry])

  const displayAmount = convertPrice(baseMajor, baseCurrency, currency)
  const formattedDisplay = formatCurrency(displayAmount, currency)
  const normalizedBase = baseCurrency.toUpperCase()
  const isDifferentFromBase = currency !== normalizedBase

  return (
    <div>
      <div className="mt-4 flex items-baseline gap-2 flex-wrap">
        <span className="text-4xl sm:text-5xl font-extrabold">{formattedDisplay}</span>
        <span className="text-xl font-medium text-muted-foreground">/month</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {isDifferentFromBase
            ? `Billed as ${formatCurrency(baseMajor, normalizedBase)}/mo at checkout`
            : `Billed in ${normalizedBase}`}
        </span>
        <label className="inline-flex items-center gap-1">
          <span className="sr-only">Display currency</span>
          <select
            aria-label="Display currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
            className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {SUPPORTED_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
