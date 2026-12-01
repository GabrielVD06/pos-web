import { Button, Group, Stack, Table, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../../api/client'
import type { Purchase } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { INGREDIENT_UNIT_LABEL } from '../../../lib/enums'
import { formatQuantity } from '../../../lib/quantity'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { formatMoney } from '../../../lib/recipeCost'

const formatWhen = (iso: string) => formatColombiaDateTime(iso, 'medium')

export function PurchaseDetailPage() {
  const { purchaseId } = useParams<{ purchaseId: string }>()

  const query = useQuery({
    queryKey: ['purchases', purchaseId],
    enabled: Boolean(purchaseId),
    queryFn: async () => {
      const { data } = await api.get<Purchase>(`/api/Purchases/${purchaseId}`)
      return data
    },
  })

  const purchase = query.data

  return (
    <Stack gap="md">
      <PageHeader
        title={purchase?.billNumber ?? 'Compra'}
        description={
          <Text component={Link} to="/purchases" size="sm" c="teal">
            ← Volver a compras
          </Text>
        }
      />

      {query.isLoading && <Text c="dimmed">Cargando…</Text>}
      {query.isError && <Text c="red">No se pudo cargar la compra.</Text>}

      {purchase && (
        <Stack gap="md" maw={800}>
          <Stack gap={4}>
            <Text size="sm">
              <Text span fw={600}>
                Proveedor:{' '}
              </Text>
              {purchase.providerName}
            </Text>
            <Text size="sm">
              <Text span fw={600}>
                Fecha de compra:{' '}
              </Text>
              {formatWhen(purchase.purchasedAtUtc)}
            </Text>
            <Text size="sm">
              <Text span fw={600}>
                Fecha de pago:{' '}
              </Text>
              {formatWhen(purchase.paymentDateUtc)}
            </Text>
            {purchase.notes && (
              <Text size="sm">
                <Text span fw={600}>
                  Notas:{' '}
                </Text>
                {purchase.notes}
              </Text>
            )}
          </Stack>

          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Producto</Table.Th>
                <Table.Th>Unidad</Table.Th>
                <Table.Th>Cant.</Table.Th>
                <Table.Th>Precio unit.</Table.Th>
                <Table.Th>Total línea</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {purchase.lines.map((line) => (
                <Table.Tr key={line.id}>
                  <Table.Td>{line.productName || line.ingredientName}</Table.Td>
                  <Table.Td>{INGREDIENT_UNIT_LABEL[line.ingredientUnit] ?? line.ingredientUnit}</Table.Td>
                  <Table.Td ta="right">{formatQuantity(line.quantity)}</Table.Td>
                  <Table.Td>{formatMoney(line.unitPrice)}</Table.Td>
                  <Table.Td>{formatMoney(line.lineTotal)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <Group justify="flex-end" gap="xl">
            <Stack gap={2} align="flex-end">
              <Text size="sm">Subtotal: {formatMoney(purchase.subtotal)}</Text>
              <Text size="sm">Impuesto: {formatMoney(purchase.taxAmount)}</Text>
              <Title order={4}>Total: {formatMoney(purchase.total)}</Title>
            </Stack>
          </Group>

          <Button component={Link} to="/purchases/new" variant="light" w="fit-content">
            Nueva compra
          </Button>
        </Stack>
      )}
    </Stack>
  )
}
