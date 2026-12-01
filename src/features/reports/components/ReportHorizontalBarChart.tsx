import { BarChart } from '@mantine/charts'
import { Box, Stack, Text } from '@mantine/core'
import { useMemo } from 'react'
import {
  CHART_HEIGHT,
  REPORT_BAR_CHART_MARGIN,
  resolveBarChartYAxisWidth,
  type ChartBarPoint,
} from '../charts/chartUtils'

type ReportHorizontalBarChartProps = {
  data: ChartBarPoint[]
  dataKey?: string
  seriesLabel?: string
  color?: string
  formatValue: (value: number) => string
}

export function ReportHorizontalBarChart({
  data,
  dataKey = 'category',
  seriesLabel = 'Valor',
  color = 'blue.6',
  formatValue,
}: ReportHorizontalBarChartProps) {
  const yAxisWidth = useMemo(
    () => resolveBarChartYAxisWidth(data.map((point) => point.category)),
    [data],
  )

  const chartHeight = useMemo(
    () => Math.max(CHART_HEIGHT, data.length * 34 + 56),
    [data.length],
  )

  return (
    <Box pl={4} pr={2} style={{ overflow: 'visible' }}>
      <BarChart
        h={chartHeight}
        data={data}
        dataKey={dataKey}
        orientation="vertical"
        series={[{ name: 'value', color, label: seriesLabel }]}
        valueFormatter={formatValue}
        tickLine="y"
        gridAxis="y"
        yAxisProps={{
          width: yAxisWidth,
          tickMargin: 6,
          interval: 0,
        }}
        barChartProps={{
          margin: REPORT_BAR_CHART_MARGIN,
        }}
        withTooltip
        tooltipProps={{
          content: ({ label, payload }) => {
            if (!payload?.length) return null
            const point = payload[0]?.payload as ChartBarPoint | undefined
            return (
              <Stack gap={2} p="xs">
                <Text size="sm" fw={500}>
                  {point?.fullName ?? label}
                </Text>
                <Text size="sm">{formatValue(point?.value ?? 0)}</Text>
                {point?.detail ? (
                  <Text size="xs" c="dimmed">
                    {point.detail}
                  </Text>
                ) : null}
              </Stack>
            )
          },
        }}
      />
    </Box>
  )
}
