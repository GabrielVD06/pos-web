import {
  Badge,
  Button,
  Group,
  Stack,
  Switch,
  Tabs,
  Text,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { TableServiceSummary } from '../../../api/types'
import { E_TABLE_STATUS_LABEL } from '../../../lib/enums'
import '../table-service-floor.css'
import {
  clampLayoutPercent,
  defaultLayoutPosition,
  groupTablesByZone,
  tableServiceStatusColor,
} from '../tableServiceUtils'

type LayoutPosition = { x: number; y: number }

type Props = {
  tables: TableServiceSummary[]
  onOpenTable: (table: TableServiceSummary) => void
}

function readPositionsFromServer(zoneTables: TableServiceSummary[]): Record<string, LayoutPosition> {
  const next: Record<string, LayoutPosition> = {}
  for (const t of zoneTables) {
    if (t.layoutX != null && t.layoutY != null) {
      next[t.tableId] = { x: t.layoutX, y: t.layoutY }
    }
  }
  return next
}

function chipPosition(
  table: TableServiceSummary,
  index: number,
  positions: Record<string, LayoutPosition>,
  includeFallback: boolean,
): LayoutPosition | null {
  if (positions[table.tableId]) return positions[table.tableId]
  if (table.layoutX != null && table.layoutY != null) {
    return { x: table.layoutX, y: table.layoutY }
  }
  if (!includeFallback) return null
  return defaultLayoutPosition(index)
}

export function TableServiceFloorPlanView({ tables, onOpenTable }: Props) {
  const queryClient = useQueryClient()
  const canvasRef = useRef<HTMLDivElement>(null)
  const [editLayout, setEditLayout] = useState(false)
  const [activeZone, setActiveZone] = useState<string | null>(null)
  const [positions, setPositions] = useState<Record<string, LayoutPosition>>({})
  const [draggingId, setDraggingId] = useState<string | null>(null)

  const zoneGroups = useMemo(() => groupTablesByZone(tables), [tables])

  useEffect(() => {
    if (zoneGroups.length === 0) return
    const exists = zoneGroups.some((g) => (g.zone ?? '') === (activeZone ?? ''))
    if (!exists) setActiveZone(zoneGroups[0].zone)
  }, [zoneGroups, activeZone])

  const activeGroup = zoneGroups.find((g) => g.zone === activeZone) ?? zoneGroups[0]
  const zoneTables = activeGroup?.tables ?? []

  useEffect(() => {
    if (!activeGroup) return
    setPositions(readPositionsFromServer(activeGroup.tables))
    setDraggingId(null)
  }, [activeGroup?.zone, tables])

  const unplacedIds = useMemo(
    () =>
      zoneTables
        .filter((t) => t.layoutX == null || t.layoutY == null)
        .map((t) => t.tableId),
    [zoneTables],
  )

  const saveLayoutsMutation = useMutation({
    mutationFn: async (items: { tableId: string; layoutX: number; layoutY: number }[]) => {
      await api.patch('/api/DiningTables/layouts', { items })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tableService'] })
      setEditLayout(false)
      notifications.show({
        title: 'Distribución guardada',
        message: 'El plano de mesas quedó actualizado.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const moveChip = useCallback((tableId: string, clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * 100
    const y = ((clientY - rect.top) / rect.height) * 100
    setPositions((prev) => ({
      ...prev,
      [tableId]: { x: clampLayoutPercent(x), y: clampLayoutPercent(y) },
    }))
  }, [])

  const handlePointerDown = (tableId: string, e: React.PointerEvent) => {
    if (!editLayout) return
    e.preventDefault()
    e.stopPropagation()
    setDraggingId(tableId)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId || !editLayout) return
    moveChip(draggingId, e.clientX, e.clientY)
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingId) {
      try {
        ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
    }
    setDraggingId(null)
  }

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (!editLayout || draggingId) return
    if (e.target !== canvasRef.current) return
  }

  const handleSaveLayout = () => {
    const items: { tableId: string; layoutX: number; layoutY: number }[] = []
    zoneTables.forEach((t, index) => {
      const pos = chipPosition(t, index, positions, true)
      if (pos) items.push({ tableId: t.tableId, layoutX: pos.x, layoutY: pos.y })
    })
    if (items.length === 0) return
    saveLayoutsMutation.mutate(items)
  }

  const placeUnplaced = (tableId: string) => {
    const index = unplacedIds.indexOf(tableId)
    const fallback = defaultLayoutPosition(Math.max(0, index))
    setPositions((prev) => ({
      ...prev,
      [tableId]: { x: fallback.x, y: fallback.y },
    }))
  }

  if (tables.length === 0) {
    return (
      <Text size="sm" c="dimmed" ta="center" py="xl">
        No hay mesas activas.
      </Text>
    )
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap">
        <Switch
          label="Editar distribución"
          checked={editLayout}
          onChange={(e) => setEditLayout(e.currentTarget.checked)}
          color="orange"
        />
        {editLayout && (
          <Group gap="sm">
            <Button
              variant="default"
              onClick={() => {
                if (activeGroup) setPositions(readPositionsFromServer(activeGroup.tables))
                setEditLayout(false)
              }}
            >
              Cancelar
            </Button>
            <Button
              color="orange"
              loading={saveLayoutsMutation.isPending}
              onClick={handleSaveLayout}
            >
              Guardar distribución
            </Button>
          </Group>
        )}
      </Group>

      {zoneGroups.length > 1 && (
        <Tabs
          value={activeZone ?? ''}
          onChange={(v) => setActiveZone(v === '' ? null : v)}
        >
          <Tabs.List>
            {zoneGroups.map((g) => (
              <Tabs.Tab key={g.label} value={g.zone ?? ''}>
                {g.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
      )}

      {zoneGroups.length === 1 && activeGroup && (
        <Text size="sm" fw={600} c="dimmed" tt="uppercase">
          {activeGroup.label}
        </Text>
      )}

      <div
        ref={canvasRef}
        className={`table-floor-canvas${editLayout ? ' table-floor-canvas--editing' : ''}`}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClick={handleCanvasClick}
      >
        {zoneTables.map((table, index) => {
          const pos = chipPosition(table, index, positions, !editLayout)
          if (!pos) return null
          const color = tableServiceStatusColor(table.status)
          const isUnplacedOnServer = table.layoutX == null || table.layoutY == null
          return (
            <div
              key={table.tableId}
              className="table-floor-chip"
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                borderColor: `var(--mantine-color-${color}-5)`,
                opacity: editLayout && isUnplacedOnServer ? 0.85 : 1,
              }}
              onPointerDown={(e) => handlePointerDown(table.tableId, e)}
              onPointerMove={(e) => {
                if (draggingId === table.tableId) moveChip(table.tableId, e.clientX, e.clientY)
              }}
              onPointerUp={handlePointerUp}
              onClick={(e) => {
                if (editLayout) {
                  e.stopPropagation()
                  return
                }
                onOpenTable(table)
              }}
            >
              <div className="table-floor-chip__code">{table.code}</div>
              <div className="table-floor-chip__meta">
                {E_TABLE_STATUS_LABEL[table.status]}
                {table.openOrderId && (table.openOrderPendingKitchenLineCount ?? 0) > 0
                  ? ` · ${table.openOrderPendingKitchenLineCount} sin cocina`
                  : table.openOrderId && (table.openOrderTotal ?? 0) > 0
                    ? ` · pedido activo`
                    : table.openOrderId
                      ? ' · pedido'
                      : ''}
              </div>
            </div>
          )
        })}
      </div>

      {editLayout && unplacedIds.length > 0 && (
        <Stack gap="xs">
          <Text size="xs" fw={600} c="dimmed">
            Sin posición guardada (pulse para colocar en el plano)
          </Text>
          <div className="table-floor-unplaced">
            {unplacedIds.map((id) => {
              const table = zoneTables.find((t) => t.tableId === id)
              if (!table) return null
              return (
                <Badge
                  key={id}
                  size="lg"
                  variant="outline"
                  color="orange"
                  style={{ cursor: 'pointer' }}
                  onClick={() => placeUnplaced(id)}
                >
                  {table.code}
                </Badge>
              )
            })}
          </div>
        </Stack>
      )}

      {!editLayout && (
        <Text size="xs" c="dimmed" ta="center">
          Toque una mesa para abrir el pedido. Active <strong>Editar distribución</strong> para
          mover las mesas.
        </Text>
      )}
    </Stack>
  )
}
