import { Group, Loader, Paper, Select, Stack, Text, TextInput } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { buildListUrl } from '../../../api/paging'
import type { CashOutflowsReport, Provider } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { CASH_MOVEMENT_TYPE_LABEL, EGRESO_REPORT_TYPES } from '../../../lib/enums'
import { formatMoney } from '../../../lib/money'
import { FeatureCodes } from '../../../lib/permissions'
import {
  defaultReportDateRange,
  formatReportDateRange,
  formatReportDateTime,
} from '../../../lib/reportDates'
import type { ExportColumn } from '../../../lib/reportExport'
import { useAuthStore } from '../../../stores/authStore'
import { egresosReportColumns } from '../columns/egresosReportColumns'
import { EgresosReportCharts } from '../components/EgresosReportCharts'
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

const CAJA_OPTIONS = [
  { value: ALL, label: 'Todos' },
  { value: 'true', label: 'Sí' },
  { value: 'false', label: 'No' },
]

export function EgresosReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsEgresos))
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)
  const [movementType, setMovementType] = useState(ALL)
  const [providerId, setProviderId] = useState(ALL)
  const [cajaFilter, setCajaFilter] = useState(ALL)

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
    enabled: canView,
  })

  const reportQuery = useQuery({
    queryKey: ['reports', 'egresos', startDate, endDate, movementType, providerId, cajaFilter],
    queryFn: async () => {
      const params: Record<string, string> = { startDate, endDate }
      if (movementType !== ALL) params.movementType = movementType
      if (providerId !== ALL) params.providerId = providerId
      if (cajaFilter !== ALL) params.isCashDrawerPayment = cajaFilter
      const { data } = await api.get<CashOutflowsReport>('/api/reports/egresos', { params })
      return data
    },
    enabled: canView,
  })

  const typeOptions = useMemo(
    () => [{ value: ALL, label: 'Todos' }, ...EGRESO_REPORT_TYPES.map((t) => ({ value: t.value, label: t.label }))],
    [],
  )

  const providerOptions = useMemo(
    () => [
      { value: ALL, label: 'Todos' },
      ...(providersQuery.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    ],
    [providersQuery.data],
  )

  const typeLabel =
    movementType === ALL
      ? 'Todos'
      : (CASH_MOVEMENT_TYPE_LABEL[Number(movementType)] ?? reportQuery.data?.movementTypeName ?? '—')
  const providerLabel =
    providerId === ALL
      ? 'Todos'
      : (providersQuery.data?.find((p) => p.id === providerId)?.name ?? reportQuery.data?.providerName ?? '—')
  const cajaLabel = CAJA_OPTIONS.find((o) => o.value === cajaFilter)?.label ?? 'Todos'

  const exportColumns: ExportColumn<CashOutflowsReport['rows'][number]>[] = [
    { header: 'Día operativo', value: (r) => r.businessDate },
    { header: 'Registrado', value: (r) => formatReportDateTime(r.occurredAtUtc) },
    { header: 'Tipo', value: (r) => CASH_MOVEMENT_TYPE_LABEL[r.movementType] ?? String(r.movementType) },
    { header: 'Monto', value: (r) => `${formatMoney(r.amount)}${r.isVoided ? ' (anulado)' : ''}` },
    { header: 'Proveedor', value: (r) => r.providerName ?? '' },
    { header: 'Descripción', value: (r) => r.description },
    { header: 'Pago de caja', value: (r) => (r.isCashDrawerPayment ? 'Sí' : 'No') },
    { header: 'Cajero', value: (r) => r.cashierEmail },
  ]

  const allRows = reportQuery.data?.rows ?? []
  const truncation = useMemo(
    () =>
      buildReportTruncation(
        reportQuery.data?.totalCount,
        allRows.length,
        reportQuery.data?.isTruncated,
      ),
    [reportQuery.data?.totalCount, reportQuery.data?.isTruncated, allRows.length],
  )
  const truncationExportLine = buildTruncationExportLine(truncation)
  const table = useReportTableState(
    allRows,
    egresosReportColumns,
    `${startDate}|${endDate}|${movementType}|${providerId}|${cajaFilter}`,
    'businessDate',
    'desc',
  )

  const exportMeta = {
    title: 'Reporte de egresos',
    tenantName: reportQuery.data?.tenantName,
    subtitleLines: [
      `Período (día operativo): ${formatReportDateRange(startDate, endDate)}`,
      `Tipo: ${typeLabel}`,
      `Proveedor: ${providerLabel}`,
      `Pago de caja: ${cajaLabel}`,
      `Movimientos: ${formatReportRecordCount(truncation)}`,
      ...(truncationExportLine ? [truncationExportLine] : []),
      `Total listado: ${formatMoney(reportQuery.data?.totalAmount ?? 0)}`,
      `Total que salió de caja: ${formatMoney(reportQuery.data?.totalCashDrawerAmount ?? 0)}`,
      `Generado: ${formatReportDateTime(new Date().toISOString())}`,
    ],
    filenameBase: `egresos-${startDate}-${endDate}`,
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  return (
    <Stack gap="md">
      <PageHeader
        title="Reporte de egresos"
        description="Movimientos de caja del día operativo. El total de caja excluye pagos informativos (Pago de caja = No) y egresos anulados."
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
            label="Tipo"
            data={typeOptions}
            value={movementType}
            onChange={(v) => setMovementType(v ?? ALL)}
            w={200}
          />
          <Select
            label="Proveedor"
            data={providerOptions}
            value={providerId}
            onChange={(v) => setProviderId(v ?? ALL)}
            searchable
            nothingFoundMessage="Sin proveedores"
            w={240}
          />
          <Select
            label="Pago de caja"
            data={CAJA_OPTIONS}
            value={cajaFilter}
            onChange={(v) => setCajaFilter(v ?? ALL)}
            w={160}
          />
        </Group>
      </Paper>

      {!reportQuery.isLoading && !reportQuery.isError ? (
        <ReportTruncationNotice truncation={truncation} />
      ) : null}

      <EgresosReportCharts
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
                Total listado: {formatMoney(reportQuery.data?.totalAmount ?? 0)}
              </Text>
              <Text size="sm" fw={500}>
                Salió de caja: {formatMoney(reportQuery.data?.totalCashDrawerAmount ?? 0)}
              </Text>
            </Group>
            <ReportDataTable
              columns={egresosReportColumns}
              rows={table.pageRows}
              sortBy={table.sortBy}
              sortDir={table.sortDir}
              onToggleSort={table.toggleSort}
              minWidth={980}
              emptyMessage="Sin egresos en el período y filtros seleccionados."
              getRowKey={(row) => row.id}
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
