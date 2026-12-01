import { Text } from '@mantine/core'
import type { PurchasesReportRow } from '../../../api/types'
import type { ColumnDef } from '../../../components/data-table/types'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import { formatReportDateTime } from '../../../lib/reportDates'

export const purchasesReportColumns: ColumnDef<PurchasesReportRow>[] = [
  {
    key: 'purchasedAtUtc',
    header: 'Fecha',
    sortKey: 'purchasedAtUtc',
    getSortValue: (row) => row.purchasedAtUtc,
    render: (row) => formatReportDateTime(row.purchasedAtUtc),
  },
  {
    key: 'billNumber',
    header: 'Factura',
    sortKey: 'billNumber',
    getSortValue: (row) => row.billNumber,
    render: (row) => row.billNumber,
  },
  {
    key: 'providerName',
    header: 'Proveedor',
    sortKey: 'providerName',
    getSortValue: (row) => row.providerName,
    render: (row) => (
      <Text size="sm" fw={500}>
        {row.providerName}
      </Text>
    ),
  },
  {
    key: 'ingredientName',
    header: 'Ingrediente',
    sortKey: 'ingredientName',
    getSortValue: (row) => row.ingredientName,
    render: (row) => row.ingredientName,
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
    key: 'unitPrice',
    header: 'Precio unit.',
    sortKey: 'unitPrice',
    align: 'right',
    getSortValue: (row) => row.unitPrice,
    render: (row) => formatMoney(row.unitPrice),
  },
  {
    key: 'lineTotal',
    header: 'Total',
    sortKey: 'lineTotal',
    align: 'right',
    getSortValue: (row) => row.lineTotal,
    render: (row) => formatMoney(row.lineTotal),
  },
]
