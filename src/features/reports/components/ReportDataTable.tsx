import { Center, Paper, ScrollArea, Table, Text } from '@mantine/core'
import { SortHeader } from '../../../components/data-table/SortHeader'
import type { ColumnAlign, ColumnDef } from '../../../components/data-table/types'

type ReportDataTableProps<T> = {
  columns: ColumnDef<T>[]
  rows: T[]
  sortBy: string
  sortDir: 'asc' | 'desc'
  onToggleSort: (sortKey: string) => void
  minWidth?: number
  emptyMessage?: string
  getRowKey?: (row: T, index: number) => string
}

function headerAlign(align?: ColumnAlign) {
  if (align === 'right') return 'right'
  if (align === 'center') return 'center'
  return 'left'
}

export function ReportDataTable<T>({
  columns,
  rows,
  sortBy,
  sortDir,
  onToggleSort,
  minWidth = 640,
  emptyMessage = 'Sin registros para mostrar.',
  getRowKey,
}: ReportDataTableProps<T>) {
  return (
    <Paper withBorder radius="md" className="data-table-shell">
      <ScrollArea type="auto" offsetScrollbars>
        <Table
          striped
          highlightOnHover
          withTableBorder={false}
          withColumnBorders
          className="entity-data-table"
          miw={minWidth}
        >
          <Table.Thead className="entity-data-table-head">
            <Table.Tr>
              {columns.map((col) => {
                const columnSortKey = col.sortKey ?? col.key
                const sortable = col.sortKey !== undefined
                const active = sortBy === columnSortKey

                return (
                  <Table.Th key={col.key} ta="center" style={{ minWidth: col.width }}>
                    {sortable ? (
                      <SortHeader
                        label={col.header}
                        active={active}
                        dir={sortDir}
                        onClick={() => onToggleSort(columnSortKey)}
                      />
                    ) : (
                      <Text size="xs" fw={600}>
                        {col.header}
                      </Text>
                    )}
                  </Table.Th>
                )
              })}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={columns.length}>
                  <Center py="xl">
                    <Text size="sm" c="dimmed" ta="center">
                      {emptyMessage}
                    </Text>
                  </Center>
                </Table.Td>
              </Table.Tr>
            ) : (
              rows.map((row, index) => (
                <Table.Tr key={getRowKey?.(row, index) ?? String(index)}>
                  {columns.map((col) => (
                    <Table.Td key={col.key} ta={headerAlign(col.align)}>
                      {col.render(row)}
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Paper>
  )
}
