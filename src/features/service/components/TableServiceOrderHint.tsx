import { Badge, Group, Text } from '@mantine/core'
import { formatMoney } from '../../../lib/recipeCost'
import type { TableServiceSummary } from '../../../api/types'

type Props = {
  table: TableServiceSummary
}

export function TableServiceOrderHint({ table }: Props) {
  if (!table.openOrderId) return null

  const pending = table.openOrderPendingKitchenLineCount ?? 0
  const total = table.openOrderTotal ?? 0

  if (pending > 0) {
    return (
      <Group gap={6} wrap="wrap">
        <Badge color="orange" variant="filled" size="sm">
          {pending} sin cocina
        </Badge>
        {total > 0 && (
          <Text size="sm" fw={700} c="teal">
            {formatMoney(total)}
          </Text>
        )}
      </Group>
    )
  }

  if (total > 0) {
    return (
      <Text size="lg" fw={700} c="teal">
        {formatMoney(total)}
      </Text>
    )
  }

  return (
    <Badge color="gray" variant="light" size="sm">
      Pedido vacío
    </Badge>
  )
}
