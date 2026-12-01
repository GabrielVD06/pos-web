import { Text } from '@mantine/core'
import type { SalesReportRow } from '../../../api/types'
import type { ColumnDef } from '../../../components/data-table/types'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import { formatReportDateTime } from '../../../lib/reportDates'

export const salesReportColumns: ColumnDef<SalesReportRow>[] = [
  {
    key: 'productName',
    header: 'Producto',
    sortKey: 'productName',
    getSortValue: (row) => row.productName,
    render: (row) => (
      <Text size="sm" fw={500}>
        {row.productName}
      </Text>
    ),
  },
  {
    key: 'unitPrice',
    header: 'Precio venta',
    sortKey: 'unitPrice',
    align: 'right',
    getSortValue: (row) => row.unitPrice,
    render: (row) => formatMoney(row.unitPrice),
  },
  {
    key: 'quantity',
    header: 'Cantidad',
    sortKey: 'quantity',
    align: 'right',
    getSortValue: (row) => row.quantity,
    render: (row) => formatQuantity(row.quantity),
  },
  {
    key: 'soldAtUtc',
    header: 'Fecha y hora',
    sortKey: 'soldAtUtc',
    getSortValue: (row) => row.soldAtUtc,
    render: (row) => formatReportDateTime(row.soldAtUtc),
  },
]
