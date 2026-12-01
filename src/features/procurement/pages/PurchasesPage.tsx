import { Button, Group, Stack, Text } from '@mantine/core'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { PurchaseListItem } from '../../../api/types'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInventoryEnabled } from '../../../hooks/useInventoryEnabled'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { formatMoney } from '../../../lib/recipeCost'

const formatWhen = (iso: string) => formatColombiaDateTime(iso)

export function PurchasesPage() {
  const navigate = useNavigate()
  const { inventoryEnabled } = useInventoryEnabled()
  const list = usePagedListState('purchasedAtUtc', { sortBy: 'purchasedAtUtc', sortDir: 'desc' })
  const listQuery = usePagedListQuery<PurchaseListItem>('purchases', '/api/Purchases', list)

  const columns = useMemo((): ColumnDef<PurchaseListItem>[] => {
    return [
      {
        key: 'billNumber',
        header: 'Factura',
        sortKey: 'billnumber',
        filter: 'text',
        filterKey: 'billNumber',
        render: (row) => (
          <Text size="sm" fw={500}>
            {row.billNumber}
          </Text>
        ),
      },
      {
        key: 'providerName',
        header: 'Proveedor',
        sortKey: 'providername',
        filter: 'text',
        filterKey: 'providerName',
        render: (row) => row.providerName,
      },
      {
        key: 'purchasedAtUtc',
        header: 'Fecha compra',
        sortKey: 'purchasedatutc',
        filter: 'none',
        render: (row) => formatWhen(row.purchasedAtUtc),
      },
      {
        key: 'paymentDateUtc',
        header: 'Fecha pago',
        sortKey: 'paymentdateutc',
        filter: 'none',
        render: (row) => formatWhen(row.paymentDateUtc),
      },
      {
        key: 'lineCount',
        header: 'Ítems',
        filter: 'none',
        align: 'right',
        render: (row) => row.lineCount,
      },
      {
        key: 'subtotal',
        header: 'Subtotal',
        sortKey: 'subtotal',
        filter: 'none',
        align: 'right',
        render: (row) => formatMoney(row.subtotal),
      },
      {
        key: 'taxAmount',
        header: 'Impuesto',
        sortKey: 'taxamount',
        filter: 'none',
        align: 'right',
        render: (row) => formatMoney(row.taxAmount),
      },
      {
        key: 'total',
        header: 'Total',
        sortKey: 'total',
        filter: 'none',
        align: 'right',
        render: (row) => formatMoney(row.total),
      },
      {
        key: 'actions',
        header: '',
        filter: 'none',
        width: 88,
        render: (row) => (
          <Button variant="light" size="xs" onClick={() => navigate(`/purchases/${row.id}`)}>
            Ver
          </Button>
        ),
      },
    ]
  }, [navigate])

  return (
    <Stack gap="md">
      <PageHeader
        title="Compras"
        description={
          inventoryEnabled === true
            ? 'Facturas de proveedores que actualizan stock y costo unitario'
            : 'Facturas de proveedores (sin actualizar stock mientras el inventario esté desactivado)'
        }
      />
      <ListToolbar onAdd={() => navigate('/purchases/new')} addLabel="+ Nueva compra" />
      <PagedEntityView
        loading={listQuery.isLoading}
        error={listQuery.isError}
        onRetry={() => void listQuery.refetch()}
        data={listQuery.data}
        columns={columns}
        listState={list.state}
        onToggleSort={list.toggleSort}
        onColumnFilter={list.setColumnFilter}
        onClearColumnFilters={list.clearColumnFilters}
        onSearchChange={list.setSearch}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
        searchPlaceholder="Buscar factura o proveedor…"
        renderCard={(item) => (
          <Stack key={item.id} gap={4} p="sm" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}>
            <Group justify="space-between">
              <Text fw={600}>{item.billNumber}</Text>
              <Text size="sm" fw={500}>
                {formatMoney(item.total)}
              </Text>
            </Group>
            <Text size="sm" c="dimmed">
              {item.providerName} · Compra {formatWhen(item.purchasedAtUtc)} · Pago{' '}
              {formatWhen(item.paymentDateUtc)} · {item.lineCount} ítems
            </Text>
            <Button variant="light" size="xs" component={Link} to={`/purchases/${item.id}`} w="fit-content">
              Ver
            </Button>
          </Stack>
        )}
      />
    </Stack>
  )
}
