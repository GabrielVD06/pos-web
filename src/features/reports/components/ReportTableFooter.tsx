import { Group, Pagination, Select, Text } from '@mantine/core'
import { PAGE_SIZE_OPTIONS } from '../../../api/paging'

type ReportTableFooterProps = {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export function ReportTableFooter({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: ReportTableFooterProps) {
  if (totalItems === 0) return null

  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, totalItems)

  return (
    <Group justify="space-between" align="center" wrap="wrap" gap="md" mt="md">
      <Text size="sm" c="dimmed">
        {from}–{to} de {totalItems}
      </Text>
      <Group gap="md" wrap="wrap">
        <Select
          label="Filas por página"
          data={PAGE_SIZE_OPTIONS.map((v) => ({ value: v, label: v }))}
          value={String(pageSize)}
          onChange={(v) => onPageSizeChange(Number(v ?? pageSize))}
          w={120}
          size="sm"
        />
        <Pagination
          value={page}
          onChange={onPageChange}
          total={totalPages}
          size="md"
          withEdges
        />
      </Group>
    </Group>
  )
}
