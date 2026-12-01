import type { SalesReportRow } from '../../../api/types'
import { formatColombiaDateInput } from '../../../lib/colombiaTime'
import { formatReportDate } from '../../../lib/reportDates'
import {
  buildTopNWithOthers,
  type ChartNameValue,
  sumByKey,
} from './chartUtils'

export type SalesDailyPoint = {
  date: string
  fullDate: string
  revenue: number
}

export type SalesChartData = {
  topProducts: ChartNameValue[]
  dailySales: SalesDailyPoint[]
  hasTopProducts: boolean
  hasDailySales: boolean
}

function lineRevenue(row: SalesReportRow): number {
  return row.unitPrice * row.quantity
}

export function buildSalesChartData(rows: SalesReportRow[]): SalesChartData {
  const topProducts = buildTopNWithOthers(
    sumByKey(rows, (row) => row.productName, lineRevenue),
  )

  const dailyTotals = sumByKey(
    rows,
    (row) => row.operationalDate?.slice(0, 10) || formatColombiaDateInput(new Date(row.soldAtUtc)),
    lineRevenue,
  )
  const dailySales = [...dailyTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fullDate, revenue]) => ({
      date: formatReportDate(fullDate),
      fullDate,
      revenue,
    }))

  return {
    topProducts,
    dailySales,
    hasTopProducts: topProducts.length > 0,
    hasDailySales: dailySales.length > 0,
  }
}
