/** Money helpers and equal-split for checkout payment modes. */

export type PaymentSplitMode = 'full' | 'manual' | 'equal' | 'byItems'

export const PAYMENT_SPLIT_MODE_OPTIONS: Array<{ value: PaymentSplitMode; label: string }> = [
  { value: 'full', label: 'Pago único' },
  { value: 'manual', label: 'Por montos' },
  { value: 'equal', label: 'Partes iguales' },
  { value: 'byItems', label: 'Por productos' },
]

export const MIN_EQUAL_PAYERS = 2
export const MAX_EQUAL_PAYERS = 20

/** Soft accent colors for payers in “por productos” (Mantine color names). */
export const BY_ITEMS_PAYER_COLORS = [
  'blue',
  'teal',
  'orange',
  'violet',
  'grape',
  'cyan',
  'pink',
  'lime',
] as const

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/** COP cash-friendly step for equal shares (last payer keeps leftover). */
export const EQUAL_SPLIT_STEP = 100

/**
 * Split `total` into `payerCount` parts rounded down to $100.
 * The last payer receives the remainder so the sum always equals `total`.
 */
export function splitEqualAmounts(total: number, payerCount: number): number[] {
  const n = Math.floor(payerCount)
  if (n < 1) return []

  const due = roundMoney(total)
  if (n === 1) return [due]

  const base = Math.floor(due / n / EQUAL_SPLIT_STEP) * EQUAL_SPLIT_STEP
  const amounts = Array.from({ length: n }, () => base)
  const allocated = roundMoney(base * (n - 1))
  amounts[n - 1] = roundMoney(due - allocated)
  return amounts
}

/**
 * Live “por productos” amounts: each payer pays
 * (their items / full bill subtotal) × totalDue.
 *
 * While products remain unassigned, amounts grow as items are claimed and the
 * sum stays below totalDue. When `finalizeRemainder` is true (all assigned),
 * the last positive share absorbs rounding so the sum equals totalDue exactly.
 */
export function allocateByItemShares(
  shares: number[],
  billSubtotal: number,
  totalDue: number,
  finalizeRemainder = false,
): number[] {
  const n = shares.length
  if (n === 0) return []

  const due = roundMoney(totalDue)
  const base = roundMoney(billSubtotal)
  if (base <= 0 || due <= 0) return Array.from({ length: n }, () => 0)

  const amounts = shares.map((share) =>
    share > 0 ? roundMoney((share / base) * due) : 0,
  )

  if (!finalizeRemainder) return amounts

  let remainderIndex = -1
  for (let i = n - 1; i >= 0; i--) {
    if (shares[i]! > 0) {
      remainderIndex = i
      break
    }
  }
  if (remainderIndex < 0) return amounts

  const others = amounts.reduce(
    (s, amount, i) => (i === remainderIndex ? s : roundMoney(s + amount)),
    0,
  )
  amounts[remainderIndex] = roundMoney(due - others)
  return amounts
}

/** @deprecated Prefer allocateByItemShares with the full bill subtotal. */
export function allocateProportionalAmounts(shares: number[], totalDue: number): number[] {
  const shareSum = shares.reduce((s, x) => s + x, 0)
  return allocateByItemShares(shares, shareSum, totalDue, true)
}

/** One QR per distinct transfer amount. `shares` is how many payments reuse that code. */
export function transferQrAmounts(
  rows: Array<{ method: number; amount: number }>,
  transferMethod: number,
): Array<{ amount: number; shares: number }> {
  const counts = new Map<number, number>()
  for (const row of rows) {
    if (row.method !== transferMethod || row.amount <= 0) continue
    const cents = Math.round(row.amount * 100)
    counts.set(cents, (counts.get(cents) ?? 0) + 1)
  }
  return [...counts.entries()].map(([cents, shares]) => ({
    amount: cents / 100,
    shares,
  }))
}
