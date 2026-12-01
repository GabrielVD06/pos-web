import { Badge, Group, Loader, ScrollArea, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../../api/client'
import type { IngredientsReport } from '../../../api/types'
import { useInventoryEnabled } from '../../../hooks/useInventoryEnabled'
import { formatIngredientUnit } from '../../../lib/ingredientUnit'
import { FeatureCodes } from '../../../lib/permissions'
import { formatQuantity } from '../../../lib/quantity'
import { useAuthStore } from '../../../stores/authStore'
import { getPanelIntConfig } from '../dashboardCatalog'

type IngredientsLowStockWidgetProps = {
  config?: Record<string, unknown>
}

export function IngredientsLowStockWidget({ config }: IngredientsLowStockWidgetProps) {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsIngredients))
  const { inventoryEnabled, isLoading: inventoryLoading } = useInventoryEnabled()
  const limit = getPanelIntConfig(config, 'limit', 8)
  const showInventory = canView && inventoryEnabled === true

  const reportQuery = useQuery({
    queryKey: ['dashboard', 'ingredients-low-stock'],
    queryFn: async () => {
      const { data } = await api.get<IngredientsReport>('/api/reports/ingredients')
      return data
    },
    enabled: showInventory,
  })

  if (!canView) {
    return <Text size="sm" c="dimmed">Sin permiso para ver inventario.</Text>
  }

  if (inventoryLoading || inventoryEnabled === null) {
    return (
      <Group justify="center" py="md">
        <Loader size="sm" />
      </Group>
    )
  }

  if (!inventoryEnabled) {
    return <Text size="sm" c="dimmed">Inventario desactivado para este local.</Text>
  }

  if (reportQuery.isLoading) {
    return (
      <Group justify="center" py="md">
        <Loader size="sm" />
      </Group>
    )
  }

  if (reportQuery.isError) {
    return <Text size="sm" c="red">No se pudo cargar el inventario.</Text>
  }

  const lowStock = (reportQuery.data?.rows ?? [])
    .filter((row) => {
      if (row.stockQuantity == null || row.reorderLevel == null) return false
      return row.stockQuantity <= row.reorderLevel
    })
    .slice(0, limit)

  if (lowStock.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        No hay ingredientes por debajo del nivel de reorden.
      </Text>
    )
  }

  return (
    <ScrollArea h="100%" type="auto" offsetScrollbars>
      <Stack gap="xs">
        {lowStock.map((row) => (
          <Group key={row.ingredientName} justify="space-between" wrap="nowrap">
            <Text size="sm" truncate>
              {row.ingredientName}
            </Text>
            <Badge color="orange" variant="light">
              {formatQuantity(row.stockQuantity)} {formatIngredientUnit(row.unit)}
            </Badge>
          </Group>
        ))}
      </Stack>
    </ScrollArea>
  )
}
