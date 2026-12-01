import type { CashOutflowsReportRow } from '../../../api/types'
import { CASH_MOVEMENT_TYPE_LABEL } from '../../../lib/enums'
import { buildTopNWithOthers, type ChartNameValue, sumByKey } from './chartUtils'

export type EgresosChartData = {
  byType: ChartNameValue[]
  byProvider: ChartNameValue[]
  hasByType: boolean
  hasByProvider: boolean
}

export function buildEgresosChartData(rows: CashOutflowsReportRow[]): EgresosChartData {
  const active = rows.filter((row) => !row.isVoided)
  const byType = buildTopNWithOthers(
    sumByKey(
      active,
      (row) => CASH_MOVEMENT_TYPE_LABEL[row.movementType] ?? `Tipo ${row.movementType}`,
      (row) => row.amount,
    ),
  )
  const byProvider = buildTopNWithOthers(
    sumByKey(
      active.filter((row) => Boolean(row.providerName)),
      (row) => row.providerName ?? '',
      (row) => row.amount,
    ),
  )

  return {
    byType,
    byProvider,
    hasByType: byType.length > 0,
    hasByProvider: byProvider.length > 0,
  }
}
