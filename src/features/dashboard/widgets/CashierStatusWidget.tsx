import { Badge, Group, Loader, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import type { BusinessDayContext } from '../../../api/types'
import { DAILY_CLOSURE_STATUS_LABEL } from '../../../lib/enums'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

export function CashierStatusWidget() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.cashierShifts))

  const contextQuery = useQuery({
    queryKey: ['dashboard', 'cashier-context'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
    enabled: canView,
  })

  if (!canView) {
    return <Text size="sm" c="dimmed">Sin permiso para ver caja.</Text>
  }

  if (contextQuery.isLoading) {
    return (
      <Group justify="center" py="md">
        <Loader size="sm" />
      </Group>
    )
  }

  if (contextQuery.isError || !contextQuery.data) {
    return <Text size="sm" c="red">No se pudo cargar el contexto de caja.</Text>
  }

  const ctx = contextQuery.data
  const closureLabel =
    DAILY_CLOSURE_STATUS_LABEL[ctx.dailyClosureStatus] ?? `Estado ${ctx.dailyClosureStatus}`

  return (
    <Stack gap="sm" justify="center" h="100%">
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Text size="sm" c="dimmed">Día operativo</Text>
        <Text fw={600}>{ctx.businessDate}</Text>
      </Group>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Text size="sm" c="dimmed">Cierre diario</Text>
        <Badge variant="light">{closureLabel}</Badge>
      </Group>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Text size="sm" c="dimmed">Turnos abiertos</Text>
        <Text fw={600}>{ctx.openShiftsCount}</Text>
      </Group>
      {ctx.pendingPriorBusinessDate ? (
        <Text size="sm" component={Link} to="/cashier-shift" c="orange">
          Debe cerrar el día {ctx.pendingPriorBusinessDate} antes de abrir un turno nuevo
        </Text>
      ) : ctx.myOpenShift ? (
        <Text size="sm" component={Link} to="/cashier-shift" c="blue">
          Tienes un turno abierto
        </Text>
      ) : null}
    </Stack>
  )
}
