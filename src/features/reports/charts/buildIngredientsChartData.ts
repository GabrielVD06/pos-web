import type { IngredientsReportRow } from '../../../api/types'
import { formatIngredientUnit } from '../../../lib/ingredientUnit'
import { formatQuantity } from '../../../lib/quantity'
import {
  buildTopNWithOthers,
  TOP_N,
  truncateLabel,
  type ChartBarPoint,
  type ChartNameValue,
} from './chartUtils'

export type { ChartNameValue }

export type IngredientsChartData = {
  topByValue: ChartNameValue[]
  lowestStock: ChartBarPoint[]
  hasValueChart: boolean
  hasLowestStockChart: boolean
}

function stockAmount(row: IngredientsReportRow): number {
  return row.stockQuantity ?? 0
}

function isBelowReorder(row: IngredientsReportRow): row is IngredientsReportRow & { reorderLevel: number } {
  if (row.reorderLevel == null || row.reorderLevel <= 0) return false
  return stockAmount(row) <= row.reorderLevel
}

function reorderCoveragePercent(stock: number, reorderLevel: number): number {
  return Math.min(100, (stock / reorderLevel) * 100)
}

function compareBelowReorder(left: IngredientsReportRow, right: IngredientsReportRow): number {
  const percentDiff =
    reorderCoveragePercent(stockAmount(left), left.reorderLevel!) -
    reorderCoveragePercent(stockAmount(right), right.reorderLevel!)
  if (percentDiff !== 0) return percentDiff
  return stockAmount(left) - stockAmount(right)
}

function selectLowStockRows(rows: IngredientsReportRow[]): IngredientsReportRow[] {
  if (rows.length === 0) return []

  const belowReorder = rows.filter(isBelowReorder).sort(compareBelowReorder)
  const byLowestStock = [...rows].sort(
    (left, right) =>
      stockAmount(left) - stockAmount(right)
      || left.ingredientName.localeCompare(right.ingredientName, 'es'),
  )

  const selected: IngredientsReportRow[] = []
  const seen = new Set<string>()

  for (const row of belowReorder) {
    if (selected.length >= TOP_N) break
    if (seen.has(row.ingredientName)) continue
    selected.push(row)
    seen.add(row.ingredientName)
  }

  for (const row of byLowestStock) {
    if (selected.length >= TOP_N) break
    if (seen.has(row.ingredientName)) continue
    selected.push(row)
    seen.add(row.ingredientName)
  }

  return selected.sort((left, right) => {
    const leftBelow = isBelowReorder(left)
    const rightBelow = isBelowReorder(right)
    if (leftBelow !== rightBelow) return leftBelow ? -1 : 1
    if (leftBelow && rightBelow) return compareBelowReorder(left, right)
    return stockAmount(left) - stockAmount(right)
  })
}

function formatStockDetail(row: IngredientsReportRow, stock: number): string {
  const unit = formatIngredientUnit(row.unit)
  if (isBelowReorder(row)) {
    const coverage = Math.round(reorderCoveragePercent(stock, row.reorderLevel))
    return `Reorden: ${formatQuantity(row.reorderLevel)} ${unit} · ${coverage}% del mínimo`
  }
  if (row.reorderLevel != null && row.reorderLevel > 0) {
    return `Reorden: ${formatQuantity(row.reorderLevel)} ${unit}`
  }
  return unit
}

function toLowestStockBarPoints(rows: IngredientsReportRow[]): ChartBarPoint[] {
  return selectLowStockRows(rows).map((row) => {
    const stock = stockAmount(row)
    return {
      category: truncateLabel(row.ingredientName),
      fullName: row.ingredientName,
      value: stock,
      detail: formatStockDetail(row, stock),
    }
  })
}

export function buildIngredientsChartData(rows: IngredientsReportRow[]): IngredientsChartData {
  const valued = rows
    .filter((row) => row.unitCost != null && row.stockQuantity != null && row.stockQuantity > 0)
    .map((row) => ({
      name: row.ingredientName,
      shortName: truncateLabel(row.ingredientName),
      value: row.unitCost! * row.stockQuantity!,
    }))
    .sort((a, b) => b.value - a.value)

  const topByValue = buildTopNWithOthers(new Map(valued.map((row) => [row.name, row.value])))
  const lowestStock = toLowestStockBarPoints(rows)

  return {
    topByValue,
    lowestStock,
    hasValueChart: topByValue.length > 0,
    hasLowestStockChart: lowestStock.length > 0,
  }
}
