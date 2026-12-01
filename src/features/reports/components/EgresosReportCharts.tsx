import { SimpleGrid } from '@mantine/core'
import { useMemo } from 'react'
import type { CashOutflowsReportRow } from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { buildEgresosChartData } from '../charts/buildEgresosChartData'
import { toBarPoints } from '../charts/chartUtils'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportHorizontalBarChart } from './ReportHorizontalBarChart'

type EgresosReportChartsProps = {
  rows: CashOutflowsReportRow[]
  loading?: boolean
  error?: boolean
}

export function EgresosReportCharts({ rows, loading = false, error = false }: EgresosReportChartsProps) {
  const chartData = useMemo(() => buildEgresosChartData(rows), [rows])

  if (error) {
    return (
      <ReportChartPanel title="Resumen visual" empty emptyMessage="No se pudieron cargar los gráficos." />
    )
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <ReportChartPanel
        title="Por tipo"
        description="Total de egresos por tipo (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasByType}
        emptyMessage="Sin egresos para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.byType)}
          seriesLabel="Total"
          color="orange.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>
      <ReportChartPanel
        title="Por proveedor"
        description="Egresos con proveedor (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasByProvider}
        emptyMessage="Sin egresos a proveedor para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.byProvider)}
          seriesLabel="Total"
          color="teal.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>
    </SimpleGrid>
  )
}
