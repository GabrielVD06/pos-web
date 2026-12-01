import { SimpleGrid } from '@mantine/core'
import { useMemo } from 'react'
import type { DailySummaryReportRow } from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { buildSalesByDateChartData } from '../charts/buildSalesByDateChartData'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportLineChart } from './ReportLineChart'

type SalesByDateReportChartsProps = {
  rows: DailySummaryReportRow[]
  startDate?: string
  endDate?: string
  loading?: boolean
  error?: boolean
}

export function SalesByDateReportCharts({
  rows,
  startDate,
  endDate,
  loading = false,
  error = false,
}: SalesByDateReportChartsProps) {
  const chartData = useMemo(
    () => buildSalesByDateChartData(rows, startDate, endDate),
    [rows, startDate, endDate],
  )

  if (error) {
    return (
      <ReportChartPanel title="Resumen visual" empty emptyMessage="No se pudieron cargar los gráficos." />
    )
  }

  return (
    <SimpleGrid cols={{ base: 1 }} spacing="md">
      <ReportChartPanel
        title="Ventas, compras y egresos por día operativo"
        description="Cada punto es un día operativo (turno/cierre). El último punto de Hoy coincide con los cobros de caja de ese día."
        loading={loading}
        empty={!loading && !chartData.hasTrend}
        emptyMessage="Sin movimiento para graficar."
      >
        <ReportLineChart
          data={chartData.trend}
          dataKey="date"
          series={[
            { name: 'sales', color: 'blue.6', label: 'Ventas' },
            { name: 'purchases', color: 'orange.6', label: 'Compras' },
            { name: 'outflows', color: 'grape.6', label: 'Egresos' },
            { name: 'inflows', color: 'teal.6', label: 'Ajustes entrada' },
          ]}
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
