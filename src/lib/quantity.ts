import { MONEY_LOCALE } from './money'

/**
 * Formats stock / line quantities with Colombian Spanish thousand separators
 * (e.g. 1234.5 → "1.234,5"). Null/undefined → "—".
 */
export function formatQuantity(value: number | null | undefined): string {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString(MONEY_LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  })
}
