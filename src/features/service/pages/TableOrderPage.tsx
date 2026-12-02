import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Divider,
  Drawer,
  Group,
  Loader,
  Modal,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconChevronDown, IconPencil, IconStarFilled } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type {
  AddSalesOrderLinePayload,
  CancelSalesOrderResult,
  DiningTable,
  ProductBundle,
  ProductListItem,
  ProductFavoriteList,
  ProductMenu,
  ProductRecipe,
  ProductType,
  ConfirmSalesOrderResult,
  TenantSettings,
  RelocateOrderResult,
  SalesOrder,
  SalesOrderLine,
  StockAvailabilityResult,
  TableServiceSummary,
} from '../../../api/types'
import { EProductType, ETableStatus, KitchenTicketPrintMode } from '../../../lib/enums'
import {
  FAVORITES_CATEGORY_ID,
  FAVORITES_CATEGORY_NAME,
  MAX_FAVORITE_PRODUCTS,
} from '../../../lib/productFavorites'
import { BarcodeCapture } from '../../../components/shared/BarcodeCapture'
import { FeatureCodes, isTenantAdministrator } from '../../../lib/permissions'
import { formatMoney } from '../../../lib/recipeCost'
import { useAuthStore } from '../../../stores/authStore'
import { MenuProductCard } from '../components/MenuProductCard'
import {
  CANCEL_REASON_OPTIONS,
  CancelOrderModal,
} from '../components/CancelOrderModal'
import { KitchenLineStatusBadge } from '../components/KitchenLineStatusBadge'
import {
  groupSentKitchenLines,
  isDefaultPendingLineSaving,
  mergeOptimisticDefaultAdds,
  splitOrderLines,
  sumActiveLineTotals,
  sumLineQuantities,
  type OptimisticDefaultAdd,
} from '../salesOrderLineUtils'

type PendingProduct = {
  id: string
  name: string
  unitPrice: number
  compositionType: number
}

const MAX_LINE_QUANTITY = 99

function clampQuantity(value: number) {
  return Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.floor(value) || 1))
}

function LineQuantityPicker({
  value,
  onChange,
}: {
  value: number
  onChange: (quantity: number) => void
}) {
  return (
    <Group justify="center" gap="xl" py="xs">
      <ActionIcon
        size="xl"
        radius="xl"
        variant="light"
        color="teal"
        aria-label="Menos cantidad"
        disabled={value <= 1}
        onClick={() => onChange(clampQuantity(value - 1))}
      >
        −
      </ActionIcon>
      <Stack gap={2} align="center" miw={72}>
        <Text size="xs" c="dimmed" fw={600}>
          Cantidad
        </Text>
        <Text size="xl" fw={700} lh={1}>
          {value}
        </Text>
      </Stack>
      <ActionIcon
        size="xl"
        radius="xl"
        variant="light"
        color="teal"
        aria-label="Más cantidad"
        disabled={value >= MAX_LINE_QUANTITY}
        onClick={() => onChange(clampQuantity(value + 1))}
      >
        +
      </ActionIcon>
    </Group>
  )
}

const QTY_DEBOUNCE_MS = 350

function QuantityKeypadModal({
  opened,
  productName,
  currentQuantity,
  onClose,
  onConfirm,
}: {
  opened: boolean
  productName: string
  currentQuantity: number
  onClose: () => void
  onConfirm: (quantity: number) => void
}) {
  const [digits, setDigits] = useState('')

  useEffect(() => {
    if (opened) setDigits('')
  }, [opened])

  const parsed = digits === '' ? null : Number.parseInt(digits, 10)
  const valid =
    parsed !== null && Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_LINE_QUANTITY

  const pushDigit = (d: string) => {
    setDigits((prev) => {
      const next = `${prev}${d}`.replace(/^0+(?=\d)/, '')
      if (next.length > 2) return prev
      const n = Number.parseInt(next, 10)
      if (!Number.isFinite(n) || n > MAX_LINE_QUANTITY) return prev
      return next
    })
  }

  return (
    <Modal opened={opened} onClose={onClose} title="Cantidad" centered>
      <Stack gap="md">
        <div>
          <Text size="sm" fw={600} lineClamp={2}>
            {productName}
          </Text>
          <Text size="xs" c="dimmed">
            Actual: {currentQuantity}. Escriba la nueva cantidad (1–{MAX_LINE_QUANTITY}).
          </Text>
        </div>
        <Text ta="center" fw={700} style={{ fontSize: 36 }} lh={1}>
          {digits === '' ? '—' : digits}
        </Text>
        <SimpleGrid cols={3} spacing="xs">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <Button key={d} variant="light" size="lg" onClick={() => pushDigit(d)}>
              {d}
            </Button>
          ))}
          <Button variant="light" size="lg" onClick={() => setDigits((prev) => prev.slice(0, -1))}>
            ⌫
          </Button>
          <Button variant="light" size="lg" onClick={() => pushDigit('0')} disabled={digits === ''}>
            0
          </Button>
          <Button
            size="lg"
            disabled={!valid}
            onClick={() => {
              if (!valid || parsed === null) return
              onConfirm(parsed)
            }}
          >
            OK
          </Button>
        </SimpleGrid>
        <Button variant="default" onClick={onClose}>
          Cancelar
        </Button>
      </Stack>
    </Modal>
  )
}

