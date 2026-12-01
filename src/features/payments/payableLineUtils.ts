import type { PayableOrderLine } from '../../api/types'
import { roundMoney } from './paymentSplit'

/** Same order + product + notes + exclusions → one display row (parity with order view). */
export function payableLineGroupKey(line: PayableOrderLine): string {
  const notes = (line.notes ?? '').trim()
  const excluded = [...(line.excludedIngredientIds ?? [])].sort().join(',')
  return `${line.orderId}|${line.productId}|${notes}|${excluded}`
}

export type GroupedPayableLine = {
  key: string
  tableCode: string | null
  productName: string
  notes: string | null
  quantity: number
  lineTotal: number
  sourceLineIds: string[]
}

/**
 * Collapse identical checkout lines for the payments product detail table.
 * Does not change checkout math — presentation only.
 */
export function groupPayableCheckoutLines(lines: PayableOrderLine[]): GroupedPayableLine[] {
  const groups = new Map<string, GroupedPayableLine>()
  for (const line of lines) {
    const key = payableLineGroupKey(line)
    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, {
        key,
        tableCode: line.tableCode,
        productName: line.productName,
        notes: line.notes,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
        sourceLineIds: [line.lineId],
      })
      continue
    }
    existing.quantity += line.quantity
    existing.lineTotal += line.lineTotal
    existing.sourceLineIds.push(line.lineId)
  }
  return [...groups.values()]
}

/**
 * For “por productos”: one assignable row per whole unit so two pizzas
 * (qty 2) can go to different payers. Fractional qty stays a single row.
 * Line totals are split evenly; the last unit absorbs rounding.
 */
export function expandGroupedLinesToUnits(lines: GroupedPayableLine[]): GroupedPayableLine[] {
  const result: GroupedPayableLine[] = []

  for (const line of lines) {
    const qty = line.quantity
    const unitCount = Number.isInteger(qty) && qty >= 2 ? qty : 0
    if (unitCount < 2) {
      result.push(line)
      continue
    }

    const unitTotal = roundMoney(line.lineTotal / unitCount)
    let allocated = 0
    for (let i = 0; i < unitCount; i++) {
      const isLast = i === unitCount - 1
      const total = isLast ? roundMoney(line.lineTotal - allocated) : unitTotal
      if (!isLast) allocated = roundMoney(allocated + total)
      result.push({
        key: `${line.key}#${i}`,
        tableCode: line.tableCode,
        productName: line.productName,
        notes: line.notes,
        quantity: 1,
        lineTotal: total,
        sourceLineIds: line.sourceLineIds,
      })
    }
  }

  return result
}
