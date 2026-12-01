import type { DailySummaryReportRow } from '../../../api/types'
import type { ColumnDef } from '../../../components/data-table/types'
import { formatMoney } from '../../../lib/money'
import { formatReportDate } from '../../../lib/reportDates'

export const salesByDateReportColumns: ColumnDef<DailySummaryReportRow>[] = [
  {
    key: 'date',
    header: 'Fecha',
    sortKey: 'date',
    getSortValue: (row) => row.date,
    render: (row) => formatReportDate(row.date),
  },
  {
    key: 'totalSales',
    header: 'Total ventas',
    sortKey: 'totalSales',
    align: 'right',
    getSortValue: (row) => row.totalSales,
    render: (row) => formatMoney(row.totalSales),
  },
  {
    key: 'totalPurchases',
    header: 'Total compras',
    sortKey: 'totalPurchases',
    align: 'right',
    getSortValue: (row) => row.totalPurchases,
    render: (row) => formatMoney(row.totalPurchases),
  },
  {
    key: 'totalCashOutflows',
    header: 'Total egresos',
    sortKey: 'totalCashOutflows',
    align: 'right',
    getSortValue: (row) => row.totalCashOutflows,
    render: (row) => formatMoney(row.totalCashOutflows),
  },
  {
    key: 'totalCashInflows',
    header: 'Ajustes entrada',
    sortKey: 'totalCashInflows',
    align: 'right',
    getSortValue: (row) => row.totalCashInflows ?? 0,
    render: (row) => formatMoney(row.totalCashInflows ?? 0),
  },
  {
    key: 'netResult',
    header: 'Resultado neto',
    sortKey: 'netResult',
    align: 'right',
    getSortValue: (row) => row.netResult,
    render: (row) => formatMoney(row.netResult),
  },
  {
    key: 'salesOrderCount',
    header: 'Facturas',
    sortKey: 'salesOrderCount',
    align: 'right',
    getSortValue: (row) => row.salesOrderCount,
    render: (row) => row.salesOrderCount,
  },
  {
    key: 'purchaseCount',
    header: 'Compras',
    sortKey: 'purchaseCount',
    align: 'right',
    getSortValue: (row) => row.purchaseCount,
    render: (row) => row.purchaseCount,
  },
  {
    key: 'cashOutflowCount',
    header: 'Egresos',
    sortKey: 'cashOutflowCount',
    align: 'right',
    getSortValue: (row) => row.cashOutflowCount,
    render: (row) => row.cashOutflowCount,
  },
  {
    key: 'itemsSold',
    header: 'Ítems vendidos',
    sortKey: 'itemsSold',
    align: 'right',
    getSortValue: (row) => row.itemsSold,
    render: (row) => row.itemsSold,
  },
]
