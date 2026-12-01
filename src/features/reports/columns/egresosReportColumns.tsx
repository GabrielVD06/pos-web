import { Text } from '@mantine/core'
import type { CashOutflowsReportRow } from '../../../api/types'
import type { ColumnDef } from '../../../components/data-table/types'
import { CASH_MOVEMENT_TYPE_LABEL } from '../../../lib/enums'
import { formatMoney } from '../../../lib/money'
import { formatReportDate, formatReportDateTime } from '../../../lib/reportDates'

export const egresosReportColumns: ColumnDef<CashOutflowsReportRow>[] = [
  {
    key: 'businessDate',
    header: 'Día operativo',
    sortKey: 'businessDate',
    getSortValue: (row) => row.businessDate,
    render: (row) => formatReportDate(row.businessDate),
  },
  {
    key: 'occurredAtUtc',
    header: 'Registrado',
    sortKey: 'occurredAtUtc',
    getSortValue: (row) => row.occurredAtUtc,
    render: (row) => formatReportDateTime(row.occurredAtUtc),
  },
  {
    key: 'movementType',
    header: 'Tipo',
    sortKey: 'movementType',
    getSortValue: (row) => row.movementType,
    render: (row) => CASH_MOVEMENT_TYPE_LABEL[row.movementType] ?? String(row.movementType),
  },
  {
    key: 'amount',
    header: 'Monto',
    sortKey: 'amount',
    align: 'right',
    getSortValue: (row) => row.amount,
    render: (row) => (
      <Text size="sm" td={row.isVoided ? 'line-through' : undefined} c={row.isVoided ? 'dimmed' : undefined}>
        {formatMoney(row.amount)}
        {row.isVoided ? ' (anulado)' : ''}
      </Text>
    ),
  },
  {
    key: 'providerName',
    header: 'Proveedor',
    sortKey: 'providerName',
    getSortValue: (row) => row.providerName ?? '',
    render: (row) => row.providerName ?? '—',
  },
  {
    key: 'description',
    header: 'Descripción',
    sortKey: 'description',
    getSortValue: (row) => row.description,
    render: (row) => row.description || '—',
  },
  {
    key: 'isCashDrawerPayment',
    header: 'Pago de caja',
    sortKey: 'isCashDrawerPayment',
    getSortValue: (row) => (row.isCashDrawerPayment ? 1 : 0),
    render: (row) => (
      <Text size="sm" c={row.isCashDrawerPayment ? undefined : 'dimmed'}>
        {row.isCashDrawerPayment ? 'Sí' : 'No'}
      </Text>
    ),
  },
  {
    key: 'cashierEmail',
    header: 'Cajero',
    sortKey: 'cashierEmail',
    getSortValue: (row) => row.cashierEmail,
    render: (row) => row.cashierEmail || '—',
  },
]
