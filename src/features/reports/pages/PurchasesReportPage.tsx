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
import type { Ingredient, Provider, PurchasesReport } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import {
  defaultReportDateRange,
  formatReportDateRange,
  formatReportDateTime,
} from '../../../lib/reportDates'
import type { ExportColumn } from '../../../lib/reportExport'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'
import { purchasesReportColumns } from '../columns/purchasesReportColumns'
import { PurchasesReportCharts } from '../components/PurchasesReportCharts'
import { ReportDataTable } from '../components/ReportDataTable'
import { ReportExportButtons } from '../components/ReportExportButtons'
import { ReportTableFooter } from '../components/ReportTableFooter'
import { ReportTruncationNotice } from '../components/ReportTruncationNotice'
import { useReportTableState } from '../hooks/useReportTableState'
import {
  buildReportTruncation,
  buildTruncationExportLine,
  formatReportRecordCount,
} from '../lib/reportTruncation'

const ALL = '__all__'

export function PurchasesReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsPurchases))
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)
  const [ingredientId, setIngredientId] = useState(ALL)
  const [providerId, setProviderId] = useState(ALL)

  const ingredientsQuery = useQuery({
    queryKey: ['report-filter-ingredients'],
    queryFn: async () => {
      const url = buildListUrl('/api/Ingredients', {
        page: 1,
        pageSize: 500,
        sortBy: 'name',
        sortDir: 'asc',
        search: '',
        includeInactive: false,
        columnFilters: {},
      })
      const { data } = await api.get<{ items: Ingredient[] }>(url)
      return data.items
    },
  })

  const providersQuery = useQuery({
    queryKey: ['report-filter-providers'],
    queryFn: async () => {
      const url = buildListUrl('/api/Providers', {
        page: 1,
        pageSize: 500,
        sortBy: 'name',
        sortDir: 'asc',
        search: '',
        includeInactive: false,
        columnFilters: {},
      })
      const { data } = await api.get<{ items: Provider[] }>(url)
      return data.items
    },
  })

  const reportQuery = useQuery({
    queryKey: ['reports', 'purchases', startDate, endDate, ingredientId, providerId],
    queryFn: async () => {
      const params: Record<string, string> = { startDate, endDate }
      if (ingredientId !== ALL) params.ingredientId = ingredientId
      if (providerId !== ALL) params.providerId = providerId
      const { data } = await api.get<PurchasesReport>('/api/reports/purchases', { params })
      return data
    },
    enabled: canView,
  })

  const ingredientOptions = useMemo(
    () => [
      { value: ALL, label: 'Todos' },
      ...(ingredientsQuery.data ?? []).map((i) => ({ value: i.id, label: i.name })),
    ],
    [ingredientsQuery.data],
  )

  const providerOptions = useMemo(
    () => [
      { value: ALL, label: 'Todos' },
      ...(providersQuery.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    ],
    [providersQuery.data],
  )

  const ingredientLabel =
    ingredientId === ALL
      ? 'Todos'
      : (ingredientsQuery.data?.find((i) => i.id === ingredientId)?.name
        ?? reportQuery.data?.ingredientName
        ?? '—')

  const providerLabel =
    providerId === ALL
      ? 'Todos'
      : (providersQuery.data?.find((p) => p.id === providerId)?.name
        ?? reportQuery.data?.providerName
        ?? '—')

  const exportColumns: ExportColumn<PurchasesReport['rows'][number]>[] = [
    { header: 'Fecha compra', value: (r) => formatReportDateTime(r.purchasedAtUtc) },
    { header: 'Factura', value: (r) => r.billNumber },
    { header: 'Proveedor', value: (r) => r.providerName },
    { header: 'Ingrediente', value: (r) => r.ingredientName },
    { header: 'Cantidad', value: (r) => formatQuantity(r.quantity) },
    { header: 'Precio unitario', value: (r) => formatMoney(r.unitPrice) },
    { header: 'Total línea', value: (r) => formatMoney(r.lineTotal) },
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
    purchasesReportColumns,
    `${startDate}|${endDate}|${ingredientId}|${providerId}`,
    'purchasedAtUtc',
    'desc',
  )

  const summary = useMemo(() => {
    const grandTotal = allRows.reduce((sum, row) => sum + row.lineTotal, 0)
    const totalQuantity = allRows.reduce((sum, row) => sum + row.quantity, 0)
    const purchaseCount = new Set(allRows.map((row) => row.billNumber)).size
    return { grandTotal, totalQuantity, purchaseCount }
  }, [allRows])

  const exportMeta = {
    title: 'Reporte de compras',
    tenantName: reportQuery.data?.tenantName,
    subtitleLines: [
      `Período: ${formatReportDateRange(startDate, endDate)}`,
      `Ingrediente: ${ingredientLabel}`,
      `Proveedor: ${providerLabel}`,
      `Líneas: ${formatReportRecordCount(truncation)}`,
      ...(truncationExportLine ? [truncationExportLine] : []),
      `Facturas: ${summary.purchaseCount}`,
      `Cantidad total: ${formatQuantity(summary.totalQuantity)}`,
      `Total compras: ${formatMoney(summary.grandTotal)}`,
      `Generado: ${formatReportDateTime(new Date().toISOString())}`,
    ],
    filenameBase: `compras-${startDate}-${endDate}`,
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  return (
    <Stack gap="md">
      <PageHeader
        title="Reporte de compras"
        description="Detalle de líneas de compra en el período seleccionado."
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
            label="Ingrediente"
            data={ingredientOptions}
            value={ingredientId}
            onChange={(v) => setIngredientId(v ?? ALL)}
            searchable
            nothingFoundMessage="Sin ingredientes"
            w={260}
          />
          <Select
            label="Proveedor"
            data={providerOptions}
            value={providerId}
            onChange={(v) => setProviderId(v ?? ALL)}
            searchable
            nothingFoundMessage="Sin proveedores"
            w={260}
          />
        </Group>
      </Paper>

      {!reportQuery.isLoading && !reportQuery.isError ? (
        <ReportTruncationNotice truncation={truncation} />
      ) : null}

      <PurchasesReportCharts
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
            <Group gap="lg" mb="sm" wrap="wrap">
              <Text size="sm" c="dimmed">
                {formatReportRecordCount(truncation)}
              </Text>
              <Text size="sm" fw={500}>
                Facturas: {summary.purchaseCount}
              </Text>
              <Text size="sm" fw={500}>
                Cantidad: {formatQuantity(summary.totalQuantity)}
              </Text>
              <Text size="sm" fw={500}>
                Total: {formatMoney(summary.grandTotal)}
              </Text>
            </Group>
            <ReportDataTable
              columns={purchasesReportColumns}
              rows={table.pageRows}
              sortBy={table.sortBy}
              sortDir={table.sortDir}
              onToggleSort={table.toggleSort}
              minWidth={900}
              emptyMessage="Sin compras en el período y filtros seleccionados."
              getRowKey={(row, index) => `${row.billNumber}-${row.ingredientName}-${index}`}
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
