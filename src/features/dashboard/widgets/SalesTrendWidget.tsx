import { Loader, Stack } from '@mantine/core'
import { SalesByDateReportCharts } from '../../reports/components/SalesByDateReportCharts'
import { getPanelIntConfig } from '../dashboardCatalog'
import { useDashboardDailySummary } from '../hooks/useDashboardDailySummary'

type SalesTrendWidgetProps = {
  config?: Record<string, unknown>
}

export function SalesTrendWidget({ config }: SalesTrendWidgetProps) {
  const days = getPanelIntConfig(config, 'days', 7)
  const { canView, range, reportQuery } = useDashboardDailySummary(days)

  if (!canView) return null

  if (reportQuery.isLoading) {
    return (
      <Stack align="center" justify="center" h="100%">
        <Loader size="sm" />
      </Stack>
    )
  }

  return (
    <SalesByDateReportCharts
      rows={reportQuery.data?.rows ?? []}
      startDate={range.start}
      endDate={range.end}
      loading={reportQuery.isLoading}
      error={reportQuery.isError}
    />
  )
}
