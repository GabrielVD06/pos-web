import { SimpleGrid } from '@mantine/core'
import { useMemo } from 'react'
import type { PurchasesReportRow } from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { buildPurchasesChartData } from '../charts/buildPurchasesChartData'
import { toBarPoints } from '../charts/chartUtils'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportHorizontalBarChart } from './ReportHorizontalBarChart'

type PurchasesReportChartsProps = {
  rows: PurchasesReportRow[]
  loading?: boolean
  error?: boolean
}

export function PurchasesReportCharts({ rows, loading = false, error = false }: PurchasesReportChartsProps) {
  const chartData = useMemo(() => buildPurchasesChartData(rows), [rows])

  if (error) {
    return (
      <ReportChartPanel title="Resumen visual" empty emptyMessage="No se pudieron cargar los gráficos." />
    )
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
      <ReportChartPanel
        title="Top proveedores"
        description="Total comprado por proveedor (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasTopProviders}
        emptyMessage="Sin compras para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.topProviders)}
          seriesLabel="Total"
          color="orange.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>

      <ReportChartPanel
        title="Top ingredientes"
        description="Total comprado por ingrediente (top 10)."
        loading={loading}
        empty={!loading && !chartData.hasTopIngredients}
        emptyMessage="Sin compras para graficar."
      >
        <ReportHorizontalBarChart
          data={toBarPoints(chartData.topIngredients)}
          seriesLabel="Total"
          color="teal.6"
          formatValue={formatMoney}
        />
      </ReportChartPanel>
    </SimpleGrid>
  )
}
