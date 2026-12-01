import { SimpleGrid } from '@mantine/core'
import { useMemo } from 'react'
import type { SalesReportRow } from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { buildSalesChartData } from '../charts/buildSalesChartData'
import { toBarPoints } from '../charts/chartUtils'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportHorizontalBarChart } from './ReportHorizontalBarChart'
import { ReportLineChart } from './ReportLineChart'

type SalesReportChartsProps = {
  rows: SalesReportRow[]
  loading?: boolean
  error?: boolean
}

export function SalesReportCharts({ rows, loading = false, error = false }: SalesReportChartsProps) {
  const chartData = useMemo(() => buildSalesChartData(rows), [rows])

  if (error) {
    return (
      <ReportChartPanel title="Resumen visual" empty emptyMessage="No se pudieron cargar los gráficos." />
    )
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <ReportChartPanel
        title="Top productos por ingresos"
        description="Suma de líneas vendidas en el período (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasTopProducts}
        emptyMessage="Sin ventas para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.topProducts)}
          seriesLabel="Ingresos"
          color="blue.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>

      <ReportChartPanel
        title="Ventas por día operativo"
        description="Ingresos de facturas pagadas agrupados por día operativo (turno/cierre)."
        loading={loading}
        empty={!loading && !chartData.hasDailySales}
        emptyMessage="Sin ventas para graficar."
      >
        <ReportLineChart
          data={chartData.dailySales}
          dataKey="date"
          series={[{ name: 'revenue', color: 'blue.6', label: 'Ingresos' }]}
          valueFormatter={formatMoney}
          curveType="monotone"
          withLegend
          withTooltip
          connectNulls
          tickLine="xy"
          gridAxis="xy"
        />
      </ReportChartPanel>
    </SimpleGrid>
  )
}
