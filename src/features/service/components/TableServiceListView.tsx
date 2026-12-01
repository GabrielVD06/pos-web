import { Badge, Box, Group, SimpleGrid, Stack, Text, UnstyledButton } from '@mantine/core'
import { formatMoney } from '../../../lib/money'
import type { TableServiceSummary } from '../../../api/types'
import { E_TABLE_STATUS_LABEL, ETableStatus } from '../../../lib/enums'
import { tableServiceStatusColor } from '../tableServiceUtils'

type Props = {
  tables: TableServiceSummary[]
  onOpenTable: (table: TableServiceSummary) => void
}

function tableMetaLine(table: TableServiceSummary): string {
  if (table.isDeliverySlot || table.isDeliveryOrder) {
    const address = table.deliveryAddress?.trim()
    const total = table.openOrderTotal ?? 0
    if (address && total > 0) return `${address} · ${formatMoney(total)}`
    if (address) return address
    return total > 0 ? formatMoney(total) : 'Domicilio'
  }
  const covers = `${table.capacity}`
  if (!table.openOrderId) {
    return table.status === ETableStatus.Available
      ? `${covers} libres`
      : `${covers} comensales`
  }
  const total = table.openOrderTotal ?? 0
  if (total > 0) return `${covers} · ${formatMoney(total)}`
  return `${covers} · vacío`
}

export function TableServiceListView({ tables, onOpenTable }: Props) {
  const zones = [...new Set(tables.map((t) => t.zone).filter(Boolean))] as string[]

  return (
    <>
      {(zones.length > 0 ? zones : [null]).map((zone) => {
        const zoneTables = tables.filter((t) => (zone ? t.zone === zone : true))
        if (zoneTables.length === 0) return null
        return (
          <Stack key={zone ?? 'all'} gap="sm">
            {zone && (
              <Text size="sm" fw={600} c="dimmed" tt="uppercase">
                {zone}
              </Text>
            )}
            <SimpleGrid cols={{ base: 3, sm: 4, md: 5, lg: 6 }} spacing="xs">
              {zoneTables.map((table) => {
                const color = tableServiceStatusColor(table.status)
                const pending = table.openOrderPendingKitchenLineCount ?? 0
                return (
                  <UnstyledButton
                    key={table.tableId}
                    className={`service-table-tile service-table-tile--${color}`}
                    onClick={() => onOpenTable(table)}
                    aria-label={`${table.code}, ${E_TABLE_STATUS_LABEL[table.status]}`}
                  >
                    <Box className="service-table-tile__strip" aria-hidden />
                    <Stack gap={4} className="service-table-tile__body">
                      <Group justify="space-between" wrap="nowrap" gap={4} align="flex-start">
                        <Text fw={700} size="lg" lh={1.15} className="service-table-tile__code">
                          {table.isDeliveryOrder || table.isDeliverySlot
                            ? table.deliveryCustomerName || 'Domicilio'
                            : table.code}
                        </Text>
                        <Badge
                          color={color}
                          variant="light"
                          size="xs"
                          className="service-table-tile__badge"
                        >
                          {E_TABLE_STATUS_LABEL[table.status]}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed" lineClamp={1} className="service-table-tile__meta">
                        {tableMetaLine(table)}
                      </Text>
                      {pending > 0 ? (
                        <Badge color="orange" variant="filled" size="xs" w="fit-content">
                          {pending} sin cocina
                        </Badge>
                      ) : null}
                      <Text
                        size="xs"
                        fw={600}
                        c={color}
                        mt={2}
                        className="service-table-tile__hint"
                        visibleFrom="md"
                      >
                        {table.openOrderId
                          ? 'Continuar ›'
                          : table.status === ETableStatus.Available
                            ? 'Abrir ›'
                            : 'Iniciar ›'}
                      </Text>
                    </Stack>
                  </UnstyledButton>
                )
              })}
            </SimpleGrid>
          </Stack>
        )
      })}
    </>
  )
}
