import {
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { buildListUrl } from '../../../api/paging'
import type { ProductListItem, SalesReport } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { FeatureCodes } from '../../../lib/permissions'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import {
  defaultReportDateRange,
  formatReportDateRange,
  formatReportDateTime,
} from '../../../lib/reportDates'
import type { ExportColumn } from '../../../lib/reportExport'
import { useAuthStore } from '../../../stores/authStore'
import { salesReportColumns } from '../columns/salesReportColumns'
import { ReportDataTable } from '../components/ReportDataTable'
import { ReportExportButtons } from '../components/ReportExportButtons'
import { ReportTableFooter } from '../components/ReportTableFooter'
import { ReportTruncationNotice } from '../components/ReportTruncationNotice'
import { SalesReportCharts } from '../components/SalesReportCharts'
import { useReportTableState } from '../hooks/useReportTableState'
import {
  buildReportTruncation,
  buildTruncationExportLine,
  formatReportRecordCount,
} from '../lib/reportTruncation'

const ALL_PRODUCTS = '__all__'

export function SalesReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsSales))
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)
  const [productId, setProductId] = useState<string>(ALL_PRODUCTS)

  const productsQuery = useQuery({
    queryKey: ['report-filter-products'],
    queryFn: async () => {
      const url = buildListUrl('/api/Products', {
        page: 1,
        pageSize: 500,
        sortBy: 'name',
        sortDir: 'asc',
        search: '',
        includeInactive: false,
        columnFilters: {},
      })
      const { data } = await api.get<{ items: ProductListItem[] }>(url)
      return data.items
    },
  })

  const reportQuery = useQuery({
    queryKey: ['reports', 'sales', startDate, endDate, productId],
    queryFn: async () => {
      const params: Record<string, string> = { startDate, endDate }
      if (productId !== ALL_PRODUCTS) params.productId = productId
      const { data } = await api.get<SalesReport>('/api/reports/sales', { params })
      return data
    },
    enabled: canView,
  })

  const productOptions = useMemo(
    () => [
      { value: ALL_PRODUCTS, label: 'Todos' },
      ...(productsQuery.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    ],
    [productsQuery.data],
  )

  const selectedProductLabel =
    productId === ALL_PRODUCTS
      ? 'Todos'
      : (productsQuery.data?.find((p) => p.id === productId)?.name ?? reportQuery.data?.productName ?? '—')

  const exportColumns: ExportColumn<SalesReport['rows'][number]>[] = [
    { header: 'Producto', value: (r) => r.productName },
    { header: 'Precio venta', value: (r) => formatMoney(r.unitPrice) },
    { header: 'Cantidad', value: (r) => formatQuantity(r.quantity) },
    { header: 'Fecha y hora', value: (r) => formatReportDateTime(r.soldAtUtc) },
  ]

  const allRows = reportQuery.data?.rows ?? []
  const truncation = useMemo(
    () => buildReportTruncation(
      reportQuery.data?.totalCount,
      allRows.length,
      reportQuery.data?.isTruncated,
    ),
    [reportQuery.data?.totalCount, reportQuery.data?.isTruncated, allRows.length],
  )
  const truncationExportLine = buildTruncationExportLine(truncation)
  const table = useReportTableState(
    allRows,
    salesReportColumns,
    `${startDate}|${endDate}|${productId}`,
    'soldAtUtc',
    'desc',
  )

  const exportMeta = {
    title: 'Reporte de ventas',
    tenantName: reportQuery.data?.tenantName,
    subtitleLines: [
      `Período: ${formatReportDateRange(startDate, endDate)}`,
      `Producto: ${selectedProductLabel}`,
      `Registros: ${formatReportRecordCount(truncation)}`,
      ...(truncationExportLine ? [truncationExportLine] : []),
      `Generado: ${formatReportDateTime(new Date().toISOString())}`,
    ],
    filenameBase: `ventas-${startDate}-${endDate}`,
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  return (
    <Stack gap="md">
      <PageHeader
        title="Reporte de ventas"
        description="Líneas de facturas pagadas en el día operativo seleccionado (turno/cierre, no medianoche UTC)."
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
          <Select
            label="Producto"
            data={productOptions}
            value={productId}
            onChange={(v) => setProductId(v ?? ALL_PRODUCTS)}
            searchable
            nothingFoundMessage="Sin productos"
            w={280}
          />
        </Group>
      </Paper>

      {!reportQuery.isLoading && !reportQuery.isError ? (
        <ReportTruncationNotice truncation={truncation} />
      ) : null}

      <SalesReportCharts
        rows={allRows}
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
            <Text size="sm" c="dimmed" mb="sm">
              {formatReportRecordCount(truncation)} · Producto: {selectedProductLabel}
            </Text>
            <ReportDataTable
              columns={salesReportColumns}
              rows={table.pageRows}
              sortBy={table.sortBy}
              sortDir={table.sortDir}
              onToggleSort={table.toggleSort}
              minWidth={640}
              emptyMessage="Sin ventas en el período y filtros seleccionados."
              getRowKey={(row, index) => `${row.soldAtUtc}-${row.productName}-${index}`}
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
