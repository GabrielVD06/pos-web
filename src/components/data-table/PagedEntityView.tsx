import { Center, Loader, Stack } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactNode } from 'react'
import type { ListQueryState, PagedResult } from '../../api/paging'
import { EntityList } from '../crud/EntityList'
import { ListErrorState, listEmptyCopy } from '../shared/ListStates'
import { EntityListToolbar } from './EntityListToolbar'
import { DataTableView } from './DataTableView'
import type { ColumnDef } from './types'

type Props<T> = {
  loading: boolean
  error?: boolean
  onRetry?: () => void
  data: PagedResult<T> | undefined
  columns: ColumnDef<T>[]
  listState: ListQueryState
  onToggleSort: (sortKey: string) => void
  onColumnFilter: (key: string, value: string) => void
  onClearColumnFilters?: () => void
  onSearchChange: (value: string) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  renderCard: (item: T) => ReactNode
  emptyMessage?: string
  entityPlural?: string
  searchPlaceholder?: string
  toolbarExtra?: ReactNode
  getRowId?: (row: T) => string
}

/** Tablet and desktop: table; phone: cards with shared toolbar. */
const TABLE_MIN_WIDTH = '(min-width: 48em)'

export function PagedEntityView<T extends { id: string }>({
  loading,
  error,
  onRetry,
  data,
  columns,
  listState,
  onToggleSort,
  onColumnFilter,
  onClearColumnFilters,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  renderCard,
  emptyMessage,
  entityPlural,
  searchPlaceholder,
  toolbarExtra,
  getRowId = (row) => row.id,
}: Props<T>) {
  const showTable = useMediaQuery(TABLE_MIN_WIDTH)

  if (error && !data) {
    return <ListErrorState onRetry={onRetry} />
  }

  if (loading && !data) {
    return (
      <Center py="xl">
        <Loader size="sm" />
      </Center>
    )
  }

  if (showTable) {
    return (
      <DataTableView
        columns={columns}
        data={data}
        listState={listState}
        onToggleSort={onToggleSort}
        onColumnFilter={onColumnFilter}
        onClearColumnFilters={onClearColumnFilters}
        onSearchChange={onSearchChange}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        searchPlaceholder={searchPlaceholder}
        getRowId={getRowId}
        toolbarExtra={toolbarExtra}
      />
    )
  }

  const items = data?.items ?? []
  const activeColumnFilterCount = Object.entries(listState.columnFilters).filter(([key]) => {
    const col = columns.find((c) => (c.filterKey ?? c.key) === key)
    return Boolean(col?.filter && col.filter !== 'none')
  }).length
  const hasActiveFilters =
    activeColumnFilterCount > 0 || listState.search.trim().length > 0
  const emptyCopy = listEmptyCopy({
    search: listState.search,
    hasFilters: activeColumnFilterCount > 0,
    entityPlural,
  })

  return (
    <Stack gap="md">
      <EntityListToolbar
        listState={listState}
        data={data}
        columns={columns as ColumnDef<unknown>[]}
        onSearchChange={onSearchChange}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        onClearColumnFilters={onClearColumnFilters}
        onRemoveColumnFilter={(key) => onColumnFilter(key, '')}
        searchPlaceholder={searchPlaceholder}
        activeColumnFilterCount={activeColumnFilterCount}
        extra={toolbarExtra}
      />
      <EntityList
        loading={loading}
        empty={items.length === 0}
        emptyTitle={emptyMessage ?? emptyCopy.title}
        emptyDescription={emptyMessage ? undefined : emptyCopy.description}
        emptyClearLabel={emptyCopy.clearLabel}
        onClearEmpty={
          hasActiveFilters
            ? () => {
                onClearColumnFilters?.()
                onSearchChange('')
              }
            : undefined
        }
      >
        {items.map((item) => renderCard(item))}
      </EntityList>
    </Stack>
  )
}
