import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  Group,
  NumberInput,
  Progress,
  ScrollArea,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  Bill,
  CheckoutPaymentLine,
  CheckoutPreview,
  CheckoutTotals,
  Customer,
  FinalizeCheckout,
  LunchTicketBalance,
  PayableTableGroup,
  BusinessDayContext,
  TenantSettings,
} from '../../../api/types'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { PageHeader } from '../../../components/shared/PageHeader'
import { EPaymentMethod, PAYMENT_METHODS } from '../../../lib/enums'
import { newId } from '../../../lib/newId'
import { FeatureCodes } from '../../../lib/permissions'
import { formatMoney } from '../../../lib/recipeCost'
import { formatQuantity } from '../../../lib/quantity'
import { useAuthStore } from '../../../stores/authStore'
import { BreBQrPanel } from '../BreBQrPanel'
import { expandGroupedLinesToUnits, groupPayableCheckoutLines } from '../payableLineUtils'
import {
  allocateByItemShares,
  BY_ITEMS_PAYER_COLORS,
  MAX_EQUAL_PAYERS,
  MIN_EQUAL_PAYERS,
  PAYMENT_SPLIT_MODE_OPTIONS,
  transferQrAmounts,
  type PaymentSplitMode,
  roundMoney,
  splitEqualAmounts,
} from '../paymentSplit'

type PaymentRow = CheckoutPaymentLine & { key: string }

type PercentAmountMode = 'percent' | 'amount' | null

function createPaymentRow(amount = 0, method: number = EPaymentMethod.Cash): PaymentRow {
  return { key: newId(), amount, method }
}

/** Tendered may exceed total (cash change). Persist lines that sum exactly to `due`. */
function normalizePaymentsToTotalDue(
  rows: PaymentRow[],
  due: number,
): Array<{ amount: number; method: number; externalReference: string | null }> {
  if (rows.some((p) => p.method === EPaymentMethod.Tiquetera)) {
    return [
      {
        amount: 0,
        method: EPaymentMethod.Tiquetera,
        externalReference: null,
      },
    ]
  }

  const lines = rows
    .filter((p) => (p.amount || 0) > 0)
    .map(({ amount, method, externalReference }) => ({
      amount: roundMoney(amount),
      method,
      externalReference: externalReference ?? null,
    }))

  const target = roundMoney(due)
  let excess = roundMoney(lines.reduce((s, p) => s + p.amount, 0) - target)
  if (excess <= 0) return lines

  // Prefer trimming cash, then other methods, from the last row first.
  const order = [
    ...lines.map((_, i) => i).filter((i) => lines[i]!.method === EPaymentMethod.Cash).reverse(),
    ...lines.map((_, i) => i).filter((i) => lines[i]!.method !== EPaymentMethod.Cash).reverse(),
  ]

  for (const i of order) {
    if (excess <= 0) break
    const line = lines[i]!
    const cut = Math.min(line.amount, excess)
    line.amount = roundMoney(line.amount - cut)
    excess = roundMoney(excess - cut)
  }

  return lines.filter((p) => p.amount > 0)
}

function amountFromPercent(subtotal: number, percent: number) {
  return roundMoney((subtotal * percent) / 100)
}

function percentFromAmount(subtotal: number, amount: number) {
  if (subtotal <= 0) return 0
  return roundMoney((amount / subtotal) * 100)
}