export function TableOrderPage() {
  const { tableId } = useParams<{ tableId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const canRelocateOrder = useAuthStore((s) => s.hasPermission(FeatureCodes.serviceRelocateTable))
  const canCancelOrder = useAuthStore((s) => s.hasPermission(FeatureCodes.serviceCancelOrder))
  const isAdmin = useAuthStore((s) => isTenantAdministrator(s.roles))

  const [customizing, setCustomizing] = useState<PendingProduct | null>(null)
  const [editingLineId, setEditingLineId] = useState<string | null>(null)
  const addQueueRef = useRef(Promise.resolve())
  const overlayAddsRef = useRef<Map<string, OptimisticDefaultAdd>>(new Map())
  const pendingQtyByLineRef = useRef<Map<string, number>>(new Map())
  const qtySeqByLineRef = useRef<Map<string, number>>(new Map())
  const qtyDebounceByLineRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const [overlayTick, setOverlayTick] = useState(0)
  const [qtyTick, setQtyTick] = useState(0)
  const [qtyEditor, setQtyEditor] = useState<{ lineId: string; productName: string; quantity: number } | null>(
    null,
  )

  const bumpOverlay = () => setOverlayTick((tick) => tick + 1)

  const incrementOverlayAdd = (product: ProductListItem) => {
    const next = new Map(overlayAddsRef.current)
    const prev = next.get(product.id)
    next.set(product.id, {
      productId: product.id,
      productName: product.name,
      unitPrice: product.unitPrice,
      compositionType: product.compositionType,
      quantity: (prev?.quantity ?? 0) + 1,
    })
    overlayAddsRef.current = next
    bumpOverlay()
  }

  const consumeOverlayAdd = (productId: string, quantity: number, rerender: boolean) => {
    const prev = overlayAddsRef.current.get(productId)
    if (!prev) return
    const next = new Map(overlayAddsRef.current)
    const left = prev.quantity - quantity
    if (left <= 0) next.delete(productId)
    else next.set(productId, { ...prev, quantity: left })
    overlayAddsRef.current = next
    if (rerender) bumpOverlay()
  }
  const [recipeLoading, setRecipeLoading] = useState(false)
  const [recipeLines, setRecipeLines] = useState<ProductRecipe['lines']>([])
  const [bundleLines, setBundleLines] = useState<ProductBundle['lines']>([])
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set())
  const [lineNotes, setLineNotes] = useState('')
  const [lineQuantity, setLineQuantity] = useState(1)
  const [menuSearch, setMenuSearch] = useState('')
  const [selectedProductTypeId, setSelectedProductTypeId] = useState<string | null>(null)
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false)
  const [categoryPickerFilter, setCategoryPickerFilter] = useState('')
  const [relocateOpen, setRelocateOpen] = useState(false)
  const [targetTableId, setTargetTableId] = useState<string | null>(null)
  const [mergePrompt, setMergePrompt] = useState<RelocateOrderResult | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [printAskOpen, setPrintAskOpen] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [releaseReason, setReleaseReason] = useState<string | null>(null)
  const [releaseReasonDetail, setReleaseReasonDetail] = useState('')

  const tableQuery = useQuery({
    queryKey: ['diningTables', tableId],
    enabled: Boolean(tableId),
    queryFn: async () => {
      const { data } = await api.get<DiningTable>(`/api/DiningTables/${tableId}`)
      return data
    },
  })

  const orderQuery = useQuery({
    queryKey: ['salesOrder', 'table', tableId],
    enabled: Boolean(tableId),
    queryFn: async () => {
      try {
        const { data } = await api.get<SalesOrder>(`/api/SalesOrders/table/${tableId}/open`)
        return data
      } catch (err: unknown) {
        if (
          typeof err === 'object' &&
          err !== null &&
          'response' in err &&
          (err as { response?: { status?: number } }).response?.status === 404
        ) {
          return null
        }
        throw err
      }
    },
  })

  const productsQuery = useQuery({
    queryKey: ['products', 'menu'],
    queryFn: async () => {
      const { data } = await api.get<ProductMenu>('/api/Products/menu')
      return data.products.filter((p) => p.isActive)
    },
  })

  const favoritesQuery = useQuery({
    queryKey: ['product-favorites'],
    queryFn: async () => {
      const { data } = await api.get<ProductFavoriteList>('/api/user/product-favorites')
      return data
    },
  })

  const favoriteIds = favoritesQuery.data?.productIds ?? []
  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const addFavoriteMutation = useMutation({
    mutationFn: async (productId: string) => {
      const { data } = await api.put<ProductFavoriteList>(`/api/user/product-favorites/${productId}`)
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['product-favorites'], data)
    },
    onError: (err) =>
      notifications.show({
        title: 'No se pudo marcar favorito',
        message: getApiErrorMessage(err),
        color: 'red',
      }),
  })

  const removeFavoriteMutation = useMutation({
    mutationFn: async (productId: string) => {
      const { data } = await api.delete<ProductFavoriteList>(`/api/user/product-favorites/${productId}`)
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['product-favorites'], data)
    },
    onError: (err) =>
      notifications.show({
        title: 'No se pudo quitar favorito',
        message: getApiErrorMessage(err),
        color: 'red',
      }),
  })

  const syncOrder = (data: SalesOrder) => {
    queryClient.setQueryData(['salesOrder', 'table', tableId], data)
    void queryClient.invalidateQueries({ queryKey: ['tableService'] })
  }

  const startMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<SalesOrder>(`/api/SalesOrders/table/${tableId}`)
      return data
    },
    onSuccess: syncOrder,
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const addLineMutation = useMutation({
    mutationFn: async ({
      orderId,
      silent: _silent,
      ...line
    }: AddSalesOrderLinePayload & { orderId: string; silent?: boolean }) => {
      const { data } = await api.post<SalesOrder>(`/api/SalesOrders/${orderId}/lines`, line)
      return data
    },
    onSuccess: (data, vars) => {
      if (vars.silent) consumeOverlayAdd(vars.productId, vars.quantity, false)
      syncOrder(data)
      if (vars.silent) return
      closeDock()
      notifications.show({
        title: 'Guardado',
        message: editingLineId
          ? 'Producto actualizado (aún sin enviar a cocina).'
          : 'Producto agregado al pedido (aún sin enviar a cocina).',
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const removeLineMutation = useMutation({
    mutationFn: async ({ orderId, lineId }: { orderId: string; lineId: string }) => {
      const { data } = await api.delete<SalesOrder>(
        `/api/SalesOrders/${orderId}/lines/${lineId}`,
      )
      return data
    },
    onSuccess: syncOrder,
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const updateLineMutation = useMutation({
    mutationFn: async ({
      orderId,
      lineId,
      quantity,
    }: {
      orderId: string
      lineId: string
      quantity: number
      seq: number
    }) => {
      const { data } = await api.patch<SalesOrder>(
        `/api/SalesOrders/${orderId}/lines/${lineId}/quantity`,
        { quantity },
      )
      return data
    },
    onSuccess: (data, vars) => {
      if (qtySeqByLineRef.current.get(vars.lineId) !== vars.seq) return
      pendingQtyByLineRef.current.delete(vars.lineId)
      setQtyTick((tick) => tick + 1)
      syncOrder(data)
    },
    onError: (err, vars) => {
      if (qtySeqByLineRef.current.get(vars.lineId) !== vars.seq) return
      pendingQtyByLineRef.current.delete(vars.lineId)
      setQtyTick((tick) => tick + 1)
      void queryClient.invalidateQueries({ queryKey: ['salesOrder', 'table', tableId] })
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
    },
  })

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })
  const kitchenPrintMode =
    settingsQuery.data?.kitchenTicketPrintMode ?? KitchenTicketPrintMode.Always

  const confirmMutation = useMutation({
    mutationFn: async ({
      orderId,
      printKitchen,
    }: {
      orderId: string
      printKitchen?: boolean
    }) => {
      const { data } = await api.post<ConfirmSalesOrderResult>(
        `/api/SalesOrders/${orderId}/confirm`,
        { lines: [], printKitchen },
      )
      return data
    },
    onSuccess: (data) => {
      setPrintAskOpen(false)
      syncOrder(data.order)
      const ticketSummary =
        data.kitchenTickets.length === 0
          ? ''
          : data.kitchenTickets
              .map((t) => `${t.printerStationName} (${t.printerStationCode})`)
              .join(', ')
      notifications.show({
        title: 'Enviado a cocina',
        message:
          data.kitchenTickets.length === 0
            ? 'Pedido enviado. No se imprimió comanda.'
            : data.kitchenTickets.length <= 1
              ? `Comanda generada.${ticketSummary ? ` ${ticketSummary}` : ''}`
              : `${data.kitchenTickets.length} comandas: ${ticketSummary}`,
        color: 'teal',
      })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const tablesQuery = useQuery({
    queryKey: ['tableService'],
    enabled: relocateOpen || Boolean(mergePrompt),
    queryFn: async () => {
      const { data } = await api.get<TableServiceSummary[]>('/api/SalesOrders/tables')
      return data
    },
  })

  const finishRelocate = (result: RelocateOrderResult) => {
    void queryClient.invalidateQueries({ queryKey: ['tableService'] })
    setRelocateOpen(false)
    setTargetTableId(null)
    setMergePrompt(null)

    if (result.action === 'cancelled') {
      notifications.show({
        title: 'Sin cambios',
        message: result.message ?? 'Cambio de mesa cancelado.',
        color: 'gray',
      })
      return
    }

    notifications.show({
      title: result.action === 'merged' ? 'Pedidos fusionados' : 'Mesa cambiada',
      message: result.message ?? 'Operación completada.',
      color: 'teal',
    })

    const destTableId = result.targetTableId
    if (destTableId && destTableId !== tableId) {
      navigate(`/service/tables/${destTableId}/order`)
    } else if (result.order) {
      syncOrder(result.order)
    } else {
      void queryClient.invalidateQueries({ queryKey: ['salesOrder', 'table', tableId] })
    }
  }

  const relocateMutation = useMutation({
    mutationFn: async (payload: {
      orderId: string
      targetTableId: string
      mergeIfTargetBusy?: boolean | null
    }) => {
      try {
        const { data } = await api.post<RelocateOrderResult>(
          `/api/SalesOrders/${payload.orderId}/relocate`,
          {
            targetTableId: payload.targetTableId,
            mergeIfTargetBusy: payload.mergeIfTargetBusy,
          },
        )
        return data
      } catch (err: unknown) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          const body = err.response.data as RelocateOrderResult | { message?: string }
          if (
            body &&
            typeof body === 'object' &&
            'action' in body &&
            body.action === 'merge_required'
          ) {
            return body as RelocateOrderResult
          }
        }
        throw err
      }
    },
    onSuccess: (result) => {
      if (result.action === 'merge_required') {
        setMergePrompt(result)
        setRelocateOpen(false)
        return
      }
      finishRelocate(result)
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const notifyCancelResult = (data: CancelSalesOrderResult) => {
    const ticketSummary =
      data.kitchenTickets.length === 0
        ? ''
        : data.kitchenTickets
            .map((t) => `${t.printerStationName} (${t.printerStationCode})`)
            .join(', ')
    notifications.show({
      title: data.orderVoided ? 'Pedido anulado' : 'Productos anulados',
      message:
        `${data.message ?? ''}${ticketSummary ? ` Comanda: ${ticketSummary}` : ''}`.trim() ||
        'Anulación registrada.',
      color: data.orderVoided ? 'orange' : 'teal',
    })
  }

  const cancelLinesMutation = useMutation({
    mutationFn: async (payload: {
      orderId: string
      lines: { lineId: string; quantity: number }[]
      reason: string
      reasonDetail?: string
      voidOrderIfEmpty: boolean
      printKitchen?: boolean
    }) => {
      const { data } = await api.post<CancelSalesOrderResult>(
        `/api/SalesOrders/${payload.orderId}/cancel-lines`,
        {
          lines: payload.lines,
          reason: payload.reason,
          reasonDetail: payload.reasonDetail,
          voidOrderIfEmpty: payload.voidOrderIfEmpty,
          printKitchen: payload.printKitchen,
        },
      )
      return data
    },
    onSuccess: (data) => {
      setCancelOpen(false)
      notifyCancelResult(data)
      void queryClient.invalidateQueries({ queryKey: ['tableService'] })
      if (data.orderVoided) {
        navigate('/service')
        return
      }
      syncOrder(data.order)
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const voidOrderMutation = useMutation({
    mutationFn: async (payload: {
      orderId: string
      reason: string
      reasonDetail?: string
      printKitchen?: boolean
    }) => {
      const { data } = await api.post<CancelSalesOrderResult>(
        `/api/SalesOrders/${payload.orderId}/void`,
        {
          reason: payload.reason,
          reasonDetail: payload.reasonDetail,
          printKitchen: payload.printKitchen,
        },
      )
      return data
    },
    onSuccess: (data) => {
      setCancelOpen(false)
      setReleaseOpen(false)
      setReleaseReason(null)
      setReleaseReasonDetail('')
      notifyCancelResult(data)
      void queryClient.invalidateQueries({ queryKey: ['tableService'] })
      navigate('/service')
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  void overlayTick
  const overlayAdds = [...overlayAddsRef.current.values()].filter((add) => add.quantity > 0)
  const addsInFlight = overlayAdds.length > 0

  const order = orderQuery.data
  const isDelivery = Boolean(order?.isDelivery)
  const tableCode = order?.diningTableCode ?? tableQuery.data?.code ?? null
  const hasOrder = Boolean(order)
  const canRelocate = canRelocateOrder && !isDelivery
  const displayLines = useMemo(
    () => mergeOptimisticDefaultAdds(order?.lines ?? [], overlayAdds),
    [order?.lines, overlayAdds],
  )
  const { pendingKitchen, sentToKitchen } = useMemo(
    () => splitOrderLines(displayLines),
    [displayLines],
  )
  const orderIsEmpty = pendingKitchen.length === 0 && sentToKitchen.length === 0
  const showCart = hasOrder || addsInFlight
  /** Admin-only: free Busy table stuck with an empty open order. */
  const canReleaseEmptyTable = isAdmin && hasOrder && orderIsEmpty && !addsInFlight
  const sentKitchenGrouped = useMemo(
    () => groupSentKitchenLines(sentToKitchen),
    [sentToKitchen],
  )
  const pendingKitchenQty = useMemo(() => {
    void qtyTick
    return pendingKitchen.reduce((sum, line) => sum + (pendingQtyByLineRef.current.get(line.id) ?? line.quantity), 0)
  }, [pendingKitchen, qtyTick])
  const sentKitchenQty = useMemo(() => sumLineQuantities(sentToKitchen), [sentToKitchen])
  const displayTotal = sumActiveLineTotals(displayLines)
  const canSendToKitchen = hasOrder && pendingKitchen.length > 0 && !addsInFlight
  const cancelBusy = cancelLinesMutation.isPending || voidOrderMutation.isPending
  const lineBusy =
    addsInFlight ||
    removeLineMutation.isPending ||
    confirmMutation.isPending ||
    relocateMutation.isPending ||
    cancelBusy
  const menuBusy =
    customizing !== null ||
    confirmMutation.isPending ||
    relocateMutation.isPending ||
    cancelBusy ||
    removeLineMutation.isPending

  const relocateTableOptions = useMemo(() => {
    const tables = tablesQuery.data ?? []
    return tables
      .filter((t) => t.tableId !== tableId && !t.isDeliverySlot)
      .map((t) => {
        const busy =
          Boolean(t.openOrderId) ||
          t.status === ETableStatus.Busy ||
          t.status === ETableStatus.Reserved
        const label = busy
          ? `${t.code} (ocupada${t.openOrderNumber ? ` · ${t.openOrderNumber}` : ''})`
          : `${t.code} (libre)`
        return { value: t.tableId, label }
      })
  }, [tablesQuery.data, tableId])

  const products = productsQuery.data ?? []
  const menuSearchQuery = menuSearch.trim().toLowerCase()
  const isMenuSearching = menuSearchQuery.length > 0

  const favoriteProducts = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]))
    return favoriteIds.map((id) => byId.get(id)).filter((p): p is ProductListItem => Boolean(p))
  }, [products, favoriteIds])

  const menuCategories = useMemo(() => {
    const byType = new Map<string, { type: ProductType; count: number }>()
    for (const p of products) {
      const existing = byType.get(p.productTypeId)
      if (existing) {
        existing.count += 1
        continue
      }
      byType.set(p.productTypeId, {
        type: {
          id: p.productTypeId,
          name: p.productTypeName,
          description: null,
          isActive: true,
        },
        count: 1,
      })
    }
    const catalog = [...byType.values()].sort((a, b) => a.type.name.localeCompare(b.type.name, 'es'))
    if (products.length === 0) return catalog
    return [
      {
        type: {
          id: FAVORITES_CATEGORY_ID,
          name: FAVORITES_CATEGORY_NAME,
          description: null,
          isActive: true,
        },
        count: favoriteProducts.length,
      },
      ...catalog,
    ]
  }, [products, favoriteProducts.length])

  useEffect(() => {
    if (productsQuery.isPending || favoritesQuery.isPending) return
    if (menuCategories.length === 0) {
      setSelectedProductTypeId(null)
      return
    }
    setSelectedProductTypeId((prev) => {
      if (prev && menuCategories.some((c) => c.type.id === prev)) return prev
      if (favoriteProducts.length > 0) return FAVORITES_CATEGORY_ID
      return menuCategories.find((c) => c.type.id !== FAVORITES_CATEGORY_ID)?.type.id ?? FAVORITES_CATEGORY_ID
    })
  }, [
    favoritesQuery.isPending,
    favoriteProducts.length,
    menuCategories,
    productsQuery.isPending,
  ])

  const searchResults = useMemo(() => {
    if (!isMenuSearching) return []
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(menuSearchQuery) ||
        p.productTypeName.toLowerCase().includes(menuSearchQuery),
    )
  }, [products, isMenuSearching, menuSearchQuery])

  const categoryProducts = useMemo(() => {
    if (!selectedProductTypeId) return []
    if (selectedProductTypeId === FAVORITES_CATEGORY_ID) return favoriteProducts
    return products.filter((p) => p.productTypeId === selectedProductTypeId)
  }, [favoriteProducts, products, selectedProductTypeId])

  const visibleProducts = isMenuSearching ? searchResults : categoryProducts
  const selectedCategory = menuCategories.find((c) => c.type.id === selectedProductTypeId) ?? null
  const selectedCategoryName = selectedCategory?.type.name ?? null
  const selectedCategoryCount = selectedCategory?.count ?? 0

  const filteredMenuCategories = useMemo(() => {
    const q = categoryPickerFilter.trim().toLowerCase()
    if (!q) return menuCategories
    return menuCategories.filter((c) => c.type.name.toLowerCase().includes(q))
  }, [menuCategories, categoryPickerFilter])

  const toggleFavorite = (product: ProductListItem) => {
    if (favoriteIdSet.has(product.id)) {
      removeFavoriteMutation.mutate(product.id)
      return
    }
    if (favoriteIds.length >= MAX_FAVORITE_PRODUCTS) {
      notifications.show({
        title: 'Límite de favoritos',
        message: `Máximo ${MAX_FAVORITE_PRODUCTS} favoritos. Quite uno para agregar otro.`,
        color: 'orange',
      })
      return
    }
    addFavoriteMutation.mutate(product.id)
  }

  const closeCategoryPicker = () => {
    setCategoryPickerOpen(false)
    setCategoryPickerFilter('')
  }

  const closeDock = () => {
    setCustomizing(null)
    setEditingLineId(null)
    setRecipeLines([])
    setBundleLines([])
    setExcludedIds(new Set())
    setLineNotes('')
    setLineQuantity(1)
  }

  const stockCheckRequestRef = useRef(0)
  const stockWarningSignatureRef = useRef<string | null>(null)

  useEffect(() => {
    if (pendingKitchen.length === 0) {
      stockWarningSignatureRef.current = null
      notifications.hide('salon-stock-warning')
      return
    }

    const requestId = ++stockCheckRequestRef.current
    const abort = new AbortController()
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { data } = await api.post<StockAvailabilityResult>(
            '/api/Inventory/check-availability',
            {
              lines: pendingKitchen.map((l) => ({
                productId: l.productId,
                quantity: l.quantity,
                excludedIngredientIds: l.excludedIngredients.map((e) => e.ingredientId),
              })),
            },
            { signal: abort.signal },
          )
          if (requestId !== stockCheckRequestRef.current) return

          if (!data.isAvailable) {
            const detail = data.shortages
              .map((s) => `${s.ingredientName}: faltan ${s.missing}`)
              .join(' · ')
            const message = `Puede agregar el producto, pero no habrá stock para enviar a cocina. ${detail}`
            const signature = data.shortages
              .map((s) => `${s.ingredientId}:${s.missing}`)
              .join('|')
            if (stockWarningSignatureRef.current === signature) return

            stockWarningSignatureRef.current = signature
            notifications.show({
              id: 'salon-stock-warning',
              title: 'Stock insuficiente',
              message,
              color: 'orange',
            })
          } else {
            stockWarningSignatureRef.current = null
            notifications.hide('salon-stock-warning')
          }
        } catch (err) {
          if (axios.isCancel(err) || abort.signal.aborted) return
        }
      })()
    }, 350)

    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [pendingKitchen])

  const openCustomize = async (
    product: PendingProduct,
    seed?: { quantity?: number; notes?: string | null; excludedIngredientIds?: string[] },
  ) => {
    setCustomizing(product)
    setLineNotes(seed?.notes ?? '')
    setExcludedIds(new Set(seed?.excludedIngredientIds ?? []))
    setLineQuantity(clampQuantity(seed?.quantity ?? 1))

    if (product.compositionType === EProductType.Resale) {
      setRecipeLines([])
      setBundleLines([])
      setRecipeLoading(false)
      return
    }

    if (product.compositionType === EProductType.Bundle) {
      setRecipeLines([])
      setRecipeLoading(true)
      try {
        const { data } = await api.get<ProductBundle>(`/api/Products/${product.id}/bundle`)
        setBundleLines(data.lines)
      } catch (err) {
        notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
        closeDock()
      } finally {
        setRecipeLoading(false)
      }
      return
    }

    setBundleLines([])
    setRecipeLoading(true)
    try {
      const { data } = await api.get<ProductRecipe>(`/api/Products/${product.id}/recipe`)
      setRecipeLines(data.lines)
    } catch (err) {
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' })
      closeDock()
    } finally {
      setRecipeLoading(false)
    }
  }

  const toggleIngredient = (ingredientId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      if (next.has(ingredientId)) next.delete(ingredientId)
      else next.add(ingredientId)
      return next
    })
  }

  const sameExclusions = (a: string[], b: string[]) => {
    if (a.length !== b.length) return false
    const left = [...a].sort()
    const right = [...b].sort()
    return left.every((id, i) => id === right[i])
  }

  const confirmAddLine = async () => {
    if (!customizing) return
    const line: AddSalesOrderLinePayload = {
      productId: customizing.id,
      quantity: clampQuantity(lineQuantity),
      notes: lineNotes.trim() || null,
      excludedIngredientIds: [...excludedIds],
    }
    const editingId = editingLineId
    addQueueRef.current = addQueueRef.current.then(async () => {
      try {
        let currentOrder = queryClient.getQueryData<SalesOrder>(['salesOrder', 'table', tableId])
        if (!currentOrder) currentOrder = await startMutation.mutateAsync()

        if (editingId) {
          const existing = splitOrderLines(currentOrder.lines).pendingKitchen.find(
            (l) => l.id === editingId,
          )
          if (!existing) {
            closeDock()
            return
          }
          const notesUnchanged = (existing.notes ?? null) === line.notes
          const exclusionsUnchanged = sameExclusions(
            existing.excludedIngredients.map((e) => e.ingredientId),
            line.excludedIngredientIds,
          )
          if (notesUnchanged && exclusionsUnchanged) {
            if (line.quantity !== existing.quantity) {
              const seq = (qtySeqByLineRef.current.get(existing.id) ?? 0) + 1
              qtySeqByLineRef.current.set(existing.id, seq)
              await updateLineMutation.mutateAsync({
                orderId: currentOrder.id,
                lineId: existing.id,
                quantity: line.quantity,
                seq,
              })
            }
            closeDock()
            return
          }
          await addLineMutation.mutateAsync({ orderId: currentOrder.id, ...line })
          await removeLineMutation.mutateAsync({
            orderId: currentOrder.id,
            lineId: existing.id,
          })
          return
        }

        await addLineMutation.mutateAsync({ orderId: currentOrder.id, ...line })
      } catch {
        /* mutations handle errors */
      }
    })
    await addQueueRef.current
  }

  const isBundleProduct = customizing?.compositionType === EProductType.Bundle
  const showIngredientCustomization = customizing?.compositionType === EProductType.Prepared
  const showResaleNotes = customizing?.compositionType === EProductType.Resale
  const customizeSaving =
    startMutation.isPending ||
    addLineMutation.isPending ||
    (Boolean(editingLineId) && (updateLineMutation.isPending || removeLineMutation.isPending))

  const toPendingProduct = (product: ProductListItem): PendingProduct => ({
    id: product.id,
    name: product.name,
    unitPrice: product.unitPrice,
    compositionType: product.compositionType,
  })

  const handleAddProduct = (product: ProductListItem) => {
    const displayedQty =
      pendingKitchen.find(
        (line) =>
          line.productId === product.id &&
          !(line.notes ?? '').trim() &&
          line.excludedIngredients.length === 0,
      )?.quantity ?? 0
    if (displayedQty >= MAX_LINE_QUANTITY) return

    incrementOverlayAdd(product)
    addQueueRef.current = addQueueRef.current.then(async () => {
      try {
        let currentOrder = queryClient.getQueryData<SalesOrder>(['salesOrder', 'table', tableId])
        if (!currentOrder) currentOrder = await startMutation.mutateAsync()
        await addLineMutation.mutateAsync({
          orderId: currentOrder.id,
          productId: product.id,
          quantity: 1,
          notes: null,
          excludedIngredientIds: [],
          silent: true,
        })
      } catch {
        consumeOverlayAdd(product.id, 1, true)
      }
    })
  }

  const handleBarcodeCode = async (code: string) => {
    try {
      const { data } = await api.get<ProductListItem>(
        `/api/Products/by-barcode/${encodeURIComponent(code)}`,
      )
      handleAddProduct(data)
      notifications.show({
        title: data.name,
        message: '+1 al pedido',
        color: 'teal',
        autoClose: 1200,
      })
    } catch (err) {
      notifications.show({
        title: 'Código no encontrado',
        message: `${getApiErrorMessage(err)} (leído: ${code}). Genere el código, pulse Guardar en Productos y vuelva a imprimir.`,
        color: 'orange',
      })
    }
  }

  const handleCustomizeProduct = async (product: ProductListItem) => {
    setEditingLineId(null)
    try {
      if (!queryClient.getQueryData(['salesOrder', 'table', tableId])) {
        await startMutation.mutateAsync()
      }
      await openCustomize(toPendingProduct(product))
    } catch {
      /* mutations handle errors */
    }
  }

  const handleEditPendingLine = (line: SalesOrderLine) => {
    if (isDefaultPendingLineSaving(line, overlayAdds)) return
    setEditingLineId(line.id)
    void openCustomize(
      {
        id: line.productId,
        name: line.productName,
        unitPrice: line.unitPrice,
        compositionType: line.compositionType,
      },
      {
        quantity: line.quantity,
        notes: line.notes,
        excludedIngredientIds: line.excludedIngredients.map((e) => e.ingredientId),
      },
    )
  }

  const handleCreateOrder = () => {
    if (!order || pendingKitchen.length === 0 || addsInFlight) return
    if (kitchenPrintMode === KitchenTicketPrintMode.Ask) {
      setPrintAskOpen(true)
      return
    }
    confirmMutation.mutate({
      orderId: order.id,
      printKitchen: kitchenPrintMode !== KitchenTicketPrintMode.Never,
    })
  }

  const displayLineQuantity = (line: SalesOrderLine) => {
    void qtyTick
    return pendingQtyByLineRef.current.get(line.id) ?? line.quantity
  }

  const clearQtyDebounce = (lineId: string) => {
    const timer = qtyDebounceByLineRef.current.get(lineId)
    if (timer) {
      clearTimeout(timer)
      qtyDebounceByLineRef.current.delete(lineId)
    }
  }

  const commitPendingQuantity = (lineId: string) => {
    if (!order) return
    const qty = pendingQtyByLineRef.current.get(lineId)
    if (qty == null) return
    const line = pendingKitchen.find((l) => l.id === lineId)
    if (line && line.quantity === qty) {
      pendingQtyByLineRef.current.delete(lineId)
      setQtyTick((tick) => tick + 1)
      return
    }
    const seq = (qtySeqByLineRef.current.get(lineId) ?? 0) + 1
    qtySeqByLineRef.current.set(lineId, seq)
    updateLineMutation.mutate({ orderId: order.id, lineId, quantity: qty, seq })
  }

  const changePendingQuantity = (lineId: string, delta: number) => {
    if (!order) return
    const line = pendingKitchen.find((l) => l.id === lineId)
    if (!line) return
    const current = displayLineQuantity(line)
    const nextQty = clampQuantity(current + delta)
    if (nextQty === current) return
    pendingQtyByLineRef.current.set(lineId, nextQty)
    setQtyTick((tick) => tick + 1)
    clearQtyDebounce(lineId)
    const timer = setTimeout(() => {
      qtyDebounceByLineRef.current.delete(lineId)
      commitPendingQuantity(lineId)
    }, QTY_DEBOUNCE_MS)
    qtyDebounceByLineRef.current.set(lineId, timer)
  }

  const applyTypedQuantity = (lineId: string, quantity: number) => {
    if (!order) return
    const nextQty = clampQuantity(quantity)
    pendingQtyByLineRef.current.set(lineId, nextQty)
    setQtyTick((tick) => tick + 1)
    clearQtyDebounce(lineId)
    commitPendingQuantity(lineId)
    setQtyEditor(null)
  }

  useEffect(() => {
    const timers = qtyDebounceByLineRef
    return () => {
      for (const timer of timers.current.values()) clearTimeout(timer)
    }
  }, [])

  const categoryList = (
    <ScrollArea flex={1} offsetScrollbars>
      <Stack gap={6} className="menu-category-drawer__list-inner">
        {filteredMenuCategories.length === 0 ? (
          <Text size="sm" c="dimmed" ta="center" py="md">
            No hay categorías que coincidan.
          </Text>
        ) : (
          filteredMenuCategories.map(({ type, count }) => {
            const selected = type.id === selectedProductTypeId
            return (
              <UnstyledButton
                key={type.id}
                className={`menu-category-option${selected ? ' menu-category-option--active' : ''}`}
                onClick={() => {
                  setSelectedProductTypeId(type.id)
                  closeCategoryPicker()
                }}
              >
                <Group gap={6} wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                  {type.id === FAVORITES_CATEGORY_ID ? (
                    <IconStarFilled size={14} color="var(--mantine-color-yellow-6)" aria-hidden />
                  ) : null}
                  <Text fw={600} size="sm" lineClamp={2} style={{ flex: 1, minWidth: 0 }}>
                    {type.name}
                  </Text>
                </Group>
                <Badge size="sm" variant={selected ? 'filled' : 'light'} color="teal">
                  {count}
                </Badge>
                {selected ? <IconCheck size={18} stroke={2.4} aria-hidden /> : null}
              </UnstyledButton>
            )
          })
        )}
      </Stack>
    </ScrollArea>
  )

  const categoryCombo = (
    <UnstyledButton
      className="menu-category-picker"
      onClick={() => setCategoryPickerOpen(true)}
      aria-label="Elegir categoría del menú"
    >
      <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
        <Text size="xs" c="dimmed" fw={600}>
          Categoría
        </Text>
        <Text size="sm" fw={700} lineClamp={1}>
          {isMenuSearching ? 'Búsqueda en todo el menú' : (selectedCategoryName ?? 'Elegir categoría')}
          {!isMenuSearching && selectedCategoryCount > 0 ? ` · ${selectedCategoryCount}` : ''}
        </Text>
      </Stack>
      <IconChevronDown size={18} stroke={2} />
    </UnstyledButton>
  )

  const menuGrid = (
    <ScrollArea flex={1} offsetScrollbars>
      {productsQuery.isLoading ? (
        <Loader size="sm" />
      ) : productsQuery.isError ? (
        <Text size="sm" c="red" ta="center" py="md">
          No se pudo cargar el menú. Verifique su sesión o contacte al administrador.
        </Text>
      ) : products.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">
          No hay productos activos en la carta.
        </Text>
      ) : visibleProducts.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">
          {isMenuSearching
            ? 'No hay productos que coincidan con la búsqueda.'
            : selectedProductTypeId === FAVORITES_CATEGORY_ID
              ? 'Marque hasta 10 productos con la estrella. Siguen en su categoría original.'
              : 'No hay productos en esta categoría.'}
        </Text>
      ) : (
        <SimpleGrid
          cols={{ base: 2, sm: 2, md: 3 }}
          spacing="xs"
          pb="md"
          className="menu-product-grid"
          key={isMenuSearching ? 'search' : selectedProductTypeId ?? 'empty'}
        >
          {visibleProducts.map((product) => (
            <MenuProductCard
              key={product.id}
              product={product}
              showCategory={isMenuSearching || selectedProductTypeId === FAVORITES_CATEGORY_ID}
              disabled={menuBusy}
              isFavorite={favoriteIdSet.has(product.id)}
              onAdd={handleAddProduct}
              onCustomize={(p) => void handleCustomizeProduct(p)}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </SimpleGrid>
      )}
    </ScrollArea>
  )

  const cartBody = (
    <>
      <Group gap="xs" wrap="wrap">
        <Text fw={700} size="sm">
          Pedido
        </Text>
        {sentKitchenQty > 0 && (
          <Badge variant="light" color="teal" size="sm">
            {sentKitchenQty} en cocina
          </Badge>
        )}
        {pendingKitchenQty > 0 && (
          <Badge variant="light" color="orange" size="sm">
            {pendingKitchenQty} sin cocina
          </Badge>
        )}
      </Group>
      <ScrollArea flex={1} offsetScrollbars>
        {!showCart && (
          <Text size="sm" c="dimmed" py="xl" ta="center">
            Sin productos aún
          </Text>
        )}
        {showCart && (
          <Stack gap="md">
            {pendingKitchen.length > 0 && (
              <Stack gap="xs">
                <Text size="xs" fw={700} tt="uppercase" c="orange">
                  Pendiente envío a cocina
                </Text>
                {pendingKitchen.map((line) => {
                  const qty = displayLineQuantity(line)
                  return (
                  <Card
                    key={line.id}
                    padding="sm"
                    radius="md"
                    withBorder
                    style={{ borderColor: 'var(--mantine-color-orange-4)' }}
                  >
                    <Stack gap={6}>
                      <Text size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>
                        {line.productName}
                      </Text>
                      {line.excludedIngredients.length > 0 && (
                        <Text size="xs" c="red">
                          Sin:{' '}
                          {line.excludedIngredients.map((e) => e.ingredientName).join(', ')}
                        </Text>
                      )}
                      {line.notes && (
                        <Text size="xs" c="dimmed" fs="italic">
                          {line.notes}
                        </Text>
                      )}
                      <Group gap="xs" wrap="wrap">
                        <UnstyledButton
                          aria-label={`Cantidad ${qty}. Tocar para escribir`}
                          disabled={lineBusy || isDefaultPendingLineSaving(line, overlayAdds)}
                          onClick={() =>
                            setQtyEditor({
                              lineId: line.id,
                              productName: line.productName,
                              quantity: qty,
                            })
                          }
                          style={{ borderRadius: 999 }}
                        >
                          <Badge size="lg" variant="filled" color="orange" circle>
                            {qty}
                          </Badge>
                        </UnstyledButton>
                        <KitchenLineStatusBadge line={line} size="sm" />
                      </Group>
                      <Group gap={4} wrap="wrap" justify="flex-end">
                        <ActionIcon
                          variant="light"
                          color="gray"
                          size="md"
                          aria-label="Personalizar"
                          disabled={lineBusy || isDefaultPendingLineSaving(line, overlayAdds)}
                          onClick={() => handleEditPendingLine(line)}
                        >
                          <IconPencil size={16} stroke={2} />
                        </ActionIcon>
                        <ActionIcon
                          variant="light"
                          color="orange"
                          size="md"
                          aria-label="Menos"
                          disabled={qty <= 1 || lineBusy}
                          onClick={() => changePendingQuantity(line.id, -1)}
                        >
                          −
                        </ActionIcon>
                        <Text size="sm" fw={600} miw={56} ta="right">
                          {formatMoney(qty * line.unitPrice)}
                        </Text>
                        <ActionIcon
                          variant="light"
                          color="orange"
                          size="md"
                          aria-label="Más"
                          disabled={qty >= MAX_LINE_QUANTITY || lineBusy}
                          onClick={() => changePendingQuantity(line.id, 1)}
                        >
                          +
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          size="md"
                          aria-label="Quitar"
                          disabled={lineBusy}
                          onClick={() => {
                            if (!order) return
                            removeLineMutation.mutate({
                              orderId: order.id,
                              lineId: line.id,
                            })
                          }}
                        >
                          ×
                        </ActionIcon>
                      </Group>
                    </Stack>
                  </Card>
                  )
                })}
              </Stack>
            )}
            {sentKitchenGrouped.length > 0 && (
              <Stack gap="xs">
                <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                  Ya enviados a cocina
                </Text>
                {sentKitchenGrouped.map((group) => (
                  <Card key={group.key} padding="sm" radius="md" withBorder>
                    <Stack gap={6}>
                      <Text size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>
                        {group.productName}
                      </Text>
                      {group.excludedIngredients.length > 0 && (
                        <Text size="xs" c="red">
                          Sin:{' '}
                          {group.excludedIngredients.map((e) => e.ingredientName).join(', ')}
                        </Text>
                      )}
                      {group.notes && (
                        <Text size="xs" c="dimmed" fs="italic">
                          {group.notes}
                        </Text>
                      )}
                      <Group gap="xs" wrap="wrap" justify="space-between">
                        <Group gap="xs" wrap="wrap">
                          <Badge size="lg" variant="filled" circle>
                            {group.quantity}
                          </Badge>
                          <KitchenLineStatusBadge line={group.representative} size="sm" />
                        </Group>
                        <Text size="sm" fw={600} style={{ flexShrink: 0 }}>
                          {formatMoney(group.lineTotal)}
                        </Text>
                      </Group>
                    </Stack>
                  </Card>
                ))}
              </Stack>
            )}
            {orderIsEmpty && (
              <Stack gap="sm" py="xl" align="center">
                <Text size="sm" c="dimmed" ta="center">
                  Sin productos aún
                </Text>
                {canReleaseEmptyTable ? (
                  <Text size="xs" c="dimmed" ta="center" maw={280}>
                    Si el cliente se retiró, use{' '}
                    <strong>{isDelivery ? 'Liberar domicilio' : 'Liberar mesa'}</strong> para
                    {isDelivery ? ' cerrar este pedido vacío.' : ' dejar la mesa disponible.'}
                  </Text>
                ) : (
                  <Text size="xs" c="dimmed" ta="center" maw={280}>
                    Pedido vacío: pida a un administrador que libere la mesa si el cliente se
                    retiró.
                  </Text>
                )}
              </Stack>
            )}
          </Stack>
        )}
      </ScrollArea>
      {hasOrder && (
        <Button
          color="orange"
          size="md"
          fullWidth
          loading={confirmMutation.isPending}
          disabled={!canSendToKitchen || lineBusy}
          onClick={handleCreateOrder}
        >
          Crear pedido
          {pendingKitchenQty > 0 ? ` (${pendingKitchenQty})` : ''}
        </Button>
      )}
    </>
  )

  if (!tableId) {
    return <Text>Mesa no válida.</Text>
  }

  return (
    <Stack gap="md" className="table-order-page">
      <Group justify="space-between" wrap="wrap" align="flex-start" className="table-order-header">
        <Stack gap={4} style={{ minWidth: 0, flex: '1 1 auto' }}>
          <Text component={Link} to="/service" size="sm" c="teal">
            ← Pedidos
          </Text>
          <Title order={2} className="table-order-title">
            {isDelivery
              ? `Domicilio${order?.deliveryCustomerName ? ` · ${order.deliveryCustomerName}` : ''}`
              : `Mesa ${tableCode ?? '…'}`}
          </Title>
          {isDelivery && order?.deliveryAddress ? (
            <Text size="sm" c="dimmed" lineClamp={2}>
              {order.deliveryAddress}
              {order.deliveryPhone ? ` · ${order.deliveryPhone}` : ''}
            </Text>
          ) : null}
        </Stack>
        <Stack gap="xs" align="flex-end" className="table-order-header-meta">
          <Title order={3} c="teal" className="table-order-total">
            {formatMoney(displayTotal)}
          </Title>
          {!order && !addsInFlight && (
            <Button
              loading={startMutation.isPending}
              onClick={() => startMutation.mutate()}
              size="md"
            >
              Iniciar pedido
            </Button>
          )}
          {hasOrder && (
            <Group gap="xs" justify="flex-end" className="table-order-actions">
              {canReleaseEmptyTable && (
                <Button
                  variant="filled"
                  color="teal"
                  size="md"
                  disabled={lineBusy}
                  onClick={() => {
                    setReleaseReason('guest_cancelled')
                    setReleaseReasonDetail('')
                    setReleaseOpen(true)
                  }}
                >
                  {isDelivery ? 'Liberar domicilio' : 'Liberar mesa'}
                </Button>
              )}
              {canCancelOrder && (
                <Button
                  variant="light"
                  color="red"
                  size="md"
                  disabled={lineBusy || orderIsEmpty}
                  onClick={() => setCancelOpen(true)}
                >
                  Anular
                </Button>
              )}
              {canRelocate && (
                <Button
                  variant="light"
                  size="md"
                  disabled={lineBusy}
                  onClick={() => {
                    setTargetTableId(null)
                    setRelocateOpen(true)
                  }}
                >
                  Cambiar mesa
                </Button>
              )}
              <Button
                color="orange"
                size="md"
                loading={confirmMutation.isPending}
                disabled={!canSendToKitchen || lineBusy}
                onClick={handleCreateOrder}
              >
                Crear pedido
                {pendingKitchenQty > 0 ? ` (${pendingKitchenQty})` : ''}
              </Button>
            </Group>
          )}
        </Stack>
      </Group>

      <CancelOrderModal
        opened={cancelOpen}
        onClose={() => setCancelOpen(false)}
        lines={order?.lines ?? []}
        loading={cancelBusy}
        askPrint={kitchenPrintMode === KitchenTicketPrintMode.Ask}
        onCancelLines={(payload) => {
          if (!order) return
          cancelLinesMutation.mutate({ orderId: order.id, ...payload })
        }}
        onVoidOrder={(payload) => {
          if (!order) return
          voidOrderMutation.mutate({ orderId: order.id, ...payload })
        }}
      />

      <QuantityKeypadModal
        opened={qtyEditor !== null}
        productName={qtyEditor?.productName ?? ''}
        currentQuantity={qtyEditor?.quantity ?? 1}
        onClose={() => setQtyEditor(null)}
        onConfirm={(quantity) => {
          if (!qtyEditor) return
          applyTypedQuantity(qtyEditor.lineId, quantity)
        }}
      />

      <Modal
        opened={printAskOpen}
        onClose={() => {
          if (confirmMutation.isPending) return
          setPrintAskOpen(false)
        }}
        title="¿Imprimir comanda?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            El pedido se enviará igual. Elija si desea generar e imprimir la comanda de cocina.
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              disabled={confirmMutation.isPending}
              onClick={() => setPrintAskOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="light"
              loading={confirmMutation.isPending}
              onClick={() => {
                if (!order) return
                confirmMutation.mutate({ orderId: order.id, printKitchen: false })
              }}
            >
              No imprimir
            </Button>
            <Button
              color="orange"
              loading={confirmMutation.isPending}
              onClick={() => {
                if (!order) return
                confirmMutation.mutate({ orderId: order.id, printKitchen: true })
              }}
            >
              Imprimir
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={releaseOpen}
        onClose={() => {
          if (voidOrderMutation.isPending) return
          setReleaseOpen(false)
          setReleaseReason(null)
          setReleaseReasonDetail('')
        }}
        title={isDelivery ? 'Liberar domicilio' : 'Liberar mesa'}
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {isDelivery
              ? 'No hay productos en el pedido. Se cerrará el domicilio vacío. Solo un administrador puede realizar esta acción.'
              : 'No hay productos en el pedido. Se cerrará el pedido vacío y la mesa quedará disponible. Solo un administrador puede realizar esta acción.'}
          </Text>
          <Select
            label="Motivo"
            placeholder="Seleccione un motivo"
            data={[...CANCEL_REASON_OPTIONS]}
            value={releaseReason}
            onChange={setReleaseReason}
            required
          />
          {releaseReason === 'other' && (
            <TextInput
              label="Detalle del motivo"
              value={releaseReasonDetail}
              onChange={(e) => setReleaseReasonDetail(e.currentTarget.value)}
              required
            />
          )}
          <Group justify="flex-end">
            <Button
              variant="default"
              disabled={voidOrderMutation.isPending}
              onClick={() => {
                setReleaseOpen(false)
                setReleaseReason(null)
                setReleaseReasonDetail('')
              }}
            >
              Cancelar
            </Button>
            <Button
              color="teal"
              loading={voidOrderMutation.isPending}
              disabled={
                !releaseReason ||
                (releaseReason === 'other' && releaseReasonDetail.trim().length === 0)
              }
              onClick={() => {
                if (!order || !releaseReason) return
                voidOrderMutation.mutate({
                  orderId: order.id,
                  reason: releaseReason,
                  reasonDetail:
                    releaseReason === 'other' ? releaseReasonDetail.trim() : undefined,
                })
              }}
            >
              {isDelivery ? 'Liberar domicilio' : 'Liberar mesa'}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={relocateOpen}
        onClose={() => {
          if (relocateMutation.isPending) return
          setRelocateOpen(false)
          setTargetTableId(null)
        }}
        title="Cambiar mesa"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            Seleccione la mesa de destino. Si está ocupada, se le pedirá confirmar la fusión de
            pedidos.
          </Text>
          <Select
            label="Mesa destino"
            placeholder="Elija una mesa"
            data={relocateTableOptions}
            value={targetTableId}
            onChange={setTargetTableId}
            searchable
            nothingFoundMessage="No hay mesas"
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRelocateOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={relocateMutation.isPending}
              disabled={!order || !targetTableId}
              onClick={() => {
                if (!order || !targetTableId) return
                relocateMutation.mutate({
                  orderId: order.id,
                  targetTableId,
                  mergeIfTargetBusy: null,
                })
              }}
            >
              Continuar
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={Boolean(mergePrompt)}
        onClose={() => {
          if (relocateMutation.isPending) return
          setMergePrompt(null)
        }}
        title="Fusionar pedidos"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {mergePrompt?.message ??
              'La mesa de destino tiene un pedido abierto. ¿Desea fusionar los pedidos?'}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              disabled={relocateMutation.isPending}
              onClick={() => {
                if (!order || !mergePrompt?.targetTableId) {
                  setMergePrompt(null)
                  return
                }
                relocateMutation.mutate({
                  orderId: order.id,
                  targetTableId: mergePrompt.targetTableId,
                  mergeIfTargetBusy: false,
                })
              }}
            >
              No
            </Button>
            <Button
              color="teal"
              loading={relocateMutation.isPending}
              onClick={() => {
                if (!order || !mergePrompt?.targetTableId) return
                relocateMutation.mutate({
                  orderId: order.id,
                  targetTableId: mergePrompt.targetTableId,
                  mergeIfTargetBusy: true,
                })
              }}
            >
              Sí, fusionar
            </Button>
          </Group>
        </Stack>
      </Modal>

      {!order && !orderQuery.isLoading && !startMutation.isPending && (
        <Card withBorder padding="lg" radius="md" bg="var(--mantine-color-teal-light)">
          <Text size="sm" ta="center">
            Pulse <strong>Iniciar pedido</strong> para comenzar a agregar productos.
          </Text>
        </Card>
      )}
      {hasOrder && (
        <Text size="xs" c="dimmed" ta="center" className="table-order-hint">
          Los productos se guardan al agregarlos. Use <strong>Crear pedido</strong> para el ticket
          de cocina de lo marcado como <strong>Sin cocina</strong>.
        </Text>
      )}

      <div className="table-order-layout">
        <Card withBorder padding="sm" radius="md" className="table-order-categories">
          <Stack gap="sm" h="100%">
            <Text size="sm" fw={700}>
              Categorías
            </Text>
            {menuCategories.length > 6 && (
              <input
                className="table-order-search"
                placeholder="Buscar categoría…"
                value={categoryPickerFilter}
                onChange={(e) => setCategoryPickerFilter(e.currentTarget.value)}
              />
            )}
            {categoryList}
          </Stack>
        </Card>
        <Card withBorder padding="md" radius="md" className="table-order-menu">
          <Stack gap="sm" h="100%">
            <div className="table-order-combo">{categoryCombo}</div>
            {settingsQuery.data?.barcodesEnabled !== false ? (
              <BarcodeCapture
                codeFormat={settingsQuery.data?.productCodeFormat === 1 ? 'qr' : 'barcode'}
                disabled={menuBusy}
                onCode={(code) => {
                  void handleBarcodeCode(code)
                }}
              />
            ) : null}
            <input
              className="table-order-search"
              placeholder="Buscar en el menú…"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.currentTarget.value)}
            />
            {menuGrid}
          </Stack>
        </Card>
        <Card withBorder padding="md" radius="md" className="table-order-cart">
          <Stack gap="sm" h="100%">
            {cartBody}
          </Stack>
        </Card>
      </div>

      <Drawer
        opened={categoryPickerOpen}
        onClose={closeCategoryPicker}
        position="bottom"
        size="auto"
        title="Categoría del menú"
        padding="md"
        classNames={{
          content: 'menu-category-drawer',
          body: 'menu-category-drawer__body',
          header: 'menu-category-drawer__header',
        }}
      >
        <Stack gap="sm" className="menu-category-drawer__stack">
          {menuCategories.length > 6 && (
            <input
              className="table-order-search menu-category-drawer__search"
              placeholder="Buscar categoría…"
              value={categoryPickerFilter}
              onChange={(e) => setCategoryPickerFilter(e.currentTarget.value)}
              autoFocus
            />
          )}
          <ScrollArea.Autosize
            className="menu-category-drawer__list"
            mah="var(--menu-category-list-max)"
            offsetScrollbars
            type="scroll"
            scrollbarSize={8}
          >
            <Stack gap={6} className="menu-category-drawer__list-inner">
              {filteredMenuCategories.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="md">
                  No hay categorías que coincidan.
                </Text>
              ) : (
                filteredMenuCategories.map(({ type, count }) => {
                  const selected = type.id === selectedProductTypeId
                  return (
                    <UnstyledButton
                      key={type.id}
                      className={`menu-category-option${selected ? ' menu-category-option--active' : ''}`}
                      onClick={() => {
                        setSelectedProductTypeId(type.id)
                        closeCategoryPicker()
                      }}
                    >
                      <Group gap={8} wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                        {type.id === FAVORITES_CATEGORY_ID ? (
                          <IconStarFilled size={16} color="var(--mantine-color-yellow-6)" aria-hidden />
                        ) : null}
                        <Text fw={600} size="md" lineClamp={1} style={{ flex: 1, minWidth: 0 }}>
                          {type.name}
                        </Text>
                      </Group>
                      <Badge
                        size="sm"
                        variant={selected ? 'filled' : 'light'}
                        color="teal"
                      >
                        {count}
                      </Badge>
                      {selected ? <IconCheck size={18} stroke={2.4} aria-hidden /> : null}
                    </UnstyledButton>
                  )
                })
              )}
            </Stack>
          </ScrollArea.Autosize>
        </Stack>
      </Drawer>

      <Drawer
        opened={customizing !== null}
        onClose={closeDock}
        position="bottom"
        size={showIngredientCustomization && recipeLines.length > 0 ? '55%' : 'auto'}
        styles={
          showIngredientCustomization && recipeLines.length > 0
            ? undefined
            : {
                content: { height: 'auto', maxHeight: '85dvh' },
              }
        }
        title={customizing ? customizing.name : ''}
        padding="md"
      >
        {recipeLoading ? (
          <Loader />
        ) : (
          <Stack gap="md">
            <LineQuantityPicker value={lineQuantity} onChange={setLineQuantity} />
            <Stack gap="sm" hiddenFrom="sm">
              <Button variant="default" fullWidth onClick={closeDock}>
                Cancelar
              </Button>
              <Button
                onClick={() => void confirmAddLine()}
                size="md"
                fullWidth
                loading={customizeSaving}
              >
                {editingLineId ? 'Guardar' : 'Agregar'} ·{' '}
                {customizing ? formatMoney(customizing.unitPrice * lineQuantity) : ''}
              </Button>
            </Stack>
            <Group justify="space-between" grow visibleFrom="sm">
              <Button variant="default" onClick={closeDock}>
                Cancelar
              </Button>
              <Button
                onClick={() => void confirmAddLine()}
                size="md"
                loading={customizeSaving}
              >
                {editingLineId ? 'Guardar' : 'Agregar'} ·{' '}
                {customizing ? formatMoney(customizing.unitPrice * lineQuantity) : ''}
              </Button>
            </Group>
            {showResaleNotes && (
              <Textarea
                label="Notas para cocina"
                placeholder="Ej. bien fría, con limón…"
                minRows={2}
                maxLength={500}
                value={lineNotes}
                onChange={(e) => setLineNotes(e.currentTarget.value)}
              />
            )}
            {!showIngredientCustomization && isBundleProduct && bundleLines.length > 0 && (
              <>
                <Divider label="Incluye" labelPosition="center" />
                <Stack gap="xs">
                  {bundleLines.map((line) => (
                    <Card key={line.id} padding="xs" radius="sm" withBorder>
                      <Group justify="space-between">
                        <Text size="sm">{line.componentProductName}</Text>
                        <Text size="sm" c="dimmed">
                          × {line.quantity}
                        </Text>
                      </Group>
                    </Card>
                  ))}
                </Stack>
              </>
            )}
            {showIngredientCustomization && (
              <>
                {recipeLines.length > 0 ? (
                  <>
                    <Divider label="Opcional" labelPosition="center" />
                    <Text size="sm" c="dimmed">
                      Desmarque lo que el cliente <strong>no</strong> quiere en el plato.
                    </Text>
                    <ScrollArea h={160} offsetScrollbars>
                      <Stack gap="xs">
                        {recipeLines.map((line) => {
                          const checked = !excludedIds.has(line.ingredientId)
                          return (
                            <Card
                              key={line.ingredientId}
                              padding="xs"
                              radius="sm"
                              withBorder
                              style={{ cursor: 'pointer' }}
                              onClick={() => toggleIngredient(line.ingredientId)}
                            >
                              <Group justify="space-between">
                                <Group gap="sm">
                                  <ActionIcon
                                    variant={checked ? 'filled' : 'outline'}
                                    color={checked ? 'teal' : 'gray'}
                                    size="md"
                                    radius="xl"
                                    aria-label={checked ? 'Incluido' : 'Sin este ingrediente'}
                                  >
                                    {checked ? '✓' : '—'}
                                  </ActionIcon>
                                  <Text size="sm">{line.ingredientName}</Text>
                                </Group>
                              </Group>
                            </Card>
                          )
                        })}
                      </Stack>
                    </ScrollArea>
                  </>
                ) : (
                  <Text size="sm" c="dimmed">
                    Este producto no tiene receta configurada.
                  </Text>
                )}
                <Textarea
                  label="Notas para cocina"
                  placeholder="Ej. sin salsas, queso extra…"
                  minRows={2}
                  maxLength={500}
                  value={lineNotes}
                  onChange={(e) => setLineNotes(e.currentTarget.value)}
                />
              </>
            )}
          </Stack>
        )}
      </Drawer>
    </Stack>
  )
}
