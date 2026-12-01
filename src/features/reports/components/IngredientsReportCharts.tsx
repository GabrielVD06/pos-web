import { SimpleGrid } from '@mantine/core'
import { useMemo } from 'react'
import type { IngredientsReportRow } from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import { buildIngredientsChartData } from '../charts/buildIngredientsChartData'
import { toBarPoints } from '../charts/chartUtils'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportHorizontalBarChart } from './ReportHorizontalBarChart'

type IngredientsReportChartsProps = {
  rows: IngredientsReportRow[]
  loading?: boolean
  error?: boolean
}

export function IngredientsReportCharts({ rows, loading = false, error = false }: IngredientsReportChartsProps) {
  const chartData = useMemo(() => buildIngredientsChartData(rows), [rows])

  if (error) {
    return (
      <ReportChartPanel title="Resumen visual" empty emptyMessage="No se pudieron cargar los gráficos." />
    )
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <ReportChartPanel
        title="Top valor en inventario"
        description="Ingredientes con stock y costo unitario (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasValueChart}
        emptyMessage="No hay ingredientes con stock y costo para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.topByValue)}
          seriesLabel="Valor"
          color="blue.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>

      <ReportChartPanel
        title="Menor stock"
        description="Top 10 con menos cantidad. Los bajo punto de reorden se incluyen y priorizan."
        loading={loading}
        empty={!loading && !chartData.hasLowestStockChart}
        emptyMessage="No hay ingredientes para graficar."
      >
        <ReportHorizontalBarChart
          data={chartData.lowestStock}
          seriesLabel="Cantidad"
          color="orange.6"
          formatValue={formatQuantity}
        />
      </ReportChartPanel>
    </SimpleGrid>
  )
}
