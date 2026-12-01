import { Button, Group } from '@mantine/core'
import { IconFileSpreadsheet, IconFileTypeCsv, IconFileTypePdf } from '@tabler/icons-react'
import {
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
  type ExportColumn,
  type ReportExportMeta,
} from '../../../lib/reportExport'

type ReportExportButtonsProps<T> = {
  meta: ReportExportMeta
  columns: ExportColumn<T>[]
  rows: T[]
  disabled?: boolean
}

export function ReportExportButtons<T>({
  meta,
  columns,
  rows,
  disabled = false,
}: ReportExportButtonsProps<T>) {
  const noData = rows.length === 0

  return (
    <Group gap="xs">
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconFileTypeCsv size={16} />}
        disabled={disabled || noData}
        onClick={() => exportReportCsv(meta, columns, rows)}
      >
        CSV
      </Button>
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconFileSpreadsheet size={16} />}
        disabled={disabled || noData}
        onClick={() => exportReportExcel(meta, columns, rows)}
      >
        Excel
      </Button>
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconFileTypePdf size={16} />}
        disabled={disabled || noData}
        onClick={() => exportReportPdf(meta, columns, rows)}
      >
        PDF
      </Button>
    </Group>
  )
}
