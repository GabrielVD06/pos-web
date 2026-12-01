/** Minimum allowed quantity per ingredient in a product recipe. */
export const MIN_RECIPE_QUANTITY = 0.0001

export function isValidRecipeQuantity(quantity: number): boolean {
  return Number.isFinite(quantity) && quantity >= MIN_RECIPE_QUANTITY
}

export function parseRecipeQuantity(value: string | number | undefined | null): number | null {
  if (value === '' || value === null || value === undefined) return null
  const n = typeof value === 'number' ? value : Number(value)
  return isValidRecipeQuantity(n) ? n : null
}

export function lineCost(quantity: number, unitCost: number | null | undefined): number {
  return quantity * (unitCost ?? 0)
}

export function totalCost(
  lines: { quantity: number; unitCost?: number | null }[],
): number {
  return lines.reduce((sum, line) => sum + lineCost(line.quantity, line.unitCost), 0)
}

export { formatMoney, formatUnitCost } from './money'
