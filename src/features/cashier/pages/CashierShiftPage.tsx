import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  Radio,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type {
  BusinessDayContext,
  CashierShiftReport,
  CashierShiftSummary,
  DailyClosureReport,
  CashierProviderOption,
  CashMovement,
} from '../../../api/types'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { PageHeader } from '../../../components/shared/PageHeader'
import {
  CASHIER_SHIFT_STATUS_LABEL,
  CASH_MOVEMENT_TYPE_LABEL,
  CASH_MOVEMENT_TYPES,
  DAILY_CLOSURE_STATUS_LABEL,
  ECashMovementType,
  EPaymentMethod,
  PAYMENT_METHODS,
} from '../../../lib/enums'
import { formatColombiaDateTime, formatColombiaTime } from '../../../lib/colombiaTime'
import { FeatureCodes } from '../../../lib/permissions'
import { formatMoney } from '../../../lib/recipeCost'
import { downloadPdf } from '../../../lib/downloadPdf'
import { useAuthStore } from '../../../stores/authStore'

const LIVE_SALES_REFETCH_MS = 20_000

export function CashierShiftPage() {
  const queryClient = useQueryClient()
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const canClosePriorDay = hasPermission(FeatureCodes.reportsDailyClosure)
  const [openModal, setOpenModal] = useState(false)
  const [priorCloseModal, setPriorCloseModal] = useState(false)
  const [closeModal, setCloseModal] = useState(false)
  const [movementModal, setMovementModal] = useState(false)
  const [openingFloat, setOpeningFloat] = useState<number | ''>(0)
  const [countedCash, setCountedCash] = useState<number | ''>(0)
  const [closingNotes, setClosingNotes] = useState('')
  const [lastReport, setLastReport] = useState<CashierShiftReport | null>(null)
  const [movementType, setMovementType] = useState<string | null>('0')
  const [movementAmount, setMovementAmount] = useState<number | ''>('')
  const [movementDescription, setMovementDescription] = useState('')
  const [movementProviderId, setMovementProviderId] = useState<string | null>(null)
  const [movementIsCashDrawerPayment, setMovementIsCashDrawerPayment] = useState(true)
  const [adjustmentModal, setAdjustmentModal] = useState(false)
  const [adjustmentAmount, setAdjustmentAmount] = useState<number | ''>('')
  const [adjustmentReason, setAdjustmentReason] = useState('')

  const isProviderPayment = Number(movementType ?? 0) === ECashMovementType.ProviderPayment

  const contextQuery = useQuery({
    queryKey: ['cashierContext'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
  })

  const shiftsQuery = useQuery({
    queryKey: ['cashierShifts', contextQuery.data?.businessDate],
    enabled: !!contextQuery.data?.businessDate,
    queryFn: async () => {
      const date = contextQuery.data!.businessDate
      const { data } = await api.get<CashierShiftSummary[]>(
        `/api/cashier-shifts?businessDate=${date}`,
      )
      return data
    },
  })

  const businessDate = contextQuery.data?.businessDate
  const myOpenShiftId = contextQuery.data?.myOpenShift?.id

  const liveShiftReportQuery = useQuery({
    queryKey: ['cashierShiftLive', myOpenShiftId],
    enabled: !!myOpenShiftId,
    refetchInterval: LIVE_SALES_REFETCH_MS,
    queryFn: async () => {
      const { data } = await api.get<CashierShiftReport>(`/api/cashier-shifts/${myOpenShiftId}`)
      return data
    },
  })

  const providersQuery = useQuery({
    queryKey: ['cashierProviders'],
    enabled: movementModal && isProviderPayment,
    queryFn: async () => {
      const { data } = await api.get<CashierProviderOption[]>('/api/cashier-shifts/providers')
      return data
    },
  })

  const daySummaryQuery = useQuery({
    queryKey: ['cashierDaySummary', businessDate],
    enabled: !!businessDate,
    refetchInterval: LIVE_SALES_REFETCH_MS,
    queryFn: async () => {
      const { data } = await api.get<DailyClosureReport>(
        `/api/cashier-shifts/day-summary?businessDate=${businessDate}`,
      )
      return data
    },
  })

  const downloadShiftPdf = async (shiftId: string, businessDate: string) => {
    try {
      const { data } = await api.get<Blob>(`/api/cashier-shifts/${shiftId}/pdf`, {
        responseType: 'blob',
      })
      downloadPdf(data, `cierre-turno-${businessDate}.pdf`)
    } catch (err) {
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
    }
  }

  const invalidateSalesQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['cashierShiftLive'] })
    void queryClient.invalidateQueries({ queryKey: ['cashierDaySummary'] })
    void queryClient.invalidateQueries({ queryKey: ['cashierShifts'] })
  }

  const openMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<CashierShiftSummary>('/api/cashier-shifts/open', {
        openingFloat: Number(openingFloat) || 0,
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      invalidateSalesQueries()
      setOpenModal(false)
      notifications.show({ title: 'Turno abierto', message: 'Ya puede cobrar en Pagos', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const closeMutation = useMutation({
    mutationFn: async (shiftId: string) => {
      const { data } = await api.post<CashierShiftReport>(`/api/cashier-shifts/${shiftId}/close`, {
        countedCash: Number(countedCash) || 0,
        closingNotes: closingNotes || null,
      })
      return data
    },
    onSuccess: (report) => {
      setLastReport(report)
      setCloseModal(false)
      queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      invalidateSalesQueries()
      notifications.show({ title: 'Turno cerrado', message: 'Reporte generado', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const movementMutation = useMutation({
    mutationFn: async () => {
      const shiftId = contextQuery.data?.myOpenShift?.id
      const { data } = await api.post<CashMovement>('/api/cashier-shifts/cash-movements', {
        movementType: Number(movementType ?? 0),
        amount: Number(movementAmount),
        method: 0,
        description: movementDescription,
        providerId: isProviderPayment ? movementProviderId : null,
        cashierShiftId: shiftId ?? null,
        isCashDrawerPayment: movementIsCashDrawerPayment,
      })
      return data
    },
    onSuccess: () => {
      setMovementModal(false)
      setMovementAmount('')
      setMovementDescription('')
      setMovementProviderId(null)
      setMovementIsCashDrawerPayment(true)
      invalidateSalesQueries()
      notifications.show({ title: 'Registrado', message: 'Egreso de caja registrado', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const adjustmentMutation = useMutation({
    mutationFn: async () => {
      const reason = adjustmentReason.trim()
      if (!reason) throw new Error('Indique el motivo del ajuste.')
      const shiftId = contextQuery.data?.myOpenShift?.id
      const { data } = await api.post<CashMovement>('/api/cashier-shifts/cash-movements', {
        movementType: ECashMovementType.AdjustmentIn,
        amount: Number(adjustmentAmount),
        method: 0,
        description: reason,
        cashierShiftId: shiftId ?? null,
        isCashDrawerPayment: true,
      })
      return data
    },
    onSuccess: () => {
      setAdjustmentModal(false)
      setAdjustmentAmount('')
      setAdjustmentReason('')
      invalidateSalesQueries()
      notifications.show({
        title: 'Ajuste registrado',
        message: 'El efectivo esperado de hoy sube. El día cerrado no cambia.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const ctx = contextQuery.data
  const myShift = ctx?.myOpenShift
  const pendingPriorDate = ctx?.pendingPriorBusinessDate ?? null
  const pendingPriorOpenShifts = ctx?.pendingPriorOpenShifts ?? []

  const priorReportQuery = useQuery({
    queryKey: ['dailyClosureReport', pendingPriorDate],
    enabled: priorCloseModal && canClosePriorDay && Boolean(pendingPriorDate),
    queryFn: async () => {
      const { data } = await api.get<DailyClosureReport>(`/api/daily-closures/${pendingPriorDate}`)
      return data
    },
  })

  const closePriorDayMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<DailyClosureReport>(
        `/api/daily-closures/${pendingPriorDate}/close`,
        { notes: 'Cierre al abrir un turno del día siguiente.' },
      )
      return data
    },
    onSuccess: () => {
      setPriorCloseModal(false)
      queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      queryClient.invalidateQueries({ queryKey: ['dailyClosureReport'] })
      queryClient.invalidateQueries({ queryKey: ['cashierShifts'] })
      notifications.show({
        title: 'Día cerrado',
        message: 'Ya puede abrir el turno del día operativo actual.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const forceClosePriorShiftMutation = useMutation({
    mutationFn: async (shiftId: string) => {
      const { data } = await api.post<CashierShiftReport>(
        `/api/cashier-shifts/${shiftId}/force-close`,
        { notes: 'Cierre forzado para permitir el cierre del día operativo.' },
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      queryClient.invalidateQueries({ queryKey: ['dailyClosureReport'] })
      queryClient.invalidateQueries({ queryKey: ['cashierShifts'] })
      notifications.show({
        title: 'Turno cerrado',
        message: 'El turno anterior se cerró con efectivo contado igual al esperado.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const requestOpenShift = () => {
    if (pendingPriorDate) {
      setPriorCloseModal(true)
      return
    }
    setOpenModal(true)
  }

  return (
    <Stack gap="lg">
      <PageHeader
        title="Turno de caja"
        description="Apertura, cierre y arqueo del turno del cajero"
      />

      {ctx && (
        <Alert color={ctx.dailyClosureStatus === 1 ? 'gray' : 'blue'}>
          Día operativo: <strong>{ctx.businessDate}</strong> (corte a las {ctx.operationalDayCutoffHour}
          :00). Cierre diario:{' '}
          <strong>{DAILY_CLOSURE_STATUS_LABEL[ctx.dailyClosureStatus] ?? '—'}</strong>
          {ctx.isAdvancedBeyondClock && (
            <>
              {' '}
              — siguiente día operativo activo (reloj: {ctx.clockBusinessDate}). Puede{' '}
              <strong>abrir turno</strong> y cobrar en <strong>{ctx.businessDate}</strong>; los pedidos
              y pagos de ahora cuentan para ese día.
            </>
          )}
          {ctx.dailyClosureStatus === 1 && !ctx.isAdvancedBeyondClock && (
            <>
              {' '}
              — día cerrado. Actualice la página; si acaba de hacer el cierre diario, debería avanzar al
              día siguiente automáticamente.
            </>
          )}
        </Alert>
      )}

      {pendingPriorDate && !myShift && (
        <Alert color="orange">
          No cerró el día operativo <strong>{pendingPriorDate}</strong>. Debe cerrarlo antes de abrir
          un turno en un día nuevo.
        </Alert>
      )}

      {myShift ? (
        <Card withBorder padding="lg">
          <Group justify="space-between" mb="md">
            <div>
              <Title order={4}>Turno activo</Title>
              <Text size="sm" c="dimmed">
                Abierto {formatColombiaDateTime(myShift.openedAtUtc)}
              </Text>
            </div>
            <Badge color="green">{CASHIER_SHIFT_STATUS_LABEL[myShift.status]}</Badge>
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <Text size="sm">Fondo inicial: {formatMoney(myShift.openingFloat)}</Text>
            <Text size="sm">Fecha operativa: {myShift.businessDate}</Text>
          </SimpleGrid>
          <Group mt="lg">
            <Button component={Link} to="/payments" variant="light">
              Ir a Pagos
            </Button>
            <Button variant="default" onClick={() => setMovementModal(true)}>
              Registrar egreso
            </Button>
            {canClosePriorDay && (
              <Button variant="light" onClick={() => setAdjustmentModal(true)}>
                Ajuste entrada
              </Button>
            )}
            <Button color="orange" onClick={() => setCloseModal(true)}>
              Cerrar turno
            </Button>
          </Group>
        </Card>
      ) : (
        ctx?.dailyClosureStatus !== 1 && (
          <Card withBorder padding="lg">
            <Text mb="md">No tiene un turno abierto. Debe abrir turno antes de cobrar.</Text>
            <Button onClick={requestOpenShift}>Abrir turno</Button>
          </Card>
        )
      )}

      {myShift && (
        <LiveShiftSalesCard
          report={liveShiftReportQuery.data}
          isLoading={liveShiftReportQuery.isLoading}
          isError={liveShiftReportQuery.isError}
        />
      )}

      {myShift && (
        <LiveShiftOutflowsCard
          report={liveShiftReportQuery.data}
          isLoading={liveShiftReportQuery.isLoading}
          isError={liveShiftReportQuery.isError}
          onRegister={() => setMovementModal(true)}
          onRegisterAdjustment={canClosePriorDay ? () => setAdjustmentModal(true) : undefined}
          onVoid={invalidateSalesQueries}
        />
      )}

      {businessDate && (
        <DaySalesSummaryCard
          businessDate={businessDate}
          report={daySummaryQuery.data}
          isLoading={daySummaryQuery.isLoading}
          isError={daySummaryQuery.isError}
        />
      )}

      {lastReport && (
        <ShiftReportCard report={lastReport} title="Último cierre de turno" />
      )}

      <Card withBorder padding="lg">
        <Title order={5} mb="xs">
          Turnos del día
        </Title>
        <Text size="xs" c="dimmed" mb="sm" hiddenFrom="sm">
          Desliza la tabla hacia la derecha para ver todas las columnas
        </Text>
        <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
          <Table striped highlightOnHover miw={640}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th ta="center">Cajero</Table.Th>
                <Table.Th ta="center">Estado</Table.Th>
                <Table.Th ta="center">Apertura</Table.Th>
                <Table.Th ta="center">Cierre</Table.Th>
                <Table.Th ta="center">Fondo</Table.Th>
                <Table.Th ta="center">Arqueo</Table.Th>
                <Table.Th ta="center">PDF</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {(shiftsQuery.data ?? []).map((s) => (
                <Table.Tr key={s.id}>
                  <Table.Td>{s.cashierEmail}</Table.Td>
                  <Table.Td>{CASHIER_SHIFT_STATUS_LABEL[s.status]}</Table.Td>
                  <Table.Td>{formatColombiaTime(s.openedAtUtc)}</Table.Td>
                  <Table.Td>
                    {s.closedAtUtc ? formatColombiaTime(s.closedAtUtc) : '—'}
                  </Table.Td>
                  <Table.Td ta="right">{formatMoney(s.openingFloat)}</Table.Td>
                  <Table.Td ta="right">
                    {s.cashOverShort != null ? (
                      <Text c={s.cashOverShort === 0 ? 'teal' : 'orange'} size="sm">
                        {formatMoney(s.cashOverShort)}
                      </Text>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td>
                    {s.status === 1 ? (
                      <Button
                        variant="subtle"
                        size="compact-sm"
                        onClick={() => void downloadShiftPdf(s.id, s.businessDate)}
                      >
                        Descargar
                      </Button>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Card>

      <Modal
        opened={priorCloseModal}
        onClose={() => setPriorCloseModal(false)}
        title="Debe cerrar el día operativo anterior"
        size="lg"
      >
        <Stack gap="md">
          <Text size="sm">
            No cerró el día operativo <strong>{pendingPriorDate}</strong>. Debe cerrarlo antes de
            abrir un turno en el día <strong>{ctx?.businessDate}</strong>.
          </Text>
          {!canClosePriorDay ? (
            <Alert color="orange">
              No tiene permiso de cierre diario. Avise a un encargado para cerrar el día anterior.
            </Alert>
          ) : (
            <>
              {priorReportQuery.data && (
                <SimpleGrid cols={{ base: 1, sm: 3 }}>
                  <Text size="sm">
                    Ventas: {formatMoney(priorReportQuery.data.totalSales)}
                  </Text>
                  <Text size="sm">
                    Facturas: {priorReportQuery.data.billCount}
                  </Text>
                  <Text size="sm">
                    Efectivo neto: {formatMoney(priorReportQuery.data.netCash)}
                  </Text>
                </SimpleGrid>
              )}
              {pendingPriorOpenShifts.length > 0 ? (
                <Stack gap="xs">
                  <Alert color="orange">
                    Hay turnos abiertos de ese día. Ciérrelos (arqueo forzado = efectivo esperado)
                    y luego cierre el día.
                  </Alert>
                  {pendingPriorOpenShifts.map((shift) => (
                    <Group key={shift.id} justify="space-between" wrap="wrap">
                      <Text size="sm">
                        {shift.cashierEmail} · fondo {formatMoney(shift.openingFloat)}
                      </Text>
                      <Button
                        size="xs"
                        color="orange"
                        loading={forceClosePriorShiftMutation.isPending}
                        onClick={() => forceClosePriorShiftMutation.mutate(shift.id)}
                      >
                        Cerrar turno
                      </Button>
                    </Group>
                  ))}
                </Stack>
              ) : (
                <Button
                  color="orange"
                  loading={closePriorDayMutation.isPending}
                  onClick={() => closePriorDayMutation.mutate()}
                >
                  Cerrar día {pendingPriorDate}
                </Button>
              )}
              <Button variant="light" component={Link} to="/daily-closure">
                Ir a Cierre diario
              </Button>
            </>
          )}
        </Stack>
      </Modal>

      <Modal opened={openModal} onClose={() => setOpenModal(false)} title="Abrir turno">
        <Stack>
          <MoneyInput
            label="Fondo de caja inicial"
            value={openingFloat}
            onChange={(v) => setOpeningFloat(v === '' || v === undefined ? '' : Number(v))}
          />
          <Button loading={openMutation.isPending} onClick={() => openMutation.mutate()}>
            Confirmar apertura
          </Button>
        </Stack>
      </Modal>

      <Modal opened={closeModal} onClose={() => setCloseModal(false)} title="Cerrar turno" size="lg">
        <Stack>
          <Text size="sm" c="dimmed">
            Cuente el efectivo en caja e ingrese el total. El sistema comparará con lo esperado según
            ventas en efectivo y egresos del turno.
          </Text>
          <MoneyInput
            label="Efectivo contado"
            value={countedCash}
            onChange={(v) => setCountedCash(v === '' || v === undefined ? '' : Number(v))}
          />
          <Textarea
            label="Notas"
            value={closingNotes}
            onChange={(e) => setClosingNotes(e.currentTarget.value)}
          />
          <Button
            loading={closeMutation.isPending}
            onClick={() => myShift && closeMutation.mutate(myShift.id)}
          >
            Cerrar y generar reporte
          </Button>
        </Stack>
      </Modal>

      <Modal opened={movementModal} onClose={() => setMovementModal(false)} title="Egreso de caja">
        <Stack>
          <Select
            label="Tipo"
            data={CASH_MOVEMENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            value={movementType}
            onChange={(value) => {
              setMovementType(value)
              if (Number(value ?? 0) !== ECashMovementType.ProviderPayment) {
                setMovementProviderId(null)
              }
            }}
          />
          {isProviderPayment && (
            <Select
              label="Proveedor"
              placeholder={providersQuery.isLoading ? 'Cargando…' : 'Seleccione un proveedor'}
              data={(providersQuery.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              value={movementProviderId}
              onChange={(value) => {
                setMovementProviderId(value)
                const name = providersQuery.data?.find((p) => p.id === value)?.name
                if (name && !movementDescription.trim()) {
                  setMovementDescription(name)
                }
              }}
              searchable
              required
              nothingFoundMessage={
                providersQuery.isError
                  ? 'No se pudo cargar la lista'
                  : 'No hay proveedores activos. Créelos en Proveedores.'
              }
            />
          )}
          <MoneyInput
            label="Monto"
            value={movementAmount}
            onChange={(v) => setMovementAmount(v === '' || v === undefined ? '' : Number(v))}
          />
          <TextInput
            label="Descripción"
            value={movementDescription}
            onChange={(e) => setMovementDescription(e.currentTarget.value)}
            required
          />
          <Radio.Group
            label="Pago de caja"
            description="Sí resta el efectivo de la caja. No: se lista en el reporte y no entra al total."
            value={movementIsCashDrawerPayment ? 'yes' : 'no'}
            onChange={(value) => setMovementIsCashDrawerPayment(value === 'yes')}
          >
            <Group mt="xs">
              <Radio value="yes" label="Sí" />
              <Radio value="no" label="No" />
            </Group>
          </Radio.Group>
          <Button
            loading={movementMutation.isPending}
            disabled={isProviderPayment && !movementProviderId}
            onClick={() => movementMutation.mutate()}
          >
            Registrar
          </Button>
        </Stack>
      </Modal>

      <Modal
        opened={adjustmentModal}
        onClose={() => setAdjustmentModal(false)}
        title="Ajuste de entrada"
      >
        <Stack>
          <Text size="sm">
            Corrige un egreso duplicado de un día ya cerrado. Se registra en el turno de hoy y sube
            el efectivo esperado. No modifica la planilla del día cerrado ni una compra.
          </Text>
          <MoneyInput
            label="Monto"
            value={adjustmentAmount}
            onChange={(v) => setAdjustmentAmount(v === '' || v === undefined ? '' : Number(v))}
          />
          <Textarea
            label="Motivo"
            description="Ej. Corrección egreso duplicado 11-nov"
            value={adjustmentReason}
            onChange={(e) => setAdjustmentReason(e.currentTarget.value)}
            required
          />
          <Button
            loading={adjustmentMutation.isPending}
            disabled={!adjustmentAmount || !adjustmentReason.trim()}
            onClick={() => adjustmentMutation.mutate()}
          >
            Registrar ajuste
          </Button>
        </Stack>
      </Modal>
    </Stack>
  )
}

function expectedCashInDrawer(report: CashierShiftReport) {
  const cashTotal =
    report.totalsByMethod.find((t) => t.method === EPaymentMethod.Cash)?.total ?? 0
  return report.shift.openingFloat + cashTotal - report.cashOutflowTotal + (report.cashInflowTotal ?? 0)
}

function LiveShiftSalesCard({
  report,
  isLoading,
  isError,
}: {
  report: CashierShiftReport | undefined
  isLoading: boolean
  isError: boolean
}) {
  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="md" align="flex-start">
        <div>
          <Title order={5}>Ventas en vivo — mi turno</Title>
          <Text size="xs" c="dimmed">
            Se actualiza automáticamente al cobrar
          </Text>
        </div>
        {isLoading && <Loader size="sm" />}
      </Group>
      {isError && (
        <Text size="sm" c="red">
          No se pudieron cargar las ventas del turno.
        </Text>
      )}
      {report && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }} mb="md">
            <Text size="sm">
              Ventas: <strong>{formatMoney(report.totalSales)}</strong>
            </Text>
            {report.separateVitrinaCafeSales && (
              <Text size="sm">
                Vitrina Café: <strong>{formatMoney(report.vitrinaCafeSales ?? 0)}</strong>
              </Text>
            )}
            <Text size="sm">
              Facturas: <strong>{report.billCount}</strong>
            </Text>
            <Text size="sm">
              Egresos: <strong>{formatMoney(report.cashOutflowTotal)}</strong>
            </Text>
            {(report.cashInflowTotal ?? 0) > 0 && (
              <Text size="sm">
                Ajustes de entrada: <strong>{formatMoney(report.cashInflowTotal ?? 0)}</strong>
              </Text>
            )}
            <Text size="sm">
              Efectivo esperado en caja:{' '}
              <strong>{formatMoney(expectedCashInDrawer(report))}</strong>
            </Text>
          </SimpleGrid>
          {report.totalsByMethod.length > 0 && (
            <Group>
              {report.totalsByMethod.map((t) => (
                <Badge key={t.method} variant="light">
                  {PAYMENT_METHODS.find((m) => m.value === String(t.method))?.label ?? t.method}:{' '}
                  {formatMoney(t.total)} ({t.count})
                </Badge>
              ))}
            </Group>
          )}
          {report.billCount === 0 && (
            <Text size="sm" c="dimmed" mt="sm">
              Aún no hay pagos registrados en este turno.
            </Text>
          )}
        </>
      )}
    </Card>
  )
}

function LiveShiftOutflowsCard({
  report,
  isLoading,
  isError,
  onRegister,
  onRegisterAdjustment,
  onVoid,
}: {
  report: CashierShiftReport | undefined
  isLoading: boolean
  isError: boolean
  onRegister: () => void
  onRegisterAdjustment?: () => void
  onVoid: () => void
}) {
  const hasEgresosReport = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsEgresos))
  const hasPurchasesReport = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsPurchases))
  const [voidTarget, setVoidTarget] = useState<CashMovement | null>(null)
  const [voidReason, setVoidReason] = useState('')
  const outflows = report?.cashOutflows ?? []
  const inflows = report?.cashInflows ?? []
  const listedTotal = outflows
    .filter((row) => !row.isVoided)
    .reduce((sum, row) => sum + row.amount, 0)
  const purchasesPaid = outflows
    .filter((row) => row.purchaseId && row.isCashDrawerPayment !== false && !row.isVoided)
    .reduce((sum, row) => sum + row.amount, 0)

  const voidMutation = useMutation({
    mutationFn: async () => {
      if (!voidTarget) throw new Error('Seleccione un egreso.')
      const { data } = await api.post<CashMovement>(
        `/api/cashier-shifts/cash-movements/${voidTarget.id}/void`,
        { reason: voidReason.trim() || null },
      )
      return data
    },
    onSuccess: () => {
      setVoidTarget(null)
      setVoidReason('')
      onVoid()
      notifications.show({
        title: 'Egreso anulado',
        message: 'El movimiento queda registrado como anulado y ya no sale de caja.',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="md" align="flex-start">
        <div>
          <Title order={5}>Salidas de caja — mi turno</Title>
          <Text size="xs" c="dimmed">
            Egresos de este turno. Pago de caja = No se lista y no sale del efectivo esperado.
            Anular un duplicado no borra el registro ni la compra.
          </Text>
        </div>
        <Group gap="xs">
          {isLoading && <Loader size="sm" />}
          <Button variant="default" size="xs" onClick={onRegister}>
            Registrar egreso
          </Button>
          {onRegisterAdjustment && (
            <Button variant="light" size="xs" onClick={onRegisterAdjustment}>
              Ajuste entrada
            </Button>
          )}
        </Group>
      </Group>
      {isError && (
        <Text size="sm" c="red">
          No se pudieron cargar los egresos del turno.
        </Text>
      )}
      {report && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }} mb="md">
            <Text size="sm">
              Total listado: <strong>{formatMoney(listedTotal)}</strong>
            </Text>
            <Text size="sm">
              Salió de caja: <strong>{formatMoney(report.cashOutflowTotal)}</strong>
            </Text>
            <Text size="sm">
              Compras pagadas en caja: <strong>{formatMoney(purchasesPaid)}</strong>
            </Text>
            {(report.cashInflowTotal ?? 0) > 0 && (
              <Text size="sm">
                Ajustes de entrada: <strong>{formatMoney(report.cashInflowTotal ?? 0)}</strong>
              </Text>
            )}
          </SimpleGrid>
          {outflows.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aún no hay egresos en este turno.
            </Text>
          ) : (
            <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
              <Table striped highlightOnHover miw={640}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Tipo</Table.Th>
                    <Table.Th>Descripción</Table.Th>
                    <Table.Th>Proveedor</Table.Th>
                    <Table.Th ta="right">Monto</Table.Th>
                    <Table.Th ta="center">Pago de caja</Table.Th>
                    <Table.Th>Hora</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {outflows.map((m) => (
                    <Table.Tr key={m.id}>
                      <Table.Td>
                        {CASH_MOVEMENT_TYPE_LABEL[m.movementType] ?? m.movementType}
                      </Table.Td>
                      <Table.Td>
                        {m.description}
                        {m.isVoided ? (
                          <Text size="xs" c="dimmed">
                            Anulado{m.voidReason ? ` · ${m.voidReason}` : ''}
                          </Text>
                        ) : null}
                      </Table.Td>
                      <Table.Td>{m.providerName ?? '—'}</Table.Td>
                      <Table.Td ta="right">
                        <Text td={m.isVoided ? 'line-through' : undefined} span>
                          {formatMoney(m.amount)}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="center">
                        {m.isCashDrawerPayment !== false ? 'Sí' : 'No'}
                      </Table.Td>
                      <Table.Td>{formatColombiaTime(m.occurredAtUtc)}</Table.Td>
                      <Table.Td>
                        {m.isVoided ? (
                          <Badge variant="light" color="gray">
                            Anulado
                          </Badge>
                        ) : (
                          <Button
                            variant="subtle"
                            color="red"
                            size="compact-sm"
                            onClick={() => {
                              setVoidReason('')
                              setVoidTarget(m)
                            }}
                          >
                            Anular
                          </Button>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          )}
          {inflows.length > 0 && (
            <>
              <Text fw={600} size="sm" mt="md" mb="xs">
                Ajustes de entrada
              </Text>
              <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
                <Table striped highlightOnHover miw={520}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Motivo</Table.Th>
                      <Table.Th ta="right">Monto</Table.Th>
                      <Table.Th>Hora</Table.Th>
                      <Table.Th />
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {inflows.map((m) => (
                      <Table.Tr key={m.id}>
                        <Table.Td>
                          {m.description}
                          {m.isVoided ? (
                            <Text size="xs" c="dimmed">
                              Anulado{m.voidReason ? ` · ${m.voidReason}` : ''}
                            </Text>
                          ) : null}
                        </Table.Td>
                        <Table.Td ta="right">
                          <Text td={m.isVoided ? 'line-through' : undefined} span>
                            {formatMoney(m.amount)}
                          </Text>
                        </Table.Td>
                        <Table.Td>{formatColombiaTime(m.occurredAtUtc)}</Table.Td>
                        <Table.Td>
                          {m.isVoided ? (
                            <Badge variant="light" color="gray">
                              Anulado
                            </Badge>
                          ) : (
                            <Button
                              variant="subtle"
                              color="red"
                              size="compact-sm"
                              onClick={() => {
                                setVoidReason('')
                                setVoidTarget(m)
                              }}
                            >
                              Anular
                            </Button>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            </>
          )}
          {(hasEgresosReport || hasPurchasesReport) && (
            <Group mt="md" gap="sm">
              {hasEgresosReport && (
                <Button component={Link} to="/reports/egresos" variant="subtle" size="xs">
                  Ver reporte de egresos
                </Button>
              )}
              {hasPurchasesReport && (
                <Button component={Link} to="/reports/purchases" variant="subtle" size="xs">
                  Ver reporte de compras
                </Button>
              )}
            </Group>
          )}
        </>
      )}
      <Modal
        opened={voidTarget !== null}
        onClose={() => setVoidTarget(null)}
        title={
          voidTarget?.movementType === ECashMovementType.AdjustmentIn
            ? 'Anular ajuste'
            : 'Anular egreso'
        }
      >
        <Stack>
          <Text size="sm">
            {voidTarget?.movementType === ECashMovementType.AdjustmentIn
              ? '¿Anular este ajuste de entrada? Queda en el historial y ya no suma a caja.'
              : '¿Anular este egreso duplicado o registrado por error? Queda en el historial y ya no sale de caja. No anula una compra de inventario.'}
          </Text>
          {voidTarget && (
            <Text size="sm" fw={500}>
              {formatMoney(voidTarget.amount)} · {voidTarget.description}
            </Text>
          )}
          <Textarea
            label="Motivo (opcional)"
            value={voidReason}
            onChange={(e) => setVoidReason(e.currentTarget.value)}
          />
          <Button color="red" loading={voidMutation.isPending} onClick={() => voidMutation.mutate()}>
            Confirmar anulación
          </Button>
        </Stack>
      </Modal>
    </Card>
  )
}

function DaySalesSummaryCard({
  businessDate,
  report,
  isLoading,
  isError,
}: {
  businessDate: string
  report: DailyClosureReport | undefined
  isLoading: boolean
  isError: boolean
}) {
  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="md" align="flex-start">
        <div>
          <Title order={5}>Ventas del día operativo</Title>
          <Text size="xs" c="dimmed">
            {businessDate} · todos los turnos del local
          </Text>
        </div>
        {isLoading && <Loader size="sm" />}
      </Group>
      {isError && (
        <Text size="sm" c="red">
          No se pudo cargar el resumen del día.
        </Text>
      )}
      {report && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }} mb="md">
            <Text size="sm">
              Ventas totales: <strong>{formatMoney(report.totalSales)}</strong>
            </Text>
            {report.separateVitrinaCafeSales && (
              <Text size="sm">
                Vitrina Café: <strong>{formatMoney(report.vitrinaCafeSales ?? 0)}</strong>
              </Text>
            )}
            <Text size="sm">
              Facturas: <strong>{report.billCount}</strong>
            </Text>
            <Text size="sm">
              Efectivo: <strong>{formatMoney(report.totalCashIn)}</strong>
            </Text>
            <Text size="sm">
              Tarjeta: <strong>{formatMoney(report.totalCard)}</strong>
            </Text>
            <Text size="sm">
              Transferencia: <strong>{formatMoney(report.totalTransfer)}</strong>
            </Text>
            {(report.totalCashInflows ?? 0) > 0 && (
              <Text size="sm">
                Ajustes de entrada: <strong>{formatMoney(report.totalCashInflows ?? 0)}</strong>
              </Text>
            )}
            <Text size="sm">
              Efectivo neto: <strong>{formatMoney(report.netCash)}</strong>
            </Text>
          </SimpleGrid>
          {report.shifts.length > 0 && (
            <>
              <Text fw={600} size="sm" mb="xs">
                Por turno
              </Text>
              <Text size="xs" c="dimmed" mb="sm" hiddenFrom="sm">
                Desliza la tabla hacia la derecha para ver todas las columnas
              </Text>
              <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
                <Table striped highlightOnHover miw={600}>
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
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            </>
          )}
        </>
      )}
    </Card>
  )
}

function ShiftReportCard({ report, title }: { report: CashierShiftReport; title: string }) {
  const download = async () => {
    try {
      const { data } = await api.get<Blob>(`/api/cashier-shifts/${report.shift.id}/pdf`, {
        responseType: 'blob',
      })
      downloadPdf(data, `cierre-turno-${report.shift.businessDate}.pdf`)
    } catch (err) {
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
    }
  }

  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="md">
        <Title order={5}>{title}</Title>
        {report.shift.status === 1 && (
          <Button variant="light" size="xs" onClick={() => void download()}>
            Descargar PDF
          </Button>
        )}
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 4 }} mb="md">
        <Text size="sm">Ventas: {formatMoney(report.totalSales)}</Text>
        {report.separateVitrinaCafeSales && (
          <Text size="sm">Vitrina Café: {formatMoney(report.vitrinaCafeSales ?? 0)}</Text>
        )}
        <Text size="sm">Facturas: {report.billCount}</Text>
        <Text size="sm">Egresos: {formatMoney(report.cashOutflowTotal)}</Text>
        {(report.cashInflowTotal ?? 0) > 0 && (
          <Text size="sm">Ajustes de entrada: {formatMoney(report.cashInflowTotal ?? 0)}</Text>
        )}
        <Text size="sm">
          Esperado en caja:{' '}
          {report.shift.expectedCash != null ? formatMoney(report.shift.expectedCash) : '—'}
        </Text>
        <Text size="sm">
          Contado:{' '}
          {report.shift.countedCash != null ? formatMoney(report.shift.countedCash) : '—'}
        </Text>
        <Text size="sm" c={report.shift.cashOverShort === 0 ? 'teal' : 'orange'}>
          Diferencia:{' '}
          {report.shift.cashOverShort != null ? formatMoney(report.shift.cashOverShort) : '—'}
        </Text>
      </SimpleGrid>
      <Text fw={600} size="sm" mb="xs">
        Totales por método
      </Text>
      <Group mb="md">
        {report.totalsByMethod.map((t) => (
          <Badge key={t.method} variant="light">
            {PAYMENT_METHODS.find((m) => m.value === String(t.method))?.label ?? t.method}:{' '}
            {formatMoney(t.total)} ({t.count})
          </Badge>
        ))}
      </Group>
      {report.payments.length > 0 && (
        <>
          <Text fw={600} size="sm" mb="xs">
            Pagos del turno
          </Text>
          <Text size="xs" c="dimmed" mb="sm" hiddenFrom="sm">
            Desliza la tabla hacia la derecha para ver todas las columnas
          </Text>
          <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8} mb="md">
            <Table striped miw={480}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th ta="center">Factura</Table.Th>
                  <Table.Th ta="center">Método</Table.Th>
                  <Table.Th ta="center">Monto</Table.Th>
                  <Table.Th ta="center">Referencia</Table.Th>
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
        </>
      )}
      {(report.cashInflows?.length ?? 0) > 0 && (
        <>
          <Text fw={600} size="sm" mb="xs">
            Ajustes de entrada
          </Text>
          <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8} mb="md">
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
        </>
      )}
      {report.cashOutflows.length > 0 && (
        <>
          <Text fw={600} size="sm" mb="xs">
            Egresos del turno
          </Text>
          <Text size="xs" c="dimmed" mb="sm">
            Los marcados como No en pago de caja se listan y no restan del efectivo esperado.
          </Text>
          <ScrollArea type="scroll" offsetScrollbars scrollbarSize={8}>
            <Table striped miw={560}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th ta="center">Descripción</Table.Th>
                  <Table.Th ta="center">Monto</Table.Th>
                  <Table.Th ta="center">Pago de caja</Table.Th>
                  <Table.Th ta="center">Hora</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {report.cashOutflows.map((m) => (
                  <Table.Tr key={m.id}>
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
        </>
      )}
    </Card>
  )
}
