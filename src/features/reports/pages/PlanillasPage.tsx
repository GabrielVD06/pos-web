import { Anchor, Button, Group, Loader, Stack, Table, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { PlanillaListItem } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatMoney } from '../../../lib/money'
import { FeatureCodes } from '../../../lib/permissions'
import { defaultReportDateRange, formatReportDate } from '../../../lib/reportDates'
import { downloadPdf } from '../../../lib/downloadPdf'
import { useAuthStore } from '../../../stores/authStore'

export function PlanillasPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsDailyClosure))
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)

  const query = useQuery({
    queryKey: ['planillas', startDate, endDate],
    queryFn: async () => {
      const { data } = await api.get<PlanillaListItem[]>('/api/planillas', {
        params: { from: startDate, to: endDate },
      })
      return data
    },
    enabled: canView,
  })

  const download = async (date: string) => {
    try {
      const { data } = await api.get<Blob>(`/api/planillas/${date}/pdf`, { responseType: 'blob' })
      downloadPdf(data, `Planilla-${date}.pdf`)
    } catch (err) {
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
    }
  }

  if (!canView) return <Navigate to="/dashboard" replace />

  const rows = query.data ?? []

  return (
    <Stack gap="lg">
      <PageHeader
        title="Planillas"
        description="Planillas del cierre diario. Descargue el PDF generado al cerrar el día."
      />

      <Group>
        <TextInput
          type="date"
          label="Desde"
          value={startDate}
          onChange={(e) => setStartDate(e.currentTarget.value)}
        />
        <TextInput
          type="date"
          label="Hasta"
          value={endDate}
          onChange={(e) => setEndDate(e.currentTarget.value)}
        />
      </Group>

      {query.isLoading && <Loader size="sm" />}
      {query.isError && (
        <Text size="sm" c="red">
          No se pudieron cargar las planillas.
        </Text>
      )}

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Fecha</Table.Th>
            <Table.Th ta="right">Total ventas</Table.Th>
            <Table.Th ta="right">Total egresos</Table.Th>
            <Table.Th ta="right">Sobrante / faltante</Table.Th>
            <Table.Th>Archivo</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.businessDate}>
              <Table.Td>{formatReportDate(row.businessDate)}</Table.Td>
              <Table.Td ta="right">{formatMoney(row.totalSales)}</Table.Td>
              <Table.Td ta="right">{formatMoney(row.totalEgresos)}</Table.Td>
              <Table.Td ta="right">
                <Text span c={(row.overShort ?? 0) < 0 ? 'orange' : 'teal'} inherit>
                  {row.overShort == null ? '—' : formatMoney(row.overShort)}
                </Text>
              </Table.Td>
              <Table.Td>
                {row.hasPdf ? (
                  <Anchor component="button" type="button" onClick={() => void download(row.businessDate)}>
                    Descargar PDF
                  </Anchor>
                ) : (
                  '—'
                )}
              </Table.Td>
            </Table.Tr>
          ))}
          {rows.length === 0 && !query.isLoading && (
            <Table.Tr>
              <Table.Td colSpan={5}>
                <Text size="sm" c="dimmed">
                  No hay planillas en el rango seleccionado.
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </Stack>
  )
}

export function PlanillaDownloadButton({
  businessDate,
  closed,
}: {
  businessDate: string
  closed: boolean
}) {
  const [loading, setLoading] = useState(false)
  if (!closed) return null

  return (
    <Button
      variant="light"
      loading={loading}
      onClick={async () => {
        setLoading(true)
        try {
          const { data } = await api.get<Blob>(`/api/planillas/${businessDate}/pdf`, {
            responseType: 'blob',
          })
          downloadPdf(data, `Planilla-${businessDate}.pdf`)
        } catch (err) {
          notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
        } finally {
          setLoading(false)
        }
      }}
    >
      Descargar Planilla
    </Button>
  )
}
