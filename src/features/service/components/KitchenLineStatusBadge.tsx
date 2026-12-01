import { Badge, Tooltip } from '@mantine/core'
import type { SalesOrderLine } from '../../../api/types'
import { isPendingKitchenLine } from '../salesOrderLineUtils'

type Props = {
  line: SalesOrderLine
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

export function KitchenLineStatusBadge({ line, size = 'xs' }: Props) {
  const pending = isPendingKitchenLine(line)
  return (
    <Tooltip
      label={
        pending
          ? 'Aún no está en un ticket de cocina — pulse Crear pedido para enviar'
          : 'Incluido en un ticket de cocina'
      }
      withArrow
      multiline
      w={220}
    >
      <Badge
        variant="dot"
        color={pending ? 'orange' : 'teal'}
        size={size}
        style={{ cursor: 'help', flexShrink: 0 }}
        styles={{ label: { overflow: 'visible', whiteSpace: 'nowrap' } }}
      >
        {pending ? 'Sin cocina' : 'En cocina'}
      </Badge>
    </Tooltip>
  )
}
