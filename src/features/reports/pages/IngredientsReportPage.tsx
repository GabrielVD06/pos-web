import { Group, Loader, Paper, Stack, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../../../api/client'
import type { IngredientsReport } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatIngredientUnit } from '../../../lib/ingredientUnit'
import { formatUnitCost } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import { formatColombiaDateInput } from '../../../lib/colombiaTime'
import { formatReportDateTime } from '../../../lib/reportDates'
import type { ExportColumn } from '../../../lib/reportExport'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'
import { ingredientsReportColumns } from '../columns/ingredientsReportColumns'
import { ReportDataTable } from '../components/ReportDataTable'
import { ReportExportButtons } from '../components/ReportExportButtons'
import { IngredientsReportCharts } from '../components/IngredientsReportCharts'
import { ReportTableFooter } from '../components/ReportTableFooter'
import { ReportTruncationNotice } from '../components/ReportTruncationNotice'
import { useReportTableState } from '../hooks/useReportTableState'
import {
  buildReportTruncation,
  buildTruncationExportLine,
  formatReportRecordCount,
} from '../lib/reportTruncation'

export function IngredientsReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsIngredients))
  const [nameFilter, setNameFilter] = useState('')
  const [debouncedNameFilter] = useDebouncedValue(nameFilter, 400)

  const reportQuery = useQuery({
    queryKey: ['reports', 'ingredients', debouncedNameFilter],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (debouncedNameFilter.trim()) params.name = debouncedNameFilter.trim()
      const { data } = await api.get<IngredientsReport>('/api/reports/ingredients', { params })
      return data
    },
    enabled: canView,
  })

  const filterLabel = nameFilter.trim() || 'Todos'

  const exportColumns: ExportColumn<IngredientsReport['rows'][number]>[] = useMemo(
    () => [
      { header: 'Ingrediente', value: (r) => r.ingredientName },
      {
        header: 'Precio unitario',
        value: (r) => (r.unitCost != null ? formatUnitCost(r.unitCost) : '—'),
      },
      { header: 'Unidad', value: (r) => formatIngredientUnit(r.unit) },
      {
        header: 'Cantidad',
        value: (r) => formatQuantity(r.stockQuantity),
      },
    ],
    [],
  )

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
  const table = useReportTableState(allRows, ingredientsReportColumns, debouncedNameFilter, 'ingredientName')

  const exportMeta = {
    title: 'Reporte de ingredientes',
    tenantName: reportQuery.data?.tenantName,
    subtitleLines: [
      `Filtro nombre: ${filterLabel}`,
      `Registros: ${formatReportRecordCount(truncation)}`,
      ...(truncationExportLine ? [truncationExportLine] : []),
      `Generado: ${formatReportDateTime(new Date().toISOString())}`,
    ],
    filenameBase: `ingredientes-${formatColombiaDateInput()}`,
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  return (
    <Stack gap="md">
      <PageHeader
        title="Reporte de ingredientes"
        description="Inventario actual de ingredientes activos."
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
        <TextInput
          label="Filtrar por nombre"
          placeholder="Buscar ingrediente…"
          value={nameFilter}
          onChange={(e) => setNameFilter(e.currentTarget.value)}
          w={320}
        />
      </Paper>

      {!reportQuery.isLoading && !reportQuery.isError ? (
        <ReportTruncationNotice truncation={truncation} />
      ) : null}

      <IngredientsReportCharts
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
              {formatReportRecordCount(truncation)} · Filtro: {filterLabel}
            </Text>
            <ReportDataTable
              columns={ingredientsReportColumns}
              rows={table.pageRows}
              sortBy={table.sortBy}
              sortDir={table.sortDir}
              onToggleSort={table.toggleSort}
              minWidth={560}
              emptyMessage="Sin ingredientes que coincidan con el filtro."
              getRowKey={(row) => row.ingredientName}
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
