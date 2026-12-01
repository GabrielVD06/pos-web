import { Card, SimpleGrid, Text, Title } from '@mantine/core'
import { Link } from 'react-router-dom'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

const LINKS = [
  {
    to: '/sale',
    label: 'Venta',
    hint: 'Cobrar en el mostrador',
    permission: FeatureCodes.paymentsCheckout,
  },
  {
    to: '/products',
    label: 'Productos',
    hint: 'Precios y existencias',
    permission: FeatureCodes.catalogProducts,
  },
  {
    to: '/purchases',
    label: 'Compras',
    hint: 'Entrada de mercancía',
    permission: FeatureCodes.procurementPurchases,
  },
  {
    to: '/customers',
    label: 'Clientes',
    hint: 'Clientes del negocio',
    permission: FeatureCodes.customersManage,
  },
  {
    to: '/cashier-shift',
    label: 'Caja',
    hint: 'Turno y arqueo',
    permission: FeatureCodes.cashierShifts,
  },
]

export function QuickLinksWidget() {
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const visible = LINKS.filter((l) => hasPermission(l.permission))

  if (visible.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        No hay accesos disponibles para tu rol.
      </Text>
    )
  }

  return (
    <SimpleGrid cols={{ base: 1, xs: 2, sm: 3 }} spacing="sm">
      {visible.map((link) => (
        <Card
          key={link.to}
          component={Link}
          to={link.to}
          withBorder
          padding="md"
          radius="md"
          className="dash-card"
        >
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            {link.label}
          </Text>
          <Title order={5} mt={4}>
            Abrir
          </Title>
          <Text size="sm" c="dimmed" mt={4}>
            {link.hint}
          </Text>
        </Card>
      ))}
    </SimpleGrid>
  )
}
