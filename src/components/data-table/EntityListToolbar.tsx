import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Pagination,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { IconFilter, IconSearch, IconX } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import type { ListQueryState, PagedResult } from '../../api/paging'
import { PAGE_SIZE_OPTIONS } from '../../api/paging'
import type { ColumnDef } from './types'

export type ActiveFilterChip = {
  key: string
  label: string
}

type Props = {
  listState: ListQueryState
  data: PagedResult<unknown> | undefined
  columns: ColumnDef<unknown>[]
  onSearchChange: (value: string) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onClearColumnFilters?: () => void
  onRemoveColumnFilter?: (key: string) => void
  searchPlaceholder?: string
  showColumnFilters?: boolean
  onToggleColumnFilters?: () => void
  activeColumnFilterCount?: number
  extra?: ReactNode
}

function isColumnFilterable(col: ColumnDef<unknown> | undefined) {
  return Boolean(col?.filter && col.filter !== 'none')
}

function buildFilterChips(
  columns: ColumnDef<unknown>[],
  columnFilters: Record<string, string>,
): ActiveFilterChip[] {
  return Object.entries(columnFilters).flatMap(([key, value]) => {
    const col = columns.find((c) => (c.filterKey ?? c.key) === key)
    if (!isColumnFilterable(col)) return []
    const header = col?.header ?? key
    const displayValue =
      col?.filter === 'select' && col.filterOptions
        ? (col.filterOptions.find((o) => o.value === value)?.label ?? value)
        : value
    return [{ key, label: `${header}: ${displayValue}` }]
  })
}

function rangeLabel(listState: ListQueryState, data: PagedResult<unknown>): string {
  const total = data.totalCount
  if (total === 0) return '0 registros'
  const start = (listState.page - 1) * listState.pageSize + 1
  const end = Math.min(listState.page * listState.pageSize, total)
  if (data.totalPages <= 1) {
    return `${total} registro${total === 1 ? '' : 's'}`
  }
  return `Mostrando ${start}–${end} de ${total}`
}

export function EntityListToolbar({
  listState,
  data,
  columns,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onClearColumnFilters,
  onRemoveColumnFilter,
  searchPlaceholder = 'Buscar…',
  showColumnFilters,
  onToggleColumnFilters,
  activeColumnFilterCount = 0,
  extra,
}: Props) {
  const totalPages = data?.totalPages ?? 0
  const chips = buildFilterChips(columns, listState.columnFilters)
  const filterableColumns = columns.some((c) => c.filter && c.filter !== 'none')
  const hasSearch = listState.search.trim().length > 0

  return (
    <Stack gap="sm">
      <Paper withBorder p="sm" radius="md" className="entity-list-toolbar">
        <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
          <Group gap="sm" wrap="wrap" align="flex-end" style={{ flex: '1 1 280px' }}>
            <TextInput
              placeholder={searchPlaceholder}
              value={listState.search}
              onChange={(e) => onSearchChange(e.currentTarget.value)}
              leftSection={<IconSearch size={16} stroke={1.5} />}
              rightSection={
                hasSearch ? (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => onSearchChange('')}
                    aria-label="Limpiar búsqueda"
                    style={{ minWidth: 44, minHeight: 44 }}
                  >
                    <IconX size={16} />
                  </ActionIcon>
                ) : undefined
              }
              style={{ flex: '1 1 220px', minWidth: 200 }}
              aria-label="Buscar"
            />
            {filterableColumns && onToggleColumnFilters && (
              <Button
                variant={showColumnFilters || activeColumnFilterCount > 0 ? 'filled' : 'light'}
                leftSection={<IconFilter size={16} />}
                onClick={onToggleColumnFilters}
                style={{ minHeight: 44 }}
              >
                {activeColumnFilterCount > 0
                  ? `Filtros (${activeColumnFilterCount})`
                  : 'Filtros'}
              </Button>
            )}
            {extra}
          </Group>
          <Text size="sm" c="dimmed" fw={500} style={{ whiteSpace: 'nowrap' }}>
            {data ? rangeLabel(listState, data) : ' '}
          </Text>
        </Group>

        {chips.length > 0 && (
          <Group gap="xs" mt="sm" wrap="wrap">
            {chips.map((chip) => (
              <Badge
                key={chip.key}
                variant="light"
                color="amber"
                size="lg"
                rightSection={
                  onRemoveColumnFilter ? (
                    <ActionIcon
                      size="xs"
                      variant="transparent"
                      color="amber"
                      onClick={() => onRemoveColumnFilter(chip.key)}
                      aria-label={`Quitar filtro ${chip.label}`}
                    >
                      <IconX size={12} />
                    </ActionIcon>
                  ) : undefined
                }
              >
                {chip.label}
              </Badge>
            ))}
            {chips.length > 0 && (onRemoveColumnFilter || onClearColumnFilters) && (
              <Button
                variant="subtle"
                size="compact-sm"
                color="gray"
                onClick={() => {
                  if (onRemoveColumnFilter) {
                    chips.forEach((chip) => onRemoveColumnFilter(chip.key))
                    return
                  }
                  onClearColumnFilters?.()
                }}
              >
                Limpiar filtros
              </Button>
            )}
          </Group>
        )}
      </Paper>

      <Group justify="space-between" align="center" wrap="wrap" gap="md">
        <Select
          label="Filas por página"
          data={PAGE_SIZE_OPTIONS.map((v) => ({ value: v, label: v }))}
          value={String(listState.pageSize)}
          onChange={(v) => onPageSizeChange(Number(v ?? listState.pageSize))}
          w={110}
          size="sm"
        />
        {totalPages > 1 ? (
          <Pagination
            value={listState.page}
            onChange={onPageChange}
            total={totalPages}
            size="md"
            withEdges
            getControlProps={(control) => {
              if (control === 'first') return { 'aria-label': 'Ir a la primera página' }
              if (control === 'last') return { 'aria-label': 'Ir a la última página' }
              if (control === 'previous') return { 'aria-label': 'Ir a la página anterior' }
              if (control === 'next') return { 'aria-label': 'Ir a la página siguiente' }
              return {}
            }}
          />
        ) : null}
      </Group>
    </Stack>
  )
}