export function PaymentsPage() {
  const queryClient = useQueryClient()
  const canCheckout = useAuthStore((s) => s.hasPermission(FeatureCodes.paymentsCheckout))
  const [tableSearch, setTableSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const [selectedTableIds, setSelectedTableIds] = useState<Set<string>>(new Set())
  const [discountPercent, setDiscountPercent] = useState<number | ''>('')
  const [discountAmount, setDiscountAmount] = useState<number | ''>('')
  const [discountInputMode, setDiscountInputMode] = useState<PercentAmountMode>(null)
  const [tipPercent, setTipPercent] = useState<number | ''>('')
  const [tipAmount, setTipAmount] = useState<number | ''>('')
  const [tipInputMode, setTipInputMode] = useState<PercentAmountMode>(null)
  const [customerId, setCustomerId] = useState<string | null>(null)
  /** Default checkout mode: one payer covering the full bill. */
  const [paymentMode, setPaymentMode] = useState<PaymentSplitMode>('full')
  const [equalPayerCount, setEqualPayerCount] = useState(MIN_EQUAL_PAYERS)
  /** groupKey → payer index for “por productos”. */
  const [itemAssignments, setItemAssignments] = useState<Record<string, number>>({})
  const [activeByItemsPayer, setActiveByItemsPayer] = useState(0)
  const [payments, setPayments] = useState<PaymentRow[]>([createPaymentRow()])
  const [lastPaidBill, setLastPaidBill] = useState<Bill | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(tableSearch.trim()), 300)
    return () => clearTimeout(t)
  }, [tableSearch])

  const payableQuery = useQuery({
    queryKey: ['payableOrders', searchDebounced],
    staleTime: 0,
    queryFn: async () => {
      const params = searchDebounced ? `?tableSearch=${encodeURIComponent(searchDebounced)}` : ''
      const { data } = await api.get<PayableTableGroup[]>(`/api/Bills/payable${params}`)
      return data
    },
  })

  const customersQuery = useQuery({
    queryKey: ['customers', 'payments'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Customer>>(
        buildListUrl('/api/Customers', { ...optionsListQuery('name'), pageSize: 200 }),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
  })
  const tiqueterasEnabled = settingsQuery.data?.tiqueterasEnabled === true

  const lunchTicketQuery = useQuery({
    queryKey: ['lunchTickets', customerId],
    enabled: tiqueterasEnabled && !!customerId,
    queryFn: async () => {
      const { data } = await api.get<LunchTicketBalance>(`/api/Bills/lunch-tickets/${customerId}`)
      return data
    },
  })

  const cashierContextQuery = useQuery({
    queryKey: ['cashierContext'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
  })

  const paymentMethodOptions = useMemo(
    () =>
      PAYMENT_METHODS.filter((m) => {
        if (m.value === String(EPaymentMethod.Tiquetera)) {
          // Multi-payer item split cannot use Tiquetera.
          if (paymentMode === 'byItems') return false
          return tiqueterasEnabled
        }
        return true
      }).map((m) => ({ value: m.value, label: m.label })),
    [tiqueterasEnabled, paymentMode],
  )

  const hasOpenShift = !!cashierContextQuery.data?.myOpenShift
  const dayClosed = cashierContextQuery.data?.dailyClosureStatus === 1

  const selectedOrderIds = useMemo(() => {
    const groups = payableQuery.data ?? []
    const ids: string[] = []
    for (const tableId of selectedTableIds) {
      const group = groups.find((g) => g.tableId === tableId)
      const order = group?.orders[0]
      if (order) ids.push(order.orderId)
    }
    return ids
  }, [selectedTableIds, payableQuery.data])

  const localSubtotal = useMemo(() => {
    let sum = 0
    for (const tableId of selectedTableIds) {
      const group = payableQuery.data?.find((g) => g.tableId === tableId)
      sum += group?.orders[0]?.total ?? 0
    }
    return sum
  }, [selectedTableIds, payableQuery.data])

  const previewPayload = useMemo((): CheckoutPreview | null => {
    if (selectedOrderIds.length === 0) return null
    const useDiscountPercent =
      discountInputMode !== 'amount' && discountPercent !== '' && Number(discountPercent) > 0
    const useDiscountAmount =
      discountInputMode === 'amount' && discountAmount !== '' && Number(discountAmount) > 0
    return {
      salesOrderIds: selectedOrderIds,
      discountPercent: useDiscountPercent ? Number(discountPercent) : null,
      discountAmount: useDiscountAmount ? Number(discountAmount) : null,
      tipAmount: tipAmount === '' ? 0 : Number(tipAmount),
    }
  }, [selectedOrderIds, discountPercent, discountAmount, discountInputMode, tipAmount])

  const previewQuery = useQuery({
    queryKey: ['checkoutPreview', previewPayload],
    enabled: previewPayload !== null,
    staleTime: 0,
    queryFn: async () => {
      const { data } = await api.post<CheckoutTotals>('/api/Bills/preview', previewPayload)
      return data
    },
  })

  const totals = previewQuery.data
  const syncSubtotal = totals?.subtotal ?? localSubtotal
  const paymentSum = payments.reduce((s, p) => s + (p.amount || 0), 0)
  const totalDue = totals?.totalDue ?? 0
  const paymentDiff = roundMoney(paymentSum - totalDue)
  const usesTiquetera = payments.some((p) => p.method === EPaymentMethod.Tiquetera)
  const lunchOnlyCart =
    (totals?.lines?.length ?? 0) > 0 &&
    (totals?.lines ?? []).every((l) => l.isLunchTicketRedeemable === true)
  const changeDue = !usesTiquetera && paymentDiff > 0 ? paymentDiff : 0
  const amountShort = !usesTiquetera && paymentDiff < 0 ? -paymentDiff : 0

  const groupedDetailLines = useMemo(
    () => groupPayableCheckoutLines(totals?.lines ?? []),
    [totals?.lines],
  )

  // Por productos: one row per unit so qty>1 can be split across payers.
  const byItemsDetailLines = useMemo(
    () => expandGroupedLinesToUnits(groupedDetailLines),
    [groupedDetailLines],
  )

  const productDetailLines =
    paymentMode === 'byItems' ? byItemsDetailLines : groupedDetailLines

  const byItemsAssignment = useMemo(() => {
    if (paymentMode !== 'byItems') {
      return {
        allAssigned: true,
        assignedCount: 0,
        lineCount: 0,
        billSubtotal: 0,
        assignedSubtotal: 0,
        remainingSubtotal: 0,
        progress: 100,
        shares: [] as number[],
      }
    }
    const lines = byItemsDetailLines
    const lineCount = lines.length
    const billSubtotal = roundMoney(lines.reduce((s, l) => s + l.lineTotal, 0))
    const shares = Array.from({ length: equalPayerCount }, () => 0)
    let assignedSubtotal = 0
    let assignedCount = 0
    for (const line of lines) {
      const payer = itemAssignments[line.key]
      if (typeof payer !== 'number' || payer < 0 || payer >= equalPayerCount) continue
      shares[payer] = roundMoney(shares[payer]! + line.lineTotal)
      assignedSubtotal = roundMoney(assignedSubtotal + line.lineTotal)
      assignedCount += 1
    }
    const remainingSubtotal = roundMoney(Math.max(0, billSubtotal - assignedSubtotal))
    // Count-based: avoid money-rounding false negatives when every line has a payer.
    const allAssigned = lineCount > 0 && assignedCount === lineCount
    const progress = lineCount > 0 ? Math.round((assignedCount / lineCount) * 100) : 0
    return {
      allAssigned,
      assignedCount,
      lineCount,
      billSubtotal,
      assignedSubtotal,
      remainingSubtotal,
      progress,
      shares,
    }
  }, [paymentMode, byItemsDetailLines, itemAssignments, equalPayerCount])

  const byItemsSharesKey = byItemsAssignment.shares.join('|')

  // Drop assignments for lines that disappeared after preview refresh.
  useEffect(() => {
    if (paymentMode !== 'byItems') return
    const keys = new Set(byItemsDetailLines.map((l) => l.key))
    setItemAssignments((prev) => {
      let changed = false
      const next: Record<string, number> = {}
      for (const [key, payer] of Object.entries(prev)) {
        if (!keys.has(key)) {
          changed = true
          continue
        }
        next[key] = payer
      }
      return changed ? next : prev
    })
  }, [paymentMode, byItemsDetailLines])

  // Por productos never uses Tiquetera; keep paymentOk on the amount/assignment path.
  const paymentOk =
    paymentMode === 'byItems'
      ? byItemsAssignment.allAssigned &&
        totalDue > 0 &&
        roundMoney(paymentSum) >= roundMoney(totalDue)
      : usesTiquetera
        ? payments.length === 1 &&
          payments[0]?.method === EPaymentMethod.Tiquetera &&
          roundMoney(payments[0]?.amount || 0) === 0 &&
          !!customerId &&
          lunchOnlyCart
        : totalDue > 0 && roundMoney(paymentSum) >= roundMoney(totalDue)

  const payButtonBlockedReason =
    selectedTableIds.size === 0
      ? 'Seleccione al menos una mesa.'
      : dayClosed
        ? 'El día operativo está cerrado.'
        : !hasOpenShift
          ? 'Abra un turno de caja para registrar el pago.'
          : paymentMode === 'byItems' && !byItemsAssignment.allAssigned
            ? `Asigne todos los productos (${byItemsAssignment.assignedCount}/${byItemsAssignment.lineCount}).`
            : paymentMode === 'byItems' && amountShort > 0
              ? `Faltan ${formatMoney(amountShort)} por sincronizar en los pagadores.`
              : !paymentOk
                ? 'Complete el pago para cubrir el total.'
                : null

  useEffect(() => {
    if (syncSubtotal <= 0) return
    if (discountInputMode === 'percent' && discountPercent !== '') {
      setDiscountAmount(amountFromPercent(syncSubtotal, Number(discountPercent)))
    } else if (discountInputMode === 'amount' && discountAmount !== '') {
      setDiscountPercent(percentFromAmount(syncSubtotal, Number(discountAmount)))
    }
    if (tipInputMode === 'percent' && tipPercent !== '') {
      setTipAmount(amountFromPercent(syncSubtotal, Number(tipPercent)))
    } else if (tipInputMode === 'amount' && tipAmount !== '') {
      setTipPercent(percentFromAmount(syncSubtotal, Number(tipAmount)))
    }
  }, [
    syncSubtotal,
    discountInputMode,
    discountPercent,
    discountAmount,
    tipInputMode,
    tipPercent,
    tipAmount,
  ])

  const handleDiscountPercentChange = (value: string | number) => {
    const pct = value === '' ? '' : Number(value)
    setDiscountInputMode('percent')
    setDiscountPercent(pct)
    if (syncSubtotal > 0 && pct !== '') {
      setDiscountAmount(amountFromPercent(syncSubtotal, Number(pct)))
    } else if (pct === '') {
      setDiscountAmount('')
    }
  }

  const handleDiscountAmountChange = (value: string | number) => {
    const amt = value === '' ? '' : Number(value)
    setDiscountInputMode('amount')
    setDiscountAmount(amt)
    if (syncSubtotal > 0 && amt !== '') {
      setDiscountPercent(percentFromAmount(syncSubtotal, Number(amt)))
    } else if (amt === '') {
      setDiscountPercent('')
    }
  }

  const handleTipPercentChange = (value: string | number) => {
    const pct = value === '' ? '' : Number(value)
    setTipInputMode('percent')
    setTipPercent(pct)
    if (syncSubtotal > 0 && pct !== '') {
      setTipAmount(amountFromPercent(syncSubtotal, Number(pct)))
    } else if (pct === '') {
      setTipAmount('')
    }
  }

  const handleTipAmountChange = (value: string | number) => {
    const amt = value === '' ? '' : Number(value)
    setTipInputMode('amount')
    setTipAmount(amt)
    if (syncSubtotal > 0 && amt !== '') {
      setTipPercent(percentFromAmount(syncSubtotal, Number(amt)))
    } else if (amt === '') {
      setTipPercent('')
    }
  }

  const toggleTable = (tableId: string, checked: boolean) => {
    setSelectedTableIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(tableId)
      else next.delete(tableId)
      return next
    })
  }

  useEffect(() => {
    const groups = payableQuery.data ?? []
    const selected = [...selectedTableIds]
      .map((id) => groups.find((g) => g.tableId === id))
      .filter(Boolean)
    if (selected.length === 1 && selected[0]?.isDelivery && selected[0].customerId) {
      setCustomerId(selected[0].customerId)
    }
  }, [selectedTableIds, payableQuery.data])

  const resetPaymentSetup = () => {
    setPaymentMode('full')
    setEqualPayerCount(MIN_EQUAL_PAYERS)
    setItemAssignments({})
    setActiveByItemsPayer(0)
    setPayments([createPaymentRow()])
  }

  const applyByItemsPayments = (
    due: number,
    shares: number[],
    billSubtotal: number,
    finalizeRemainder: boolean,
    previous?: PaymentRow[],
  ): PaymentRow[] => {
    const amounts = allocateByItemShares(shares, billSubtotal, due, finalizeRemainder)
    return amounts.map((amount, index) => {
      const prevMethod = previous?.[index]?.method ?? EPaymentMethod.Cash
      return {
        key: previous?.[index]?.key ?? newId(),
        amount,
        // Tiquetera is incompatible with multi-payer item split.
        method: prevMethod === EPaymentMethod.Tiquetera ? EPaymentMethod.Cash : prevMethod,
        externalReference: previous?.[index]?.externalReference ?? null,
      }
    })
  }

  // Hide payment panel when no tables; reset split setup so the next selection starts clean.
  useEffect(() => {
    if (selectedTableIds.size === 0) {
      resetPaymentSetup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTableIds.size])

  const addPaymentRow = () => {
    if (paymentMode === 'equal' || paymentMode === 'byItems') {
      const count = Math.min(MAX_EQUAL_PAYERS, equalPayerCount + 1)
      setEqualPayerCount(count)
      if (paymentMode === 'equal') {
        setPayments((prev) => applyEqualSplit(totalDue, count, prev))
      }
      return
    }
    setPaymentMode('manual')
    setPayments((prev) => [...prev, createPaymentRow()])
  }

  const updatePayment = (key: string, patch: Partial<PaymentRow>) => {
    setPayments((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  }

  const removePayment = (key: string) => {
    setPayments((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((p) => p.key !== key)
      if (paymentMode === 'equal') {
        setEqualPayerCount(Math.max(MIN_EQUAL_PAYERS, next.length))
      }
      return next
    })
  }

  const applyEqualSplit = (due: number, count: number, previous?: PaymentRow[]) => {
    const amounts = splitEqualAmounts(due, count)
    return amounts.map((amount, index) => ({
      key: previous?.[index]?.key ?? newId(),
      amount,
      method: previous?.[index]?.method ?? EPaymentMethod.Cash,
      externalReference: previous?.[index]?.externalReference ?? null,
    }))
  }

  const applyFullPayment = (due: number, previous?: PaymentRow[]) => {
    const first = previous?.[0]
    const method = first?.method ?? EPaymentMethod.Cash
    if (method === EPaymentMethod.Tiquetera) {
      return [
        {
          key: first?.key ?? newId(),
          amount: 0,
          method: EPaymentMethod.Tiquetera,
          externalReference: first?.externalReference ?? null,
        },
      ]
    }
    // Keep cash tendered above due (change); otherwise lock to total.
    const keepTendered =
      method === EPaymentMethod.Cash && (first?.amount || 0) > due && due > 0
    return [
      {
        key: first?.key ?? newId(),
        amount: keepTendered ? first!.amount : due,
        method,
        externalReference: first?.externalReference ?? null,
      },
    ]
  }

  const handlePaymentModeChange = (value: string) => {
    const mode = value as PaymentSplitMode
    setPaymentMode(mode)
    if (mode === 'full') {
      setItemAssignments({})
      setPayments((prev) => applyFullPayment(totalDue, prev))
      return
    }
    if (mode === 'equal') {
      setItemAssignments({})
      const count = Math.max(MIN_EQUAL_PAYERS, equalPayerCount)
      setEqualPayerCount(count)
      setPayments((prev) => applyEqualSplit(totalDue, count, prev))
      return
    }
    if (mode === 'byItems') {
      const count = Math.max(MIN_EQUAL_PAYERS, equalPayerCount)
      setEqualPayerCount(count)
      setItemAssignments({})
      setActiveByItemsPayer(0)
      setPayments((prev) =>
        Array.from({ length: count }, (_, index) => {
          const prevMethod = prev[index]?.method ?? EPaymentMethod.Cash
          return {
            key: prev[index]?.key ?? newId(),
            amount: 0,
            method: prevMethod === EPaymentMethod.Tiquetera ? EPaymentMethod.Cash : prevMethod,
            externalReference: null,
          }
        }),
      )
      return
    }
    // manual: keep current lines; ensure at least one
    setItemAssignments({})
    setPayments((prev) => (prev.length > 0 ? prev : [createPaymentRow(totalDue)]))
  }

  const handleEqualPayerCountChange = (value: string | number) => {
    const raw = value === '' ? MIN_EQUAL_PAYERS : Number(value)
    const count = Math.min(MAX_EQUAL_PAYERS, Math.max(MIN_EQUAL_PAYERS, Math.floor(raw) || MIN_EQUAL_PAYERS))
    setEqualPayerCount(count)
    setActiveByItemsPayer((prev) => Math.min(prev, count - 1))
    setItemAssignments((prev) => {
      const next: Record<string, number> = {}
      for (const [key, payer] of Object.entries(prev)) {
        if (payer < count) next[key] = payer
      }
      return next
    })
    if (paymentMode === 'equal') {
      setPayments((prev) => applyEqualSplit(totalDue, count, prev))
    }
  }

  const assignItemToActivePayer = (lineKey: string) => {
    if (paymentMode !== 'byItems') return
    setItemAssignments((prev) => {
      const current = prev[lineKey]
      // Second tap on the active pagador's item → unassign (undo mistake).
      if (current === activeByItemsPayer) {
        const next = { ...prev }
        delete next[lineKey]
        return next
      }
      // Unassigned or other pagador → assign / move to active pagador.
      return { ...prev, [lineKey]: activeByItemsPayer }
    })
  }

  const fillRemaining = () => {
    setPaymentMode('manual')
    const remaining = Math.max(0, roundMoney(totalDue - paymentSum))
    setPayments((prev) => {
      if (prev.length === 0) return [createPaymentRow(remaining)]
      const next = [...prev]
      next[0] = { ...next[0]!, amount: roundMoney((next[0]!.amount || 0) + remaining) }
      return next
    })
  }

  // Keep Full / Equal / byItems amounts in sync when checkout total or assignments change.
  useEffect(() => {
    if (totalDue <= 0) return
    if (paymentMode === 'byItems') {
      setPayments((prev) => {
        const rows =
          prev.length === equalPayerCount
            ? prev.map((row) =>
                row.method === EPaymentMethod.Tiquetera
                  ? { ...row, method: EPaymentMethod.Cash }
                  : row,
              )
            : Array.from({ length: equalPayerCount }, (_, index) => {
                const prevMethod = prev[index]?.method ?? EPaymentMethod.Cash
                return {
                  key: prev[index]?.key ?? newId(),
                  amount: 0,
                  method: prevMethod === EPaymentMethod.Tiquetera ? EPaymentMethod.Cash : prevMethod,
                  externalReference: null,
                }
              })
        // Live amounts as items are assigned; finalize rounding only when complete.
        return applyByItemsPayments(
          totalDue,
          byItemsAssignment.shares,
          byItemsAssignment.billSubtotal,
          byItemsAssignment.allAssigned,
          rows,
        )
      })
      return
    }
    if (payments.some((p) => p.method === EPaymentMethod.Tiquetera)) return
    if (paymentMode === 'full') {
      setPayments((prev) => applyFullPayment(totalDue, prev))
      return
    }
    if (paymentMode === 'equal') {
      setPayments((prev) => applyEqualSplit(totalDue, equalPayerCount, prev))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync on due/mode/count/assignment
  }, [totalDue, paymentMode, equalPayerCount, byItemsAssignment.allAssigned, byItemsSharesKey])

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      if (!previewPayload) throw new Error('Seleccione pedidos')
      const body: FinalizeCheckout = {
        ...previewPayload,
        customerId,
        payments: normalizePaymentsToTotalDue(payments, totalDue),
      }
      const { data } = await api.post<Bill>('/api/Bills/finalize', body)
      return data
    },
    onSuccess: (bill) => {
      setLastPaidBill(bill)
      setSelectedTableIds(new Set())
      setDiscountPercent('')
      setDiscountAmount('')
      setDiscountInputMode(null)
      setTipPercent('')
      setTipAmount('')
      setTipInputMode(null)
      resetPaymentSetup()
      void queryClient.invalidateQueries({ queryKey: ['payableOrders'] })
      void queryClient.invalidateQueries({ queryKey: ['tableService'] })
      void queryClient.invalidateQueries({ queryKey: ['tenantSettings'] })
      void queryClient.invalidateQueries({ queryKey: ['lunchTickets'] })
      void queryClient.invalidateQueries({ queryKey: ['cashierShiftLive'] })
      void queryClient.invalidateQueries({ queryKey: ['cashierDaySummary'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'operational-sales'] })
      notifications.show({
        title: 'Pago registrado',
        message: `Factura ${bill.invoiceNumber} · ${formatMoney(bill.total)}`,
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const downloadReceipt = async (billId: string, format: 'pdf' | 'xml') => {
    try {
      const { data } = await api.get<Blob>(`/api/Bills/${billId}/receipt/${format}`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(data)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      notifications.show({
        title: 'Error',
        message: getApiErrorMessage(err),
        color: 'red',
      })
    }
  }

  const customerOptions = (customersQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.taxId ? `${c.name} (${c.taxId})` : c.name,
  }))

  if (!canCheckout) {
    return (
      <Stack gap="lg">
        <PageHeader
          title="Pagos"
          description="No tiene permiso para registrar pagos. Use una cuenta de cajero, gerente o administrador, o solicite acceso en Roles y permisos."
        />
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <PageHeader
        title="Pagos"
        description="Busque y seleccione mesas con cuenta abierta para cobrar"
      />

      {lastPaidBill && (
        <Alert color="teal" title="Factura generada" withCloseButton onClose={() => setLastPaidBill(null)}>
          <Stack gap="xs">
            <Text size="sm">
              Factura <strong>{lastPaidBill.invoiceNumber}</strong> (DIAN{' '}
              {lastPaidBill.dianConsecutiveNumber}) · {formatMoney(lastPaidBill.total)}
            </Text>
            <Group gap="sm">
              <Button
                size="xs"
                variant="white"
                color="teal"
                onClick={() => void downloadReceipt(lastPaidBill.id, 'pdf')}
              >
                Ver PDF ({settingsQuery.data?.thermalPaperWidthMm === 80 ? 80 : 58}mm)
              </Button>
              <Button
                size="xs"
                variant="outline"
                color="teal"
                onClick={() => void downloadReceipt(lastPaidBill.id, 'xml')}
              >
                Descargar XML
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}

      {!hasOpenShift && !dayClosed && (
        <Alert color="orange" title="Turno de caja requerido">
          Debe{' '}
          <Text component={Link} to="/cashier-shift" span fw={600} c="orange">
            abrir un turno de caja
          </Text>{' '}
          antes de registrar pagos.
        </Alert>
      )}
      {dayClosed && (
        <Alert color="gray" title="Día operativo cerrado">
          El cierre diario está hecho. No se pueden registrar más pagos en este día operativo.
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <Card withBorder padding="md" radius="md">
          <Stack gap="md">
            <TextInput
              label="Buscar mesa o domicilio"
              placeholder="Ej. T-01 o nombre"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.currentTarget.value)}
            />
            <ScrollArea h={360} offsetScrollbars>
              {payableQuery.isLoading && <Text c="dimmed">Cargando…</Text>}
              {payableQuery.data?.length === 0 && (
                <Text c="dimmed" size="sm">
                  No hay pedidos abiertos para cobrar.
                </Text>
              )}
              <Stack gap="sm">
                {payableQuery.data?.map((group) => {
                  const order = group.orders[0]
                  if (!order) return null
                  const selected = selectedTableIds.has(group.tableId)
                  return (
                    <Card key={group.tableId} padding="sm" withBorder radius="md">
                      <Checkbox
                        checked={selected}
                        onChange={(e) => toggleTable(group.tableId, e.currentTarget.checked)}
                        label={
                          <Stack gap={2}>
                            <Text fw={600}>
                              {group.isDelivery
                                ? `Domicilio${group.customerName ? ` · ${group.customerName}` : ''}`
                                : `Mesa ${group.tableCode}${group.zone ? ` · ${group.zone}` : ''}`}
                            </Text>
                            <Text size="sm" c="dimmed">
                              {group.isDelivery && group.deliveryAddress
                                ? `${group.deliveryAddress} · `
                                : ''}
                              {order.orderNumber} · {formatMoney(order.total)}
                            </Text>
                          </Stack>
                        }
                      />
                    </Card>
                  )
                })}
              </Stack>
            </ScrollArea>
          </Stack>
        </Card>

        <Card withBorder padding="md" radius="md">
          <Stack gap="md">
            <Select
              label="Cliente"
              placeholder="Consumidor final (2222222)"
              description={
                usesTiquetera
                  ? 'Obligatorio para redimir tiquetera'
                  : tiqueterasEnabled
                    ? 'Obligatorio al vender o redimir tiquetera'
                    : undefined
              }
              clearable
              searchable
              data={customerOptions}
              value={customerId}
              onChange={setCustomerId}
            />
            {tiqueterasEnabled && customerId && lunchTicketQuery.data && (
              <Alert variant="light" color="teal" title="Tiquetera del cliente">
                Cupos disponibles: {lunchTicketQuery.data.remainingTickets}
                {lunchTicketQuery.data.totalTicketsPurchased > 0
                  ? ` (comprados: ${lunchTicketQuery.data.totalTicketsPurchased})`
                  : ''}
              </Alert>
            )}
            {usesTiquetera && !customerId && (
              <Alert variant="light" color="orange" title="Selecciona el cliente">
                Para pagar con Tiquetera debes elegir el cliente dueño de los cupos (arriba).
              </Alert>
            )}
            {usesTiquetera && !lunchOnlyCart && (
              <Alert variant="light" color="orange" title="Tiquetera solo para almuerzos">
                Quita productos que no sean almuerzo redimible, o cobra con otro método.
              </Alert>
            )}
            {usesTiquetera && lunchOnlyCart && !!customerId && (
              <Alert variant="light" color="blue" title="Redención con tiquetera">
                El cobro será $0. La venta del almuerzo ya se registró al comprar el paquete.
              </Alert>
            )}
            <SimpleGrid cols={2}>
              <NumberInput
                label="Descuento %"
                min={0}
                max={totals?.maxDiscountPercent ?? 100}
                decimalScale={2}
                value={discountPercent}
                onChange={handleDiscountPercentChange}
              />
              <MoneyInput
                label="Descuento $"
                value={discountAmount}
                onChange={handleDiscountAmountChange}
              />
            </SimpleGrid>
            <SimpleGrid cols={2}>
              <NumberInput
                label="Propina %"
                min={0}
                max={100}
                decimalScale={2}
                value={tipPercent}
                onChange={handleTipPercentChange}
                disabled={syncSubtotal <= 0}
              />
              <MoneyInput
                label="Propina $"
                value={tipAmount}
                onChange={handleTipAmountChange}
                disabled={syncSubtotal <= 0}
              />
            </SimpleGrid>
            {syncSubtotal <= 0 && selectedTableIds.size > 0 && (
              <Text size="xs" c="dimmed">
                Calculando subtotal…
              </Text>
            )}
            <Divider />
            {totals ? (
              <Stack gap={4}>
                <Group justify="space-between">
                  <Text size="sm">Subtotal</Text>
                  <Text size="sm">{formatMoney(totals.subtotal)}</Text>
                </Group>
                {totals.discountAmount > 0 && (
                  <Group justify="space-between">
                    <Text size="sm" c="orange">
                      Descuento
                    </Text>
                    <Text size="sm" c="orange">
                      −{formatMoney(totals.discountAmount)}
                    </Text>
                  </Group>
                )}
                {(totals.categoryTotals ?? []).map((cat) => (
                  <Group key={cat.categoryName} justify="space-between">
                    <Text size="xs" c="dimmed">
                      {cat.categoryName}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {formatMoney(cat.total)}
                    </Text>
                  </Group>
                ))}
                {totals.impoconsumoAmount > 0 && (
                  <>
                    <Group justify="space-between">
                      <Text size="sm">Base (sin impoconsumo)</Text>
                      <Text size="sm">{formatMoney(totals.impoconsumoBase)}</Text>
                    </Group>
                    <Group justify="space-between">
                      <Text size="sm">Impoconsumo incluido ({totals.impoconsumoPercent}%)</Text>
                      <Text size="sm">{formatMoney(totals.impoconsumoAmount)}</Text>
                    </Group>
                  </>
                )}
                {totals.tipAmount > 0 && (
                  <Group justify="space-between">
                    <Text size="sm">Propina</Text>
                    <Text size="sm">{formatMoney(totals.tipAmount)}</Text>
                  </Group>
                )}
                <Group justify="space-between" mt="xs">
                  <Title order={4}>Total a pagar</Title>
                  <Title order={4} c="teal">
                    {formatMoney(totals.totalDue)}
                  </Title>
                </Group>
                <Text size="xs" c="dimmed">
                  Descuento máximo del local: {totals.maxDiscountPercent}%
                </Text>
              </Stack>
            ) : (
              <Text size="sm" c="dimmed">
                Seleccione al menos una mesa.
              </Text>
            )}
          </Stack>
        </Card>
      </SimpleGrid>

      {totals && productDetailLines.length > 0 && (
        <Card withBorder padding="md" radius="md">
          <Group justify="space-between" align="flex-start" mb="sm" wrap="wrap" gap="sm">
            <Stack gap={4}>
              <Text fw={600}>Detalle de productos</Text>
              {paymentMode === 'byItems' ? (
                <Text size="xs" c="dimmed">
                  Elige un pagador y toca cada unidad para asignársela (si hay 2 pizzas, verás 2
                  filas). Toca de nuevo con ese pagador activo para quitarla.
                </Text>
              ) : null}
            </Stack>
            {paymentMode === 'byItems' ? (
              <Stack gap={6} style={{ minWidth: 200, flex: '1 1 220px' }}>
                <Group justify="space-between" gap="xs">
                  <Text size="xs" c="dimmed">
                    {byItemsAssignment.assignedCount}/{byItemsAssignment.lineCount} productos ·{' '}
                    {formatMoney(byItemsAssignment.assignedSubtotal)}
                  </Text>
                  <Text size="xs" c={byItemsAssignment.allAssigned ? 'teal' : 'orange'} fw={600}>
                    {byItemsAssignment.allAssigned
                      ? 'Listo'
                      : `Faltan ${byItemsAssignment.lineCount - byItemsAssignment.assignedCount}`}
                  </Text>
                </Group>
                <Progress
                  value={byItemsAssignment.progress}
                  color={byItemsAssignment.allAssigned ? 'teal' : 'orange'}
                  size="sm"
                  radius="xl"
                />
              </Stack>
            ) : null}
          </Group>

          {paymentMode === 'byItems' ? (
            <Group gap="xs" mb="sm" wrap="wrap">
              {Array.from({ length: equalPayerCount }, (_, index) => {
                const color = BY_ITEMS_PAYER_COLORS[index % BY_ITEMS_PAYER_COLORS.length]!
                const active = activeByItemsPayer === index
                return (
                  <UnstyledButton
                    key={index}
                    onClick={() => setActiveByItemsPayer(index)}
                    style={{
                      borderRadius: 999,
                      padding: '6px 12px',
                      border: `2px solid var(--mantine-color-${color}-${active ? 6 : 3})`,
                      background: active
                        ? `var(--mantine-color-${color}-1)`
                        : 'transparent',
                    }}
                  >
                    <Group gap={6} wrap="nowrap">
                      <Badge size="sm" color={color} variant="filled" radius="xl">
                        {index + 1}
                      </Badge>
                      <Text size="sm" fw={active ? 700 : 500}>
                        Pagador {index + 1}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {formatMoney(payments[index]?.amount ?? 0)}
                      </Text>
                    </Group>
                  </UnstyledButton>
                )
              })}
            </Group>
          ) : null}

          <ScrollArea>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Mesa</Table.Th>
                  <Table.Th>Producto</Table.Th>
                  <Table.Th ta="right">Cant.</Table.Th>
                  <Table.Th ta="right">Total</Table.Th>
                  {paymentMode === 'byItems' ? <Table.Th>Pagador</Table.Th> : null}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {productDetailLines.map((line) => {
                  const payerIndex = itemAssignments[line.key]
                  const assigned = typeof payerIndex === 'number'
                  const color = assigned
                    ? BY_ITEMS_PAYER_COLORS[payerIndex % BY_ITEMS_PAYER_COLORS.length]
                    : undefined
                  const row = (
                    <>
                      <Table.Td>{line.tableCode ?? '—'}</Table.Td>
                      <Table.Td>
                        <Stack gap={2}>
                          <Text size="sm">{line.productName}</Text>
                          {line.notes?.trim() ? (
                            <Text size="xs" c="dimmed" fs="italic">
                              {line.notes.trim()}
                            </Text>
                          ) : null}
                        </Stack>
                      </Table.Td>
                      <Table.Td ta="right">{formatQuantity(line.quantity)}</Table.Td>
                      <Table.Td ta="right">{formatMoney(line.lineTotal)}</Table.Td>
                      {paymentMode === 'byItems' ? (
                        <Table.Td>
                          {assigned && color ? (
                            <Badge color={color} variant="light">
                              Pagador {payerIndex + 1}
                            </Badge>
                          ) : (
                            <Text size="xs" c="dimmed">
                              Sin asignar
                            </Text>
                          )}
                        </Table.Td>
                      ) : null}
                    </>
                  )

                  if (paymentMode !== 'byItems') {
                    return <Table.Tr key={line.key}>{row}</Table.Tr>
                  }

                  return (
                    <Table.Tr
                      key={line.key}
                      onClick={() => assignItemToActivePayer(line.key)}
                      style={{
                        cursor: 'pointer',
                        outline: assigned
                          ? `2px solid var(--mantine-color-${color}-4)`
                          : undefined,
                        outlineOffset: -2,
                      }}
                    >
                      {row}
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Card>
      )}

      {selectedTableIds.size > 0 && (
      <Card withBorder padding="md" radius="md">
        <Stack gap="md">
          <Stack gap="sm">
            <Stack gap={4}>
              <Text fw={600}>Formas de pago</Text>
              <Text size="xs" c="dimmed">
                {paymentMode === 'byItems'
                  ? 'Asigna productos arriba; aquí solo eliges el método de cada pagador.'
                  : 'Por defecto: un solo pagador por el total de la cuenta.'}
              </Text>
            </Stack>
            {/* Phone: 2×2 tiles so long labels (“Por productos”) are not truncated. */}
            <SimpleGrid cols={2} spacing="xs" hiddenFrom="sm">
              {PAYMENT_SPLIT_MODE_OPTIONS.map((option) => {
                const selected = paymentMode === option.value
                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={selected ? 'filled' : 'light'}
                    onClick={() => handlePaymentModeChange(option.value)}
                    styles={{
                      root: {
                        height: 'auto',
                        minHeight: 40,
                        paddingBlock: 8,
                        whiteSpace: 'normal',
                        lineHeight: 1.25,
                      },
                      label: { whiteSpace: 'normal', textAlign: 'center' },
                    }}
                  >
                    {option.label}
                  </Button>
                )
              })}
            </SimpleGrid>
            <SegmentedControl
              value={paymentMode}
              onChange={handlePaymentModeChange}
              data={PAYMENT_SPLIT_MODE_OPTIONS}
              size="sm"
              fullWidth
              visibleFrom="sm"
            />
          </Stack>

          {(paymentMode === 'equal' || paymentMode === 'byItems') && (
            <NumberInput
              label="Número de pagadores"
              description={
                paymentMode === 'equal'
                  ? 'Cada parte se redondea a $100; el último paga el ajuste para completar el total.'
                  : 'Al asignar productos, el monto de cada pagador se actualiza al instante.'
              }
              min={MIN_EQUAL_PAYERS}
              max={MAX_EQUAL_PAYERS}
              allowDecimal={false}
              value={equalPayerCount}
              onChange={handleEqualPayerCountChange}
              w={{ base: '100%', sm: 220 }}
            />
          )}

          {(paymentMode === 'manual' || paymentMode === 'equal' || paymentMode === 'byItems') && (
            <Group gap="xs">
              {paymentMode === 'manual' && (
                <Button variant="light" size="xs" onClick={fillRemaining} disabled={!totals || totalDue <= 0}>
                  Completar saldo
                </Button>
              )}
              <Button
                variant="light"
                size="xs"
                onClick={addPaymentRow}
                disabled={
                  (paymentMode === 'equal' || paymentMode === 'byItems') &&
                  equalPayerCount >= MAX_EQUAL_PAYERS
                }
              >
                Añadir pagador
              </Button>
            </Group>
          )}

          {paymentMode === 'byItems' && !byItemsAssignment.allAssigned ? (
            <Alert color="orange" title="Productos sin asignar">
              Los montos se actualizan al asignar. Falta marcar{' '}
              {byItemsAssignment.lineCount - byItemsAssignment.assignedCount} producto(s) para poder
              cobrar.
            </Alert>
          ) : null}

          {payments.map((row, index) => {
            const amountLocked =
              paymentMode === 'equal' ||
              paymentMode === 'byItems' ||
              (paymentMode === 'full' && row.method !== EPaymentMethod.Cash)
            const amountLabel =
              paymentMode === 'full' && row.method === EPaymentMethod.Cash
                ? 'Monto / efectivo recibido'
                : paymentMode === 'equal' || paymentMode === 'byItems'
                  ? `Pagador ${index + 1}`
                  : 'Monto'

            return (
              <Stack key={row.key} gap="xs">
              <Group align="flex-end" wrap="nowrap">
                <Select
                  label="Método"
                  data={paymentMethodOptions}
                  value={String(row.method)}
                  onChange={(v) => {
                    const method = Number(v)
                    if (method === EPaymentMethod.Tiquetera) {
                      setPaymentMode('full')
                      setPayments([createPaymentRow(0, EPaymentMethod.Tiquetera)])
                      return
                    }
                    if (paymentMode === 'full' && method !== EPaymentMethod.Cash && totalDue > 0) {
                      updatePayment(row.key, { method, amount: totalDue })
                      return
                    }
                    updatePayment(row.key, { method })
                  }}
                  style={{ flex: 1 }}
                />
                <MoneyInput
                  label={amountLabel}
                  value={row.amount || ''}
                  onChange={(v) => {
                    if (paymentMode === 'equal' || paymentMode === 'byItems') return
                    if (row.method === EPaymentMethod.Tiquetera) return
                    if (paymentMode === 'full' && row.method !== EPaymentMethod.Cash) return
                    updatePayment(row.key, { amount: Number(v) || 0 })
                  }}
                  // Calculated amounts: readOnly (not disabled) so phone contrast stays clear.
                  readOnly={amountLocked || row.method === EPaymentMethod.Tiquetera}
                  styles={
                    amountLocked || row.method === EPaymentMethod.Tiquetera
                      ? {
                          input: {
                            cursor: 'default',
                            color: 'var(--mantine-color-text)',
                            WebkitTextFillColor: 'var(--mantine-color-text)',
                            backgroundColor: 'var(--mantine-color-body)',
                          },
                        }
                      : undefined
                  }
                  style={{ flex: 1 }}
                />
                {paymentMode !== 'full' && (
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="lg"
                    aria-label="Quitar pagador"
                    disabled={
                      payments.length <= 1 ||
                      ((paymentMode === 'equal' || paymentMode === 'byItems') &&
                        equalPayerCount <= MIN_EQUAL_PAYERS)
                    }
                    onClick={() => {
                      if (paymentMode === 'equal' || paymentMode === 'byItems') {
                        const nextCount = Math.max(MIN_EQUAL_PAYERS, equalPayerCount - 1)
                        handleEqualPayerCountChange(nextCount)
                        return
                      }
                      removePayment(row.key)
                    }}
                  >
                    ×
                  </ActionIcon>
                )}
              </Group>
              </Stack>
            )
          })}

          {transferQrAmounts(payments, EPaymentMethod.Transfer).map((code) => (
            <BreBQrPanel key={code.amount} amount={code.amount} shares={code.shares} />
          ))}

          <Stack gap={4}>
            <Group justify="space-between">
              <Text
                size="sm"
                c={paymentOk ? 'teal' : amountShort > 0 ? 'orange' : 'dimmed'}
                fw={paymentOk || changeDue > 0 ? 600 : undefined}
              >
                Recibido: {formatMoney(paymentSum)}
                {totalDue > 0 && ` / ${formatMoney(totalDue)}`}
              </Text>
            </Group>
            {changeDue > 0 && (
              <Text size="sm" c="teal" fw={700}>
                Vuelto / cambio: {formatMoney(changeDue)}
              </Text>
            )}
            {amountShort > 0 && (
              <Text size="sm" c="orange">
                Faltan {formatMoney(amountShort)} para cubrir el total.
              </Text>
            )}
          </Stack>
          {payButtonBlockedReason ? (
            <Text size="sm" c="orange" ta="right">
              {payButtonBlockedReason}
            </Text>
          ) : null}
          <Group justify="flex-end">
            <Button
              color="teal"
              size="md"
              loading={finalizeMutation.isPending}
              disabled={!paymentOk || selectedTableIds.size === 0 || !hasOpenShift || dayClosed}
              onClick={() => finalizeMutation.mutate()}
            >
              Registrar pago y liberar mesas
            </Button>
          </Group>
        </Stack>
      </Card>
      )}
    </Stack>
  )
}
