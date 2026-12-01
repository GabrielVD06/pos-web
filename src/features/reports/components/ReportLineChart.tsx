import { LineChart } from '@mantine/charts'
import { Box } from '@mantine/core'
import type { ComponentProps } from 'react'
import {
  CHART_HEIGHT,
  REPORT_LINE_CHART_MARGIN,
  REPORT_LINE_Y_AXIS_WIDTH,
} from '../charts/chartUtils'

type ReportLineChartProps = Omit<ComponentProps<typeof LineChart>, 'h' | 'yAxisProps' | 'lineChartProps'>

export function ReportLineChart(props: ReportLineChartProps) {
  return (
    <Box pl={4} pr={2} style={{ overflow: 'visible' }}>
      <LineChart
        h={CHART_HEIGHT}
        yAxisProps={{
          width: REPORT_LINE_Y_AXIS_WIDTH,
          tickMargin: 6,
        }}
        lineChartProps={{
          margin: REPORT_LINE_CHART_MARGIN,
        }}
        {...props}
      />
    </Box>
  )
}
