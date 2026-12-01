import type { PurchasesReportRow } from '../../../api/types'
import { buildTopNWithOthers, type ChartNameValue, sumByKey } from './chartUtils'

export type PurchasesChartData = {
  topProviders: ChartNameValue[]
  topIngredients: ChartNameValue[]
  hasTopProviders: boolean
  hasTopIngredients: boolean
}

export function buildPurchasesChartData(rows: PurchasesReportRow[]): PurchasesChartData {
  const topProviders = buildTopNWithOthers(
    sumByKey(rows, (row) => row.providerName, (row) => row.lineTotal),
  )
  const topIngredients = buildTopNWithOthers(
    sumByKey(rows, (row) => row.ingredientName, (row) => row.lineTotal),
  )

  return {
    topProviders,
    topIngredients,
    hasTopProviders: topProviders.length > 0,
    hasTopIngredients: topIngredients.length > 0,
  }
}
