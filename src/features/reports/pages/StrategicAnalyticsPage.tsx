import {
  Alert,
  Button,
  Card,
  Group,
  Loader,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { StrategicJsonReportDocument, StrategicReportTypeInfo } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { FeatureCodes } from '../../../lib/permissions'
import { defaultReportDateRange } from '../../../lib/reportDates'
import { useAuthStore } from '../../../stores/authStore'
import { JsonReportView } from '../components/JsonReportView'

const FORECAST_REPORTS = new Set(['sales_forecast', 'ingredient_forecast'])

export function StrategicAnalyticsReportPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsStrategicAi))
  const { reportType = '' } = useParams<{ reportType: string }>()
  const defaults = useMemo(() => defaultReportDateRange(), [])
  const [startDate, setStartDate] = useState(defaults.start)
  const [endDate, setEndDate] = useState(defaults.end)
  const [forecastDays, setForecastDays] = useState(7)
  const [report, setReport] = useState<StrategicJsonReportDocument | null>(null)

  const typesQuery = useQuery({
    queryKey: ['strategic-report-types'],
    queryFn: async () => {
      const { data } = await api.get<StrategicReportTypeInfo[]>('/api/strategic-reports/types')
      return data
    },
    enabled: canView,
  })

  const reportInfo = typesQuery.data?.find((t) => t.id === reportType)
  const supportsForecast = FORECAST_REPORTS.has(reportType)

  const generateMutation = useMutation({
    mutationFn: async (refresh: boolean) => {
      const params: Record<string, string | number | boolean> = {
        startDate,
        endDate,
        refresh,
        includeAiInsights: true,
      }
      if (supportsForecast) params.forecastDays = forecastDays
      const { data } = await api.get<StrategicJsonReportDocument>(
        `/api/strategic-reports/${reportType}`,
        { params, timeout: 180_000 },
      )
      return data
    },
    onSuccess: (data) => {
      setReport(data)
      notifications.show({
        title: data.meta.fromCache ? 'Informe en caché' : 'Informe generado',
        message: data.meta.title,
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  if (!canView) {
    return <Navigate to="/dashboard" replace />
  }

  if (typesQuery.isSuccess && !reportInfo) {
    return <Navigate to="/strategic-analytics" replace />
  }

  const generatedLabel = report
    ? formatColombiaDateTime(report.meta.generatedAtUtc)
    : null

  return (
    <Stack gap="md">
      <PageHeader
        title={reportInfo?.title ?? 'Análisis estratégico'}
        description={reportInfo?.description}
        actions={
          <Button component={Link} to="/strategic-analytics" variant="subtle" size="compact-sm">
            ← Todos los informes
          </Button>
        }
      />

      <Paper withBorder p="md" radius="md">
        <Stack gap="md">
          <Group align="flex-end" wrap="wrap" gap="md">
            <TextInput
              label="Desde"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.currentTarget.value)}
              style={{ flex: '1 1 160px' }}
            />
            <TextInput
              label="Hasta"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.currentTarget.value)}
              style={{ flex: '1 1 160px' }}
            />
            {supportsForecast && (
              <NumberInput
                label="Horizonte (días)"
                value={forecastDays}
                onChange={(v) => setForecastDays(typeof v === 'number' ? v : 7)}
                min={1}
                max={30}
                style={{ flex: '0 1 120px' }}
              />
            )}
            <Button
              onClick={() => generateMutation.mutate(false)}
              loading={generateMutation.isPending}
              disabled={!startDate || !endDate}
            >
              Generar
            </Button>
            <Button
              variant="light"
              onClick={() => generateMutation.mutate(true)}
              loading={generateMutation.isPending}
              disabled={!startDate || !endDate}
            >
              Regenerar
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            Los datos numéricos se calculan en el servidor. La IA agrega insights y recomendaciones
            en formato JSON. Caché diaria por rango de fechas.
          </Text>
        </Stack>
      </Paper>

      {generateMutation.isPending && (
        <Paper withBorder p="xl" radius="md">
          <Stack align="center" gap="sm">
            <Loader />
            <Text c="dimmed" size="sm">
              Generando informe…
            </Text>
          </Stack>
        </Paper>
      )}

      {report && !generateMutation.isPending && (
        <>
          <Alert variant="light" color={report.meta.fromCache ? 'blue' : 'teal'}>
            {report.meta.fromCache ? 'Informe en caché (hoy).' : 'Informe generado.'}
            {generatedLabel ? ` · ${generatedLabel}` : ''}
          </Alert>
          <JsonReportView report={report} />
        </>
      )}
    </Stack>
  )
}

export function StrategicAnalyticsHubPage() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsStrategicAi))

  const typesQuery = useQuery({
    queryKey: ['strategic-report-types'],
    queryFn: async () => {
      const { data } = await api.get<StrategicReportTypeInfo[]>('/api/strategic-reports/types')
      return data
    },
    enabled: canView,
  })

  if (!canView) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <Stack gap="md">
      <PageHeader
        title="Análisis estratégico"
        description="Informes con métricas calculadas y enriquecimiento IA en JSON. Seleccione un informe y defina el rango de fechas."
      />

      {typesQuery.isLoading && (
        <Paper withBorder p="xl" radius="md">
          <Stack align="center">
            <Loader size="sm" />
          </Stack>
        </Paper>
      )}

      {typesQuery.isError && (
        <Alert color="red" title="Error">
          No se pudieron cargar los tipos de informe.
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
        {(typesQuery.data ?? []).map((item) => (
          <Card
            key={item.id}
            component={Link}
            to={`/strategic-analytics/${item.id}`}
            withBorder
            padding="lg"
            radius="md"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <Title order={5}>{item.title}</Title>
            <Text size="sm" c="dimmed" mt="xs">
              {item.description}
            </Text>
            {item.supportsForecastDays && (
              <Text size="xs" c="blue" mt="sm">
                Horizonte de pronóstico configurable
              </Text>
            )}
          </Card>
        ))}
      </SimpleGrid>
    </Stack>
  )
}
