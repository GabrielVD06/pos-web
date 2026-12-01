import type { SalesOrderLine, SalesOrderLineExcluded } from '../../api/types'

export function isPendingKitchenLine(line: SalesOrderLine) {
  return line.sentToKitchenAtUtc == null && line.quantity > 0
}

export function isActiveOrderLine(line: SalesOrderLine) {
  return line.quantity > 0
}

export function isCancelledOrderLine(line: SalesOrderLine) {
  return line.quantity <= 0 && (line.cancelledQuantity ?? 0) > 0
}

export function splitOrderLines(lines: SalesOrderLine[]) {
  const pendingKitchen: SalesOrderLine[] = []
  const sentToKitchen: SalesOrderLine[] = []
  const cancelled: SalesOrderLine[] = []
  for (const line of lines) {
    if (isCancelledOrderLine(line) || line.quantity <= 0) {
      cancelled.push(line)
      continue
    }
    if (isPendingKitchenLine(line)) pendingKitchen.push(line)
    else sentToKitchen.push(line)
  }
  return { pendingKitchen, sentToKitchen, cancelled }
}

/** Same product + notes + exclusions → one display group (matches backend pending merge rules). */
export function lineGroupKey(line: SalesOrderLine): string {
  const notes = (line.notes ?? '').trim()
  const excluded = [...line.excludedIngredients]
    .map((e) => e.ingredientId)
    .sort()
    .join(',')
  return `${line.productId}|${notes}|${excluded}`
}

export type GroupedSentKitchenLine = {
  key: string
  productId: string
  productName: string
  notes: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
  excludedIngredients: SalesOrderLineExcluded[]
  /** First source line — for status badge / identity. */
  representative: SalesOrderLine
  sourceLineIds: string[]
}

/**
 * Collapse already-sent kitchen lines for display.
 * Pending lines must stay ungrouped (editable / not yet on comanda).
 */
export function groupSentKitchenLines(lines: SalesOrderLine[]): GroupedSentKitchenLine[] {
  const groups = new Map<string, GroupedSentKitchenLine>()
  for (const line of lines) {
    const key = lineGroupKey(line)
    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, {
        key,
        productId: line.productId,
        productName: line.productName,
        notes: line.notes,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        excludedIngredients: line.excludedIngredients,
        representative: line,
        sourceLineIds: [line.id],
      })
      continue
    }
    existing.quantity += line.quantity
    existing.lineTotal += line.lineTotal
    existing.sourceLineIds.push(line.id)
  }
  return [...groups.values()]
}

export function sumLineQuantities(lines: { quantity: number }[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

export function sumActiveLineTotals(lines: SalesOrderLine[]): number {
  return lines.filter((line) => line.quantity > 0).reduce((sum, line) => sum + line.lineTotal, 0)
}

export const OPTIMISTIC_LINE_PREFIX = 'opt:'

export function isOptimisticLineId(id: string) {
  return id.startsWith(OPTIMISTIC_LINE_PREFIX)
}

export type OptimisticDefaultAdd = {
  productId: string
  productName: string
  unitPrice: number
  compositionType: number
  quantity: number
}

/** Pending line the API will merge on tap-add (no notes / no exclusions). */
export function isDefaultPendingLine(line: SalesOrderLine) {
  return (
    line.sentToKitchenAtUtc == null &&
    line.quantity > 0 &&
    !(line.notes ?? '').trim() &&
    line.excludedIngredients.length === 0
  )
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/**
 * Overlay for silent tap-add. Matches backend merge: same product, no notes, no exclusions.
 */
export function mergeOptimisticDefaultAdds(
  lines: SalesOrderLine[],
  adds: OptimisticDefaultAdd[],
): SalesOrderLine[] {
  if (adds.length === 0) return lines

  const next = lines.map((line) => ({
    ...line,
    excludedIngredients: [...line.excludedIngredients],
  }))

  for (const add of adds) {
    if (add.quantity <= 0) continue
    const match = next.find((line) => line.productId === add.productId && isDefaultPendingLine(line))
    if (match) {
      match.quantity += add.quantity
      match.lineTotal = roundMoney(match.quantity * match.unitPrice)
      continue
    }
    next.push({
      id: `${OPTIMISTIC_LINE_PREFIX}${add.productId}`,
      productId: add.productId,
      productName: add.productName,
      compositionType: add.compositionType,
      quantity: add.quantity,
      unitPrice: add.unitPrice,
      lineTotal: roundMoney(add.quantity * add.unitPrice),
      notes: null,
      sentToKitchenAtUtc: null,
      cancelledQuantity: 0,
      cancelledAtUtc: null,
      cancelReason: null,
      excludedIngredients: [],
    })
  }

  return next
}

export function isDefaultPendingLineSaving(
  line: SalesOrderLine,
  adds: OptimisticDefaultAdd[],
) {
  if (adds.length === 0) return false
  if (isOptimisticLineId(line.id)) return true
  return adds.some(
    (add) => add.quantity > 0 && add.productId === line.productId && isDefaultPendingLine(line),
  )
}
