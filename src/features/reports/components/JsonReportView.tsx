import {
  Alert,
  Badge,
  Box,
  Card,
  Group,
  Paper,
  ScrollArea,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import type {
  StrategicJsonKpi,
  StrategicJsonReportDocument,
  StrategicJsonReportSection,
} from '../../../api/types'
import { formatMoney } from '../../../lib/money'
import { ReportChartPanel } from './ReportChartPanel'
import { ReportHorizontalBarChart } from './ReportHorizontalBarChart'
import { toBarPoints } from '../charts/chartUtils'

type JsonReportViewProps = {
  report: StrategicJsonReportDocument
}

const KPI_TONE: Record<string, string> = {
  default: 'gray',
  success: 'teal',
  warning: 'yellow',
  danger: 'red',
}

const QUADRANT_COLOR: Record<string, string> = {
  Estrella: 'teal',
  Vaca: 'blue',
  Rompecabezas: 'grape',
  Perro: 'orange',
}

export function JsonReportView({ report }: JsonReportViewProps) {
  return (
    <Stack gap="md">
      {report.meta.description && (
        <Text size="sm" c="dimmed">
          {report.meta.description}
        </Text>
      )}

      {report.summary.kpis.length > 0 && (
        <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="md">
          {report.summary.kpis.map((kpi) => (
            <KpiCard key={kpi.id} kpi={kpi} />
          ))}
        </SimpleGrid>
      )}

      {(report.summary.insights.length > 0 || report.summary.recommendations.length > 0) && (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {report.summary.insights.length > 0 && (
            <Paper withBorder p="md" radius="md">
              <Title order={5} mb="sm">
                Insights (IA)
              </Title>
              <Stack gap="xs">
                {report.summary.insights.map((item, i) => (
                  <Text key={i} size="sm">
                    • {item}
                  </Text>
                ))}
              </Stack>
            </Paper>
          )}
          {report.summary.recommendations.length > 0 && (
            <Paper withBorder p="md" radius="md">
              <Title order={5} mb="sm">
                Recomendaciones (IA)
              </Title>
              <Stack gap="xs">
                {report.summary.recommendations.map((item, i) => (
                  <Text key={i} size="sm">
                    • {item}
                  </Text>
                ))}
              </Stack>
            </Paper>
          )}
        </SimpleGrid>
      )}

      {report.sections.map((section, index) => (
        <JsonReportSectionView key={`${section.type}-${index}`} section={section} />
      ))}
    </Stack>
  )
}

function KpiCard({ kpi }: { kpi: StrategicJsonKpi }) {
  return (
    <Card withBorder padding="md" radius="md">
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {kpi.label}
      </Text>
      <Text size="xl" fw={700} mt={4} c={KPI_TONE[kpi.tone] ?? 'gray'}>
        {kpi.value}
      </Text>
      {kpi.hint && (
        <Text size="xs" c="dimmed" mt={4}>
          {kpi.hint}
        </Text>
      )}
    </Card>
  )
}

function JsonReportSectionView({ section }: { section: StrategicJsonReportSection }) {
  switch (section.type) {
    case 'text':
      return (
        <Paper withBorder p="md" radius="md">
          <Title order={5} mb="xs">
            {section.title}
          </Title>
          <Text size="sm">{section.content}</Text>
        </Paper>
      )
    case 'alert':
      return (
        <Alert variant="light" color={section.alertTone ?? 'blue'} title={section.title}>
          {section.content}
        </Alert>
      )
    case 'table':
      return <JsonTableSection section={section} />
    case 'chart':
      return <JsonChartSection section={section} />
    case 'matrix':
      return <JsonMatrixSection section={section} />
    default:
      return null
  }
}

function JsonTableSection({ section }: { section: StrategicJsonReportSection }) {
  const columns = section.columns ?? []
  const rows = section.rows ?? []

  return (
    <Paper withBorder radius="md" p="md">
      <Title order={5} mb="md">
        {section.title}
      </Title>
      <ScrollArea>
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead>
            <Table.Tr>
              {columns.map((col) => (
                <Table.Th key={col.key} style={{ textAlign: tableAlign(col.align) }}>
                  {col.label}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((row, rowIndex) => (
              <Table.Tr key={rowIndex}>
                {columns.map((col) => (
                  <Table.Td key={col.key} style={{ textAlign: tableAlign(col.align) }}>
                    {formatCell(row[col.key], col.format)}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Paper>
  )
}

function tableAlign(align?: string | null): 'left' | 'center' | 'right' {
  if (align === 'center' || align === 'right') return align
  return 'left'
}

function formatCell(value: unknown, format?: string | null): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'number') {
    if (format === 'money') return formatMoney(value)
    if (format === 'percent') return `${value.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
    return value.toLocaleString('es-CO', { maximumFractionDigits: 2 })
  }
  return String(value)
}

function JsonChartSection({ section }: { section: StrategicJsonReportSection }) {
  const points = section.points ?? []
  const series = section.series ?? []

  if (section.chartType === 'line' && series.length > 0) {
    const byCategory = new Map<string, Record<string, string | number>>()
    for (const point of points) {
      const row = byCategory.get(point.category) ?? { category: point.category }
      const key = point.seriesKey ?? 'value'
      row[key] = point.value
      byCategory.set(point.category, row)
    }
    const data = [...byCategory.values()]

    return (
      <ReportChartPanel title={section.title} empty={data.length === 0}>
        <Box h={280}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              {series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  dot={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </ReportChartPanel>
    )
  }

  const barData = toBarPoints(
    points.map((p) => ({
      name: p.category,
      shortName: p.category,
      value: p.value,
    })),
  )

  return (
    <ReportChartPanel title={section.title} empty={barData.length === 0}>
      <ReportHorizontalBarChart
        data={barData}
        seriesLabel={section.valueLabel ?? 'Valor'}
        color="blue.6"
        formatValue={(v) =>
          section.valueLabel?.includes('%') || section.title.toLowerCase().includes('%')
            ? `${v.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
            : formatMoney(v)
        }
      />
    </ReportChartPanel>
  )
}

function JsonMatrixSection({ section }: { section: StrategicJsonReportSection }) {
  const items = section.items ?? []
  const data = items.map((item) => ({
    name: item.label,
    x: item.x,
    y: item.y,
    quadrant: item.quadrant,
    detail: item.detail,
  }))

  return (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" mb="md">
        <Title order={5}>{section.title}</Title>
        <Group gap="xs">
          {Object.entries(QUADRANT_COLOR).map(([name, color]) => (
            <Badge key={name} color={color} variant="light" size="sm">
              {name}
            </Badge>
          ))}
        </Group>
      </Group>
      <Box h={320}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 16, bottom: 16, left: 16 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              name={section.xAxisLabel ?? 'X'}
              unit="%"
              tick={{ fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name={section.yAxisLabel ?? 'Y'}
              unit="%"
              tick={{ fontSize: 11 }}
            />
            <ZAxis range={[80, 80]} />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              formatter={(value: number, name: string) => [
                `${value.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`,
                name,
              ]}
              labelFormatter={(_, payload) => {
                const row = payload?.[0]?.payload as { name?: string; quadrant?: string; detail?: string }
                return [row?.name, row?.quadrant, row?.detail].filter(Boolean).join(' · ')
              }}
            />
            <Scatter data={data} fill="#228be6" />
          </ScatterChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  )
}
