export type ChartNameValue = {
  name: string
  shortName: string
  value: number
}

export type ChartLabelCount = {
  name: string
  value: number
  color: string
}

export type ChartBarPoint = {
  category: string
  fullName: string
  value: number
  detail?: string
}

export const CHART_HEIGHT = 280
export const TOP_N = 10
const MAX_LABEL = 22

export function truncateLabel(name: string, max = MAX_LABEL): string {
  return name.length <= max ? name : `${name.slice(0, max - 1)}…`
}

export function sumByKey<T>(
  rows: T[],
  keyFn: (row: T) => string,
  valueFn: (row: T) => number,
): Map<string, number> {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const key = keyFn(row)
    totals.set(key, (totals.get(key) ?? 0) + valueFn(row))
  }
  return totals
}

export function buildTopNWithOthers(totals: Map<string, number>): ChartNameValue[] {
  const sorted = [...totals.entries()]
    .map(([name, value]) => ({
      name,
      shortName: truncateLabel(name),
      value,
    }))
    .sort((a, b) => b.value - a.value)

  if (sorted.length <= TOP_N) return sorted

  const top = sorted.slice(0, TOP_N)
  const othersValue = sorted.slice(TOP_N).reduce((sum, row) => sum + row.value, 0)
  return [...top, { name: 'Otros', shortName: 'Otros', value: othersValue }]
}

export function toBarPoints(items: ChartNameValue[]): ChartBarPoint[] {
  return items.map((item) => ({
    category: item.shortName,
    fullName: item.name,
    value: item.value,
  }))
}

/** Space for category labels on horizontal bar charts (Y-axis). */
export function resolveBarChartYAxisWidth(categories: string[]): number {
  const maxLen = categories.reduce((max, label) => Math.max(max, label.length), 0)
  return Math.min(156, Math.max(88, Math.ceil(maxLen * 6.5) + 16))
}

export const REPORT_LINE_Y_AXIS_WIDTH = 104

export const REPORT_BAR_CHART_MARGIN = { top: 4, right: 12, bottom: 4, left: 0 } as const

export const REPORT_LINE_CHART_MARGIN = { top: 8, right: 16, bottom: 4, left: 0 } as const

export const REPORT_PIE_CHART_MARGIN = { top: 16, right: 52, bottom: 16, left: 52 } as const
