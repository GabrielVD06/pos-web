import {
  Alert,
  Button,
  Card,
  Group,
  Modal,
  ScrollArea,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { BusinessDayContext, DailyClosureReport } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useAuthStore } from '../../../stores/authStore'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { FeatureCodes } from '../../../lib/permissions'
import {
  CASHIER_SHIFT_STATUS_LABEL,
  DAILY_CLOSURE_STATUS_LABEL,
  PAYMENT_METHODS,
} from '../../../lib/enums'
import { formatMoney } from '../../../lib/recipeCost'
import { PlanillaDownloadButton } from '../../reports/pages/PlanillasPage'

export function DailyClosurePage() {
  const queryClient = useQueryClient()
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const canClose = hasPermission(FeatureCodes.reportsDailyClosure)
  const [closeModal, setCloseModal] = useState(false)
  const [notes, setNotes] = useState('')

  const contextQuery = useQuery({
    queryKey: ['cashierContext'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
  })

  const businessDate = contextQuery.data?.businessDate

  const reportQuery = useQuery({
    queryKey: ['dailyClosureReport', businessDate],
    enabled: !!businessDate,
    queryFn: async () => {
      const { data } = await api.get<DailyClosureReport>(`/api/daily-closures/${businessDate}`)
      return data
    },
  })

  const closeMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<DailyClosureReport>(
        `/api/daily-closures/${businessDate}/close`,
        { notes: notes || null },
      )
      return data
    },
    onSuccess: (data) => {
      setCloseModal(false)
      queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      queryClient.invalidateQueries({ queryKey: ['dailyClosureReport'] })
      queryClient.invalidateQueries({ queryKey: ['cashierShifts'] })
      const nextDay = data.nextOperationalBusinessDate
      notifications.show({
        title: 'Día cerrado',
        message: nextDay
          ? `Cierre registrado. Ya puede abrir turno de caja para el día operativo ${nextDay} (ventas pendientes van en ese día).`
          : 'Cierre diario registrado',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const report = reportQuery.data

  return (
    <Stack gap="lg">
      <PageHeader
        title="Cierre diario"
        description="Resumen del día operativo: ventas, turnos de caja y egresos"
      />

      {businessDate && (
        <Alert>
          Día operativo: <strong>{businessDate}</strong> —{' '}
          {report?.closure.status != null
            ? DAILY_CLOSURE_STATUS_LABEL[report.closure.status]
            : '—'}
          {contextQuery.data && contextQuery.data.openShiftsCount > 0 && (
            <Text span c="orange" inherit>
              {' '}
              ({contextQuery.data.openShiftsCount} turno(s) aún abierto(s))
            </Text>
          )}
        </Alert>
      )}

      <Group>
        {canClose && report?.closure.status === 0 && (
          <Button
            color="orange"
            disabled={(contextQuery.data?.openShiftsCount ?? 0) > 0}
            onClick={() => setCloseModal(true)}
          >
            Cerrar día operativo
          </Button>
        )}
        {businessDate && (
          <PlanillaDownloadButton
            businessDate={businessDate}
            closed={report?.closure.status === 1}
          />
        )}
      </Group>

      {report && (
        <>
          <Card withBorder padding="lg">
            <Title order={5} mb="md">
              Resumen general
            </Title>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <Text size="sm">Ventas totales: {formatMoney(report.totalSales)}</Text>
              {report.separateVitrinaCafeSales && (
                <Text size="sm">Vitrina Café: {formatMoney(report.vitrinaCafeSales ?? 0)}</Text>
              )}
              <Text size="sm">Facturas: {report.billCount}</Text>
              <Text size="sm">Efectivo cobrado: {formatMoney(report.totalCashIn)}</Text>
              <Text size="sm">Tarjeta: {formatMoney(report.totalCard)}</Text>
              <Text size="sm">Transferencia: {formatMoney(report.totalTransfer)}</Text>
              <Text size="sm">Egresos de caja: {formatMoney(report.totalCashOutflows)}</Text>
              {(report.totalCashInflows ?? 0) > 0 && (
                <Text size="sm">
                  Ajustes de entrada: {formatMoney(report.totalCashInflows ?? 0)}
                </Text>
              )}
              <Text size="sm" fw={600}>
                Efectivo neto: {formatMoney(report.netCash)}
              </Text>
            </SimpleGrid>
          </Card>

          <Card withBorder padding="lg">
            <Title order={5} mb="xs">
              Turnos del día
            </Title>
            <Text size="xs" c="dimmed" mb="sm" hiddenFrom="sm">
              Desliza la tabla hacia la derecha para ver todas las columnas
            </Text>
            <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
              <Table striped miw={720}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th ta="center">Cajero</Table.Th>
                    <Table.Th ta="center">Estado</Table.Th>
                    <Table.Th ta="center">Ventas</Table.Th>
                    {report.separateVitrinaCafeSales && (
                      <Table.Th ta="center">Vitrina Café</Table.Th>
                    )}
                    <Table.Th ta="center">Efectivo</Table.Th>
                    <Table.Th ta="center">Tarjeta</Table.Th>
                    <Table.Th ta="center">Transferencia</Table.Th>
                    <Table.Th ta="center">Arqueo</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {report.shifts.map((s) => (
                    <Table.Tr key={s.shiftId}>
                      <Table.Td>{s.cashierEmail}</Table.Td>
                      <Table.Td>{CASHIER_SHIFT_STATUS_LABEL[s.status]}</Table.Td>
                      <Table.Td ta="right">{formatMoney(s.totalSales)}</Table.Td>
                      {report.separateVitrinaCafeSales && (
                        <Table.Td ta="right">{formatMoney(s.vitrinaCafeSales ?? 0)}</Table.Td>
                      )}
                      <Table.Td ta="right">{formatMoney(s.cashSales)}</Table.Td>
                      <Table.Td ta="right">{formatMoney(s.cardSales)}</Table.Td>
                      <Table.Td ta="right">{formatMoney(s.transferSales ?? 0)}</Table.Td>
                      <Table.Td ta="right">
                        {s.cashOverShort != null ? formatMoney(s.cashOverShort) : '—'}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          </Card>

          {(report.cashInflows?.length ?? 0) > 0 && (
            <Card withBorder padding="lg">
              <Title order={5} mb="xs">
                Ajustes de entrada
              </Title>
              <Text size="xs" c="dimmed" mb="sm">
                Correcciones del día abierto. No cambian un día ya cerrado.
              </Text>
              <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
                <Table striped miw={480}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th ta="center">Motivo</Table.Th>
                      <Table.Th ta="center">Monto</Table.Th>
                      <Table.Th ta="center">Hora</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {(report.cashInflows ?? []).map((m) => (
                      <Table.Tr key={m.id}>
                        <Table.Td>
                          {m.description}
                          {m.isVoided ? ' (anulado)' : ''}
                        </Table.Td>
                        <Table.Td ta="right">{formatMoney(m.amount)}</Table.Td>
                        <Table.Td>{formatColombiaDateTime(m.occurredAtUtc)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            </Card>
          )}

          {report.cashOutflows.length > 0 && (
            <Card withBorder padding="lg">
              <Title order={5} mb="xs">
                Egresos del día
              </Title>
              <Text size="xs" c="dimmed" mb="sm">
                Se listan todos. Solo Pago de caja = Sí entra al total de egresos y al efectivo neto.
              </Text>
              <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
                <Table striped miw={600}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th ta="center">Proveedor</Table.Th>
                      <Table.Th ta="center">Descripción</Table.Th>
                      <Table.Th ta="center">Monto</Table.Th>
                      <Table.Th ta="center">Pago de caja</Table.Th>
                      <Table.Th ta="center">Hora</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {report.cashOutflows.map((m) => (
                      <Table.Tr key={m.id}>
                        <Table.Td>{m.providerName ?? '—'}</Table.Td>
                        <Table.Td>
                          {m.description}
                          {m.isVoided ? ' (anulado)' : ''}
                        </Table.Td>
                        <Table.Td ta="right">{formatMoney(m.amount)}</Table.Td>
                        <Table.Td ta="center">{m.isCashDrawerPayment !== false ? 'Sí' : 'No'}</Table.Td>
                        <Table.Td>{formatColombiaDateTime(m.occurredAtUtc)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            </Card>
          )}

          {report.payments.length > 0 && (
            <Card withBorder padding="lg">
              <Title order={5} mb="xs">
                Detalle de pagos
              </Title>
              <Text size="xs" c="dimmed" mb="sm" hiddenFrom="sm">
                Desliza la tabla hacia la derecha para ver todas las columnas
              </Text>
              <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
                <Table striped highlightOnHover miw={480}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th ta="center">Factura</Table.Th>
                      <Table.Th ta="center">Método</Table.Th>
                      <Table.Th ta="center">Monto</Table.Th>
                      <Table.Th ta="center">Referencia tarjeta</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {report.payments.map((p) => (
                      <Table.Tr key={p.paymentId}>
                        <Table.Td>{p.billNumber}</Table.Td>
                        <Table.Td>
                          {PAYMENT_METHODS.find((m) => m.value === String(p.method))?.label}
                        </Table.Td>
                        <Table.Td ta="right">{formatMoney(p.amount)}</Table.Td>
                        <Table.Td>{p.externalReference ?? '—'}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            </Card>
          )}
        </>
      )}

      <Modal opened={closeModal} onClose={() => setCloseModal(false)} title="Cerrar día operativo">
        <Stack>
          <Text size="sm">
            Se cerrará el día <strong>{businessDate}</strong>. Todos los turnos de caja deben estar
            cerrados antes.
          </Text>
          <Textarea label="Notas" value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
          <Button loading={closeMutation.isPending} onClick={() => closeMutation.mutate()}>
            Confirmar cierre diario
          </Button>
        </Stack>
      </Modal>
    </Stack>
  )
}
