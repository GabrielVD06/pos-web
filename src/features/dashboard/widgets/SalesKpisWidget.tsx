import { Group, Loader, SimpleGrid, Stack, Text } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { formatMoney } from '../../../lib/money'
import { DASHBOARD_KPI_ROW_MIN_WIDTH } from '../components/dashboardGridLayout'
import { getPanelIntConfig } from '../dashboardCatalog'
import { useDashboardDailySummary } from '../hooks/useDashboardDailySummary'

type SalesKpisWidgetProps = {
  config?: Record<string, unknown>
}

export function SalesKpisWidget({ config }: SalesKpisWidgetProps) {
  const days = getPanelIntConfig(config, 'days', 7)
  const { canView, reportQuery } = useDashboardDailySummary(days)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)

  useEffect(() => {
    const node = containerRef.current
    if (!node) return

    const observer = new ResizeObserver((entries) => {
      setContainerWidth(entries[0]?.contentRect.width ?? 0)
    })
    observer.observe(node)
    setContainerWidth(node.clientWidth)
    return () => observer.disconnect()
  }, [])

  if (!canView) {
    return <Text size="sm" c="dimmed">Sin permiso para ver ventas.</Text>
  }

  if (reportQuery.isLoading) {
    return (
      <Group justify="center" py="md">
        <Loader size="sm" />
      </Group>
    )
  }

  if (reportQuery.isError) {
    return <Text size="sm" c="red">No se pudieron cargar las ventas.</Text>
  }

  const data = reportQuery.data
  // Default to stacked until measured — avoids a flash of overlapping amounts.
  const useRow = containerWidth >= DASHBOARD_KPI_ROW_MIN_WIDTH

  return (
    <Stack
      ref={containerRef}
      gap={useRow ? 'xs' : 6}
      h="100%"
      // Center only when the row fits; stacked content must start at the top
      // so overflow:hidden on the panel does not clip the first label.
      justify={useRow ? 'center' : 'flex-start'}
      style={{ minHeight: 0, overflow: 'auto' }}
    >
      <Text size="xs" c="dimmed" tt="uppercase" fw={700} style={{ flexShrink: 0 }}>
        Últimos {days} días
      </Text>
      <SimpleGrid cols={useRow ? 2 : 1} spacing={useRow ? 'sm' : 6}>
        <KpiAmount
          label="Ventas"
          value={data?.grandTotalSales ?? 0}
          compact={!useRow}
        />
        <KpiAmount
          label="Compras"
          value={data?.grandTotalPurchases ?? 0}
          compact={!useRow}
        />
        <KpiAmount
          label="Egresos"
          value={data?.grandTotalCashOutflows ?? 0}
          compact={!useRow}
        />
        <KpiAmount
          label="Neto"
          value={data?.grandNetResult ?? 0}
          compact={!useRow}
        />
      </SimpleGrid>
    </Stack>
  )
}

function KpiAmount({
  label,
  value,
  compact,
}: {
  label: string
  value: number
  compact: boolean
}) {
  return (
    <Stack gap={compact ? 0 : 2} style={{ minWidth: 0 }}>
      <Text size="xs" c="dimmed" lh={1.2}>
        {label}
      </Text>
      <Text
        fw={700}
        size={compact ? 'sm' : 'lg'}
        lh={1.25}
        style={{ overflowWrap: 'anywhere', minWidth: 0 }}
      >
        {formatMoney(value)}
      </Text>
    </Stack>
  )
}
