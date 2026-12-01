import type { DailySummaryReportRow } from '../../../api/types'
import { eachDateInclusive, formatReportDate } from '../../../lib/reportDates'

export type SalesByDateTrendPoint = {
  date: string
  fullDate: string
  sales: number
  purchases: number
  outflows: number
  inflows: number
}

export type SalesByDateChartData = {
  trend: SalesByDateTrendPoint[]
  hasTrend: boolean
}

export function buildSalesByDateChartData(
  rows: DailySummaryReportRow[],
  startDate?: string,
  endDate?: string,
): SalesByDateChartData {
  const byDate = new Map(rows.map((row) => [row.date.slice(0, 10), row]))
  const dates =
    startDate && endDate
      ? eachDateInclusive(startDate, endDate)
      : [...byDate.keys()].sort((a, b) => a.localeCompare(b))

  const trend = dates.map((fullDate) => {
    const row = byDate.get(fullDate)
    return {
      date: formatReportDate(fullDate),
      fullDate,
      sales: row?.totalSales ?? 0,
      purchases: row?.totalPurchases ?? 0,
      outflows: row?.totalCashOutflows ?? 0,
      inflows: row?.totalCashInflows ?? 0,
    }
  })

  return {
    trend,
    hasTrend: rows.length > 0,
  }
}
