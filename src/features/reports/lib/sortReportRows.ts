import type { ColumnDef } from '../../../components/data-table/types'

function isEmptySortValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

function compareSortValues(
  left: unknown,
  right: unknown,
  sortDir: 'asc' | 'desc',
): number {
  if (isEmptySortValue(left) && isEmptySortValue(right)) return 0
  if (isEmptySortValue(left)) return 1
  if (isEmptySortValue(right)) return -1

  let comparison = 0
  if (typeof left === 'number' && typeof right === 'number') {
    comparison = left - right
  } else {
    comparison = String(left).localeCompare(String(right), 'es', {
      sensitivity: 'base',
      numeric: true,
    })
  }

  return sortDir === 'asc' ? comparison : -comparison
}

export function sortReportRows<T>(
  rows: T[],
  columns: ColumnDef<T>[],
  sortBy: string,
  sortDir: 'asc' | 'desc',
): T[] {
  const column = columns.find((col) => (col.sortKey ?? col.key) === sortBy)
  if (!column?.getSortValue) return [...rows]

  const getSortValue = column.getSortValue
  return [...rows].sort((left, right) =>
    compareSortValues(getSortValue(left), getSortValue(right), sortDir),
  )
}
