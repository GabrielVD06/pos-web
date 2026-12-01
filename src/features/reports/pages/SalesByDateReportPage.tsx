import { Group, Loader, Paper, Stack, Text, TextInput } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../../../api/client'
import type { DailySummaryReport } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { FeatureCodes } from '../../../lib/permissions'
import { formatMoney } from '../../../lib/money'
import {
  defaultReportDateRange,
  formatReportDate,
  formatReportDateRange,
  formatReportDateTime,
} from '../../../lib/reportDates'
import type { ExportColumn } from '../../../lib/reportExport'
import { useAuthStore } from '../../../stores/authStore'
import { salesByDateReportColumns } from '../columns/salesByDateReportColumns'
import { ReportDataTable } from '../components/ReportDataTable'
import { ReportExportButtons } from '../components/ReportExportButtons'
import { ReportTableFooter } from '../components/ReportTableFooter'
import { SalesByDateReportCharts } from '../components/SalesByDateReportCharts'
import { useReportTableState } from '../hooks/useReportTableState'

export function SalesByDateReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsSalesByDate))
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)

  const reportQuery = useQuery({
    queryKey: ['reports', 'sales-by-date', startDate, endDate],
    queryFn: async () => {
      const { data } = await api.get<DailySummaryReport>('/api/reports/sales-by-date', {
        params: { startDate, endDate },
      })
      return data
    },
    enabled: canView,
    staleTime: 0,
  })

  const allRows = reportQuery.data?.rows ?? []
  const table = useReportTableState(
    allRows,
    salesByDateReportColumns,
    `${startDate}|${endDate}`,
    'date',
    'desc',
  )

  const exportColumns: ExportColumn<DailySummaryReport['rows'][number]>[] = [
    { header: 'Fecha', value: (r) => formatReportDate(r.date) },
    { header: 'Total ventas', value: (r) => formatMoney(r.totalSales) },
    { header: 'Total compras', value: (r) => formatMoney(r.totalPurchases) },
    { header: 'Total egresos', value: (r) => formatMoney(r.totalCashOutflows) },
    { header: 'Ajustes entrada', value: (r) => formatMoney(r.totalCashInflows ?? 0) },
    { header: 'Resultado neto', value: (r) => formatMoney(r.netResult) },
    { header: 'Facturas', value: (r) => r.salesOrderCount },
    { header: 'Compras registradas', value: (r) => r.purchaseCount },
    { header: 'Egresos registrados', value: (r) => r.cashOutflowCount },
    { header: 'Ítems vendidos', value: (r) => r.itemsSold },
  ]

  const exportMeta = {
    title: 'Reporte de ventas por fecha',
    tenantName: reportQuery.data?.tenantName,
    subtitleLines: [
      `Período: ${formatReportDateRange(startDate, endDate)}`,
      `Días con movimiento: ${allRows.length}`,
      `Total ventas: ${formatMoney(reportQuery.data?.grandTotalSales ?? 0)}`,
      `Total compras: ${formatMoney(reportQuery.data?.grandTotalPurchases ?? 0)}`,
      `Total egresos: ${formatMoney(reportQuery.data?.grandTotalCashOutflows ?? 0)}`,
      `Ajustes entrada: ${formatMoney(reportQuery.data?.grandTotalCashInflows ?? 0)}`,
      `Resultado neto: ${formatMoney(reportQuery.data?.grandNetResult ?? 0)}`,
      `Generado: ${formatReportDateTime(new Date().toISOString())}`,
    ],
    filenameBase: `ventas-por-fecha-${startDate}-${endDate}`,
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  return (
    <Stack gap="md">
      <PageHeader
        title="Ventas por fecha"
        description="Resumen por día operativo: ventas son cobros de caja (igual que Hoy). Compras por calendario America/Bogota."
        actions={
          <ReportExportButtons
            meta={exportMeta}
            columns={exportColumns}
            rows={table.sortedRows}
            disabled={reportQuery.isFetching}
          />
        }
      />

      <Paper withBorder p="md" radius="md">
        <Group align="flex-end" wrap="wrap">
          <TextInput
            type="date"
            label="Desde"
            value={startDate}
            onChange={(e) => setStartDate(e.currentTarget.value)}
            w={160}
          />
          <TextInput
            type="date"
            label="Hasta"
            value={endDate}
            onChange={(e) => setEndDate(e.currentTarget.value)}
            w={160}
          />
        </Group>
      </Paper>

      <SalesByDateReportCharts
        rows={allRows}
        startDate={startDate}
        endDate={endDate}
        loading={reportQuery.isLoading}
        error={reportQuery.isError}
      />

      <Paper withBorder p="md" radius="md">
        {reportQuery.isLoading ? (
          <Group justify="center" py="xl">
            <Loader />
          </Group>
        ) : reportQuery.isError ? (
          <Text c="red">No se pudo cargar el reporte.</Text>
        ) : (
          <>
            <Group gap="lg" mb="sm" wrap="wrap">
              <Text size="sm" c="dimmed">
                {allRows.length} días con movimiento
              </Text>
              <Text size="sm" fw={500}>
                Ventas: {formatMoney(reportQuery.data?.grandTotalSales ?? 0)}
              </Text>
              <Text size="sm" fw={500}>
                Compras: {formatMoney(reportQuery.data?.grandTotalPurchases ?? 0)}
              </Text>
              <Text size="sm" fw={500}>
                Egresos: {formatMoney(reportQuery.data?.grandTotalCashOutflows ?? 0)}
              </Text>
              <Text size="sm" fw={500}>
                Ajustes: {formatMoney(reportQuery.data?.grandTotalCashInflows ?? 0)}
              </Text>
              <Text size="sm" fw={500}>
                Neto: {formatMoney(reportQuery.data?.grandNetResult ?? 0)}
              </Text>
            </Group>
            <ReportDataTable
              columns={salesByDateReportColumns}
              rows={table.pageRows}
              sortBy={table.sortBy}
              sortDir={table.sortDir}
              onToggleSort={table.toggleSort}
              minWidth={980}
              emptyMessage="Sin ventas, compras ni egresos en el período seleccionado."
              getRowKey={(row) => row.date}
            />
            <ReportTableFooter
              page={table.page}
              pageSize={table.pageSize}
              totalItems={table.totalItems}
              totalPages={table.totalPages}
              onPageChange={table.setPage}
              onPageSizeChange={table.setPageSize}
            />
          </>
        )}
      </Paper>
    </Stack>
  )
}
