import { ActionIcon, Box, Group, NumberInput, Stack, Text } from '@mantine/core'
import type { MouseEvent } from 'react'
import { IconGripVertical, IconTrash } from '@tabler/icons-react'
import type { DashboardPanel } from '../../../api/types'
import { getWidgetMeta } from '../dashboardCatalog'
import { DashboardWidgetRenderer } from './DashboardWidgetRenderer'

type DashboardPanelChromeProps = {
  panel: DashboardPanel
  editable?: boolean
  onRemovePanel?: (panelId: string) => void
  onPanelConfigChange?: (panelId: string, config: Record<string, unknown>) => void
  onMoveStart?: (event: MouseEvent) => void
}

export function DashboardPanelChrome({
  panel,
  editable = false,
  onRemovePanel,
  onPanelConfigChange,
  onMoveStart,
}: DashboardPanelChromeProps) {
  const meta = getWidgetMeta(panel.widgetType)
  const days = typeof panel.config?.days === 'number' ? panel.config.days : 7
  const limit = typeof panel.config?.limit === 'number' ? panel.config.limit : 8

  return (
    <Stack gap="sm" h="100%">
      {(editable || meta) && (
        <Group
          justify="space-between"
          wrap="nowrap"
          gap="xs"
          className={editable ? 'dashboard-panel-drag-handle' : undefined}
          onMouseDown={editable && onMoveStart ? onMoveStart : undefined}
        >
          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
            {editable ? (
              <Box component="span" c="dimmed" style={{ display: 'flex', flexShrink: 0 }}>
                <IconGripVertical size={16} />
              </Box>
            ) : null}
            <Text size="sm" fw={600} truncate>
              {meta?.name ?? panel.widgetType}
            </Text>
          </Group>
          {editable && onRemovePanel ? (
            <ActionIcon
              variant="subtle"
              color="red"
              size="sm"
              aria-label="Quitar panel"
              onMouseDown={(event) => event.stopPropagation()}
              onClick={() => onRemovePanel(panel.id)}
            >
              <IconTrash size={16} />
            </ActionIcon>
          ) : null}
        </Group>
      )}

      {editable && onPanelConfigChange && panel.widgetType === 'sales_kpis' ? (
        <NumberInput
          label="Días del período"
          size="xs"
          min={1}
          max={90}
          value={days}
          onChange={(value) =>
            onPanelConfigChange(panel.id, {
              ...panel.config,
              days: typeof value === 'number' ? value : 7,
            })
          }
        />
      ) : null}

      {editable && onPanelConfigChange && panel.widgetType === 'sales_trend' ? (
        <NumberInput
          label="Días del gráfico"
          size="xs"
          min={1}
          max={90}
          value={days}
          onChange={(value) =>
            onPanelConfigChange(panel.id, {
              ...panel.config,
              days: typeof value === 'number' ? value : 7,
            })
          }
        />
      ) : null}

      {editable && onPanelConfigChange && panel.widgetType === 'ingredients_low_stock' ? (
        <NumberInput
          label="Máximo a listar"
          size="xs"
          min={1}
          max={30}
          value={limit}
          onChange={(value) =>
            onPanelConfigChange(panel.id, {
              ...panel.config,
              limit: typeof value === 'number' ? value : 8,
            })
          }
        />
      ) : null}

      <Box
        className="dashboard-panel-body"
        style={{ flex: 1, minHeight: 0, overflow: 'auto' }}
      >
        <DashboardWidgetRenderer panel={panel} />
      </Box>
    </Stack>
  )
}
