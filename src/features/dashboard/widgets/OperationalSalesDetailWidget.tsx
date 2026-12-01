import {
  Group,
  Loader,
  ScrollArea,
  SegmentedControl,
  Stack,
  Table,
  Text,
} from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import type {
  BusinessDayContext,
  CashierShiftReport,
  DailyClosureReport,
  ShiftPaymentLine,
} from '../../../api/types'
import { formatColombiaTime } from '../../../lib/colombiaTime'
import { formatMoney } from '../../../lib/money'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

type Scope = 'shift' | 'day'

type BillRow = {
  billId: string
  billNumber: string
  tableCodes: string | null
  paidAtUtc: string
  total: number
  paymentCount: number
}

function groupPaymentsByBill(payments: ShiftPaymentLine[]): BillRow[] {
  const map = new Map<string, BillRow>()
  for (const payment of payments) {
    const existing = map.get(payment.billId)
    if (existing) {
      existing.total += payment.amount
      existing.paymentCount += 1
      // Keep earliest payment time for the bill.
      if (payment.paidAtUtc < existing.paidAtUtc) {
        existing.paidAtUtc = payment.paidAtUtc
      }
      if (!existing.tableCodes && payment.tableCodes) {
        existing.tableCodes = payment.tableCodes
      }
    } else {
      map.set(payment.billId, {
        billId: payment.billId,
        billNumber: payment.billNumber,
        tableCodes: payment.tableCodes ?? null,
        paidAtUtc: payment.paidAtUtc,
        total: payment.amount,
        paymentCount: 1,
      })
    }
  }
  return [...map.values()].sort(
    (a, b) => new Date(a.paidAtUtc).getTime() - new Date(b.paidAtUtc).getTime(),
  )
}

function formatPaymentTime(iso: string): string {
  return formatColombiaTime(iso)
}

export function OperationalSalesDetailWidget() {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.cashierShifts))
  const [scope, setScope] = useState<Scope>('shift')

  const contextQuery = useQuery({
    queryKey: ['dashboard', 'operational-sales', 'context'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
    enabled: canView,
  })

  const myOpenShiftId = contextQuery.data?.myOpenShift?.id ?? null
  const businessDate = contextQuery.data?.businessDate

  const shiftReportQuery = useQuery({
    queryKey: ['dashboard', 'operational-sales', 'shift', myOpenShiftId],
    queryFn: async () => {
      const { data } = await api.get<CashierShiftReport>(`/api/cashier-shifts/${myOpenShiftId}`)
      return data
    },
    enabled: canView && scope === 'shift' && Boolean(myOpenShiftId),
    refetchInterval: 30_000,
  })

  const dayReportQuery = useQuery({
    queryKey: ['dashboard', 'operational-sales', 'day', businessDate],
    queryFn: async () => {
      const { data } = await api.get<DailyClosureReport>('/api/cashier-shifts/day-summary', {
        params: businessDate ? { businessDate } : undefined,
      })
      return data
    },
    enabled: canView && scope === 'day' && Boolean(businessDate),
    refetchInterval: 30_000,
  })

  const payments =
    scope === 'shift' ? (shiftReportQuery.data?.payments ?? []) : (dayReportQuery.data?.payments ?? [])
  const bills = useMemo(() => groupPaymentsByBill(payments), [payments])
  const totalSales =
    scope === 'shift'
      ? (shiftReportQuery.data?.totalSales ?? 0)
      : (dayReportQuery.data?.totalSales ?? 0)
  const billCount =
    scope === 'shift'
      ? (shiftReportQuery.data?.billCount ?? bills.length)
      : (dayReportQuery.data?.billCount ?? bills.length)

  const isLoading =
    contextQuery.isLoading ||
    (scope === 'shift' && Boolean(myOpenShiftId) && shiftReportQuery.isLoading) ||
    (scope === 'day' && dayReportQuery.isLoading)

  const isError =
    contextQuery.isError ||
    (scope === 'shift' && shiftReportQuery.isError) ||
    (scope === 'day' && dayReportQuery.isError)

  if (!canView) {
    return <Text size="sm" c="dimmed">Sin permiso para ver ventas de caja.</Text>
  }

  return (
    <Stack gap="sm" h="100%" style={{ minHeight: 0 }}>
      <SegmentedControl
        size="xs"
        value={scope}
        onChange={(value) => setScope(value as Scope)}
        data={[
          { value: 'shift', label: 'Mi turno' },
          { value: 'day', label: 'Hoy' },
        ]}
      />

      {isLoading && (
        <Group justify="center" py="sm">
          <Loader size="sm" />
        </Group>
      )}

      {isError && (
        <Text size="sm" c="red">
          No se pudieron cargar las ventas.
        </Text>
      )}

      {!isLoading && !isError && scope === 'shift' && !myOpenShiftId && (
        <Text size="sm" c="dimmed">
          No tienes un turno abierto.{' '}
          <Text component={Link} to="/cashier-shift" span c="blue" fw={600}>
            Abrir turno
          </Text>
        </Text>
      )}

      {!isLoading && !isError && (scope === 'day' || myOpenShiftId) && (
        <>
          <Group justify="space-between" gap="xs" wrap="wrap">
            <Text size="sm">
              Facturas: <strong>{billCount}</strong>
            </Text>
            <Text size="sm">
              Total: <strong>{formatMoney(totalSales)}</strong>
            </Text>
          </Group>

          {bills.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aún no hay facturas registradas.
            </Text>
          ) : (
            <ScrollArea style={{ flex: 1, minHeight: 0 }} offsetScrollbars>
              <Table striped highlightOnHover stickyHeader verticalSpacing={4} horizontalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Factura</Table.Th>
                    <Table.Th>Mesa</Table.Th>
                    <Table.Th>Hora</Table.Th>
                    <Table.Th ta="right">Total</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {bills.map((bill) => (
                    <Table.Tr key={bill.billId}>
                      <Table.Td>
                        <Text size="sm">{bill.billNumber}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{bill.tableCodes?.trim() || '—'}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatPaymentTime(bill.paidAtUtc)}</Text>
                      </Table.Td>
                      <Table.Td ta="right">
                        <Text size="sm" fw={600}>
                          {formatMoney(bill.total)}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
                <Table.Tfoot>
                  <Table.Tr>
                    <Table.Td colSpan={3}>
                      <Text size="sm" fw={700}>
                        Total
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right">
                      <Text size="sm" fw={700}>
                        {formatMoney(totalSales)}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                </Table.Tfoot>
              </Table>
            </ScrollArea>
          )}
        </>
      )}
    </Stack>
  )
}
