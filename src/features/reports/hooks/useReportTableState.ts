import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '../../../components/data-table/types'
import { sortReportRows } from '../lib/sortReportRows'

const DEFAULT_PAGE_SIZE = 25

type SortState = {
  sortBy: string
  sortDir: 'asc' | 'desc'
}

export function useReportTableState<T>(
  rows: T[],
  columns: ColumnDef<T>[],
  resetKey: string,
  initialSortBy: string,
  initialSortDir: 'asc' | 'desc' = 'asc',
) {
  const [sort, setSort] = useState<SortState>({
    sortBy: initialSortBy,
    sortDir: initialSortDir,
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
    setSort({ sortBy: initialSortBy, sortDir: initialSortDir })
  }, [resetKey, initialSortBy, initialSortDir])

  const { sortBy, sortDir } = sort

  const sortedRows = useMemo(
    () => sortReportRows(rows, columns, sortBy, sortDir),
    [rows, columns, sortBy, sortDir],
  )

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const safePage = Math.min(page, totalPages)

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return sortedRows.slice(start, start + pageSize)
  }, [sortedRows, safePage, pageSize])

  const toggleSort = useCallback((sortKey: string) => {
    setPage(1)
    setSort((prev) => ({
      sortBy: sortKey,
      sortDir: prev.sortBy === sortKey && prev.sortDir === 'asc' ? 'desc' : 'asc',
    }))
  }, [])

  const handlePageSizeChange = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize)
    setPage(1)
  }, [])

  return {
    pageRows,
    sortedRows,
    sortBy,
    sortDir,
    toggleSort,
    page: safePage,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalPages,
    totalItems: sortedRows.length,
  }
}
