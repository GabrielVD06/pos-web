import { Group, Loader, SimpleGrid, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import type { TableServiceSummary } from '../../../api/types'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

export function SalonTablesWidget() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.serviceSalon))

  const tablesQuery = useQuery({
    queryKey: ['dashboard', 'salon-tables'],
    queryFn: async () => {
      const { data } = await api.get<TableServiceSummary[]>('/api/SalesOrders/tables')
      return data
    },
    enabled: canView,
  })

  if (!canView) {
    return <Text size="sm" c="dimmed">Sin permiso para ver pedidos.</Text>
  }

  if (tablesQuery.isLoading) {
    return (
      <Group justify="center" py="md">
        <Loader size="sm" />
      </Group>
    )
  }

  if (tablesQuery.isError) {
    return <Text size="sm" c="red">No se pudieron cargar los pedidos.</Text>
  }

  const tables = tablesQuery.data ?? []
  const occupied = tables.filter((t) => t.openOrderId != null).length
  const pendingKitchen = tables.reduce((sum, t) => sum + t.openOrderPendingKitchenLineCount, 0)

  return (
    <Stack gap="sm" justify="center" h="100%">
      <SimpleGrid cols={2} spacing="sm">
        <Stack gap={2}>
          <Text size="xs" c="dimmed">Mesas ocupadas</Text>
          <Text fw={700} size="xl">{occupied}</Text>
        </Stack>
        <Stack gap={2}>
          <Text size="xs" c="dimmed">Total mesas</Text>
          <Text fw={700} size="xl">{tables.length}</Text>
        </Stack>
      </SimpleGrid>
      <Group justify="space-between">
        <Text size="sm" c="dimmed">Ítems pendientes cocina</Text>
        <Text fw={600}>{pendingKitchen}</Text>
      </Group>
      <Text size="sm" component={Link} to="/service" c="blue">
        Ir a pedidos
      </Text>
    </Stack>
  )
}
