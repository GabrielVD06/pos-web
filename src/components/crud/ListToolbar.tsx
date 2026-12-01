import { Button, Group, Switch } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import type { ReactNode } from 'react'

type Props = {
  onAdd: () => void
  /** Preferred: "+ Nuevo producto", "+ Nuevo tipo", etc. */
  addLabel?: string
  includeInactive?: boolean
  onIncludeInactiveChange?: (value: boolean) => void
  extra?: ReactNode
}

export function ListToolbar({
  onAdd,
  addLabel = '+ Nuevo',
  includeInactive,
  onIncludeInactiveChange,
  extra,
}: Props) {
  return (
    <Group justify="space-between" gap="sm" align="center" wrap="wrap">
      <Group gap="sm" align="center" wrap="wrap">
        {onIncludeInactiveChange !== undefined && (
          <Switch
            label="Mostrar inactivos"
            checked={includeInactive}
            onChange={(e) => onIncludeInactiveChange(e.currentTarget.checked)}
            styles={{ root: { minHeight: 44 } }}
          />
        )}
        {extra}
      </Group>
      <Button
        onClick={onAdd}
        leftSection={<IconPlus size={16} stroke={2} />}
        style={{ minHeight: 44 }}
      >
        {addLabel.replace(/^\+\s*/, '')}
      </Button>
    </Group>
  )
}
