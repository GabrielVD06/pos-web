import { Button, Group, SegmentedControl, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../../api/client'
import type { SalesOrder, TableServiceSummary } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { TableServiceFloorPlanView } from '../components/TableServiceFloorPlanView'
import { TableServiceListView } from '../components/TableServiceListView'
import { NewDeliveryModal } from '../components/NewDeliveryModal'

type ViewMode = 'list' | 'floor'

export function TableServicePage() {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [deliveryOpen, setDeliveryOpen] = useState(false)

  const tablesQuery = useQuery({
    queryKey: ['tableService'],
    queryFn: async () => {
      const { data } = await api.get<TableServiceSummary[]>('/api/SalesOrders/tables')
      return data
    },
    refetchInterval: 15_000,
  })

  const tables = tablesQuery.data ?? []
  const salonTables = tables.filter((t) => !t.isDeliverySlot)
  const openDeliveries = tables.filter((t) => t.isDeliverySlot && t.openOrderId)

  const openOrder = (table: TableServiceSummary) => {
    if (deliveryOpen) return
    navigate(`/service/tables/${table.tableId}/order`)
  }

  return (
    <Stack gap="lg">
      <PageHeader
        title="Pedidos"
        description="Toque una mesa para tomar o continuar el pedido"
        actions={
          <Button type="button" onClick={() => setDeliveryOpen(true)}>
            Nuevo domicilio
          </Button>
        }
      />

      <Group justify="flex-end">
        <SegmentedControl
          value={viewMode}
          onChange={(v) => setViewMode(v as ViewMode)}
          data={[
            { label: 'Lista', value: 'list' },
            { label: 'Plano', value: 'floor' },
          ]}
        />
      </Group>

      {tablesQuery.isLoading && <Text c="dimmed">Cargando mesas…</Text>}
      {tablesQuery.isError && <Text c="red">No se pudieron cargar las mesas.</Text>}

      {!tablesQuery.isLoading && !tablesQuery.isError && viewMode === 'list' && (
        <TableServiceListView
          tables={[...openDeliveries, ...salonTables]}
          onOpenTable={openOrder}
        />
      )}

      {!tablesQuery.isLoading && !tablesQuery.isError && viewMode === 'floor' && (
        <TableServiceFloorPlanView tables={salonTables} onOpenTable={openOrder} />
      )}

      <NewDeliveryModal
        opened={deliveryOpen}
        onClose={() => setDeliveryOpen(false)}
        onStarted={(order: SalesOrder) => {
          setDeliveryOpen(false)
          if (order.diningTableId) navigate(`/service/tables/${order.diningTableId}/order`)
        }}
      />
    </Stack>
  )
}
