import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  MultiSelect,
  NumberInput,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  Customer,
  LunchTicketBalance,
  ProductListItem,
  ProductType,
  SellTiqueteraPackResult,
  TiqueteraConfig,
  TiqueteraPack,
} from '../../../api/types'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { EPaymentMethod, PAYMENT_METHODS } from '../../../lib/enums'
import { formatMoney } from '../../../lib/money'
import { FeatureCodes } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

type Tab = 'sell' | 'lookup' | 'config'

const SELL_PAYMENT_METHODS = PAYMENT_METHODS.filter(
  (m) => m.value !== String(EPaymentMethod.Tiquetera),
)

export function TiqueterasPage() {
  const canConfigure = useAuthStore((s) => s.hasPermission(FeatureCodes.catalogProducts))
  const canSell = useAuthStore((s) => s.hasPermission(FeatureCodes.paymentsCheckout))
  const canLookup = canSell || canConfigure
  const [tab, setTab] = useState<Tab>(canSell ? 'sell' : canLookup ? 'lookup' : 'config')

  const configQuery = useQuery({
    queryKey: ['tiqueterasConfig'],
    queryFn: async () => {
      const { data } = await api.get<TiqueteraConfig>('/api/tiqueteras')
      return data
    },
  })

  const activePacks = useMemo(
    () => (configQuery.data?.packs ?? []).filter((p) => p.isActive),
    [configQuery.data?.packs],
  )

  const tabData = [
    ...(canSell ? [{ value: 'sell', label: 'Vender' }] : []),
    ...(canLookup ? [{ value: 'lookup', label: 'Consultar' }] : []),
    ...(canConfigure ? [{ value: 'config', label: 'Configurar' }] : []),
  ]

  return (
    <Stack gap="lg">
      <PageHeader
        title="Tiqueteras"
        description="Vende paquetes, consulta el estado de un cliente y configura cupos / almuerzo."
      />

      {tabData.length > 1 && (
        <SegmentedControl
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          data={tabData}
          w={{ base: '100%', sm: Math.min(480, 160 * tabData.length) }}
        />
      )}

      {tab === 'sell' && canSell ? (
        <SellPackPanel packs={activePacks} packsLoading={configQuery.isLoading} />
      ) : null}

      {tab === 'lookup' && canLookup ? <LookupPanel /> : null}

      {tab === 'config' && canConfigure ? (
        <ConfigPanel config={configQuery.data} isLoading={configQuery.isLoading} />
      ) : null}
    </Stack>
  )
}

function LookupPanel() {
  const [customerId, setCustomerId] = useState<string | null>(null)

  const customersQuery = useQuery({
    queryKey: ['customers', 'tiquetera-lookup'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Customer>>(
        buildListUrl('/api/Customers', { ...optionsListQuery('name'), pageSize: 300 }),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  const customerOptions = useMemo(
    () =>
      customersQuery.data?.map((c) => ({
        value: c.id,
        label: c.taxId ? `${c.name} · ${c.taxId}` : c.name,
      })) ?? [],
    [customersQuery.data],
  )

  const balanceQuery = useQuery({
    queryKey: ['lunchTickets', 'lookup', customerId],
    enabled: !!customerId,
    queryFn: async () => {
      const { data } = await api.get<LunchTicketBalance>(`/api/Bills/lunch-tickets/${customerId}`)
      return data
    },
  })

  const balance = balanceQuery.data

  return (
    <Stack gap="md">
      <Alert variant="light" color="blue">
        Busca un cliente para ver qué tiqueteras compró, cuántos almuerzos usó y cuántos cupos le quedan.
      </Alert>

      <Card withBorder padding="lg" radius="md">
        <Stack gap="md">
          <Select
            label="Cliente"
            placeholder="Buscar por nombre o documento…"
            searchable
            clearable
            data={customerOptions}
            value={customerId}
            onChange={setCustomerId}
            nothingFoundMessage="No hay clientes"
          />

          {!customerId ? (
            <Text size="sm" c="dimmed">
              Selecciona un cliente para ver el detalle.
            </Text>
          ) : balanceQuery.isLoading ? (
            <Text size="sm" c="dimmed">
              Cargando…
            </Text>
          ) : balanceQuery.isError ? (
            <Alert color="red" variant="light">
              {getApiErrorMessage(balanceQuery.error)}
            </Alert>
          ) : balance ? (
            <Stack gap="md">
              <Group gap="lg" wrap="wrap">
                <Stack gap={2}>
                  <Text size="xs" c="dimmed" tt="uppercase">
                    Comprados
                  </Text>
                  <Text fw={700} size="xl">
                    {balance.totalTicketsPurchased}
                  </Text>
                </Stack>
                <Stack gap={2}>
                  <Text size="xs" c="dimmed" tt="uppercase">
                    Usados
                  </Text>
                  <Text fw={700} size="xl">
                    {balance.usedTickets ?? Math.max(0, balance.totalTicketsPurchased - balance.remainingTickets)}
                  </Text>
                </Stack>
                <Stack gap={2}>
                  <Text size="xs" c="dimmed" tt="uppercase">
                    Disponibles
                  </Text>
                  <Text fw={700} size="xl" c="teal">
                    {balance.remainingTickets}
                  </Text>
                </Stack>
              </Group>

              <Divider label="Paquetes del cliente" labelPosition="left" />

              {(balance.booklets?.length ?? 0) === 0 ? (
                <Text size="sm" c="dimmed">
                  Este cliente no tiene tiqueteras registradas.
                </Text>
              ) : (
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Fecha de compra</Table.Th>
                      <Table.Th>Tiquetera</Table.Th>
                      <Table.Th>Cupos</Table.Th>
                      <Table.Th>Disponibles</Table.Th>
                      <Table.Th>Estado</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {balance.booklets.map((b) => (
                      <Table.Tr key={b.id}>
                        <Table.Td>{formatColombiaDateTime(b.purchasedAtUtc, 'medium')}</Table.Td>
                        <Table.Td>{b.packProductName}</Table.Td>
                        <Table.Td>{b.totalTickets}</Table.Td>
                        <Table.Td>{b.remainingTickets}</Table.Td>
                        <Table.Td>
                          {b.remainingTickets > 0 ? (
                            <Badge color="teal" variant="light">
                              Activa
                            </Badge>
                          ) : (
                            <Badge color="gray" variant="light">
                              Agotada
                            </Badge>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Stack>
          ) : null}
        </Stack>
      </Card>
    </Stack>
  )
}

function SellPackPanel({
  packs,
  packsLoading,
}: {
  packs: TiqueteraPack[]
  packsLoading: boolean
}) {
  const queryClient = useQueryClient()
  const [packId, setPackId] = useState<string | null>(null)
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [paymentMethod, setPaymentMethod] = useState(String(EPaymentMethod.Cash))
  const [lastSale, setLastSale] = useState<SellTiqueteraPackResult | null>(null)

  const selectedPack = packs.find((p) => p.productId === packId) ?? null
  const total = selectedPack
    ? Math.round(selectedPack.unitPrice * quantity * 100) / 100
    : 0

  const customersQuery = useQuery({
    queryKey: ['customers', 'tiquetera-sell'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Customer>>(
        buildListUrl('/api/Customers', { ...optionsListQuery('name'), pageSize: 300 }),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  const customerOptions = useMemo(
    () =>
      customersQuery.data?.map((c) => ({
        value: c.id,
        label: c.taxId ? `${c.name} · ${c.taxId}` : c.name,
      })) ?? [],
    [customersQuery.data],
  )

  const balanceQuery = useQuery({
    queryKey: ['lunchTickets', customerId],
    enabled: !!customerId,
    queryFn: async () => {
      const { data } = await api.get<LunchTicketBalance>(`/api/Bills/lunch-tickets/${customerId}`)
      return data
    },
  })

  useEffect(() => {
    if (!packId && packs.length === 1) setPackId(packs[0]!.productId)
  }, [packs, packId])

  const sellMutation = useMutation({
    mutationFn: async () => {
      if (!packId || !customerId) throw new Error('Selecciona paquete y cliente')
      const { data } = await api.post<SellTiqueteraPackResult>('/api/tiqueteras/sell', {
        packProductId: packId,
        customerId,
        quantity,
        paymentMethod: Number(paymentMethod),
      })
      return data
    },
    onSuccess: (data) => {
      setLastSale(data)
      void queryClient.invalidateQueries({ queryKey: ['lunchTickets'] })
      void queryClient.invalidateQueries({ queryKey: ['cashierContext'] })
      notifications.show({
        title: 'Tiquetera vendida',
        message: `${data.ticketsGranted} cupos para ${data.customerName}`,
        color: 'teal',
      })
    },
    onError: (err) => {
      notifications.show({
        title: 'No se pudo vender',
        message: getApiErrorMessage(err),
        color: 'red',
      })
    },
  })

  const canConfirm = !!packId && !!customerId && quantity >= 1 && !sellMutation.isPending

  return (
    <Stack gap="md">
      <Alert variant="light" color="blue">
        El dueño de los cupos es el <strong>cliente</strong> que elijas aquí. No uses Consumidor final.
        Requiere turno de caja abierto. El almuerzo se redime después en{' '}
        <Text span inherit component={Link} to="/payments" c="blue">
          Pagos
        </Text>{' '}
        con método Tiquetera.
      </Alert>

      {lastSale && (
        <Alert
          variant="light"
          color="teal"
          title="Venta registrada"
          withCloseButton
          onClose={() => setLastSale(null)}
        >
          {lastSale.packProductName}: +{lastSale.ticketsGranted} cupos para{' '}
          <strong>{lastSale.customerName}</strong>. Total {formatMoney(lastSale.totalPaid)}. Cupos
          disponibles ahora: <strong>{lastSale.remainingTickets}</strong>. Factura{' '}
          {lastSale.billNumber}.
        </Alert>
      )}

      <Card withBorder padding="lg" radius="md">
        <Stack gap="lg">
          <div>
            <Title order={4}>1. Elige el paquete</Title>
            <Text size="sm" c="dimmed">
              Cada paquete otorga ese número de cupos al cliente.
            </Text>
          </div>

          {packsLoading ? (
            <Text size="sm" c="dimmed">
              Cargando paquetes…
            </Text>
          ) : packs.length === 0 ? (
            <Alert color="orange" variant="light">
              No hay paquetes activos. Un administrador debe crearlos en la pestaña Configurar.
            </Alert>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
              {packs.map((pack) => {
                const selected = pack.productId === packId
                return (
                  <UnstyledButton
                    key={pack.productId}
                    onClick={() => setPackId(pack.productId)}
                    style={{
                      border: `2px solid ${selected ? 'var(--mantine-color-teal-6)' : 'var(--mantine-color-gray-3)'}`,
                      borderRadius: 12,
                      padding: 16,
                      background: selected ? 'var(--mantine-color-teal-0)' : undefined,
                      textAlign: 'left',
                    }}
                  >
                    <Stack gap={4}>
                      <Text fw={700}>{pack.name}</Text>
                      <Text size="sm" c="dimmed">
                        {pack.lunchTicketPackSize} cupos
                      </Text>
                      <Text fw={600} size="lg">
                        {formatMoney(pack.unitPrice)}
                      </Text>
                    </Stack>
                  </UnstyledButton>
                )
              })}
            </SimpleGrid>
          )}

          <Divider />

          <div>
            <Title order={4}>2. Cliente dueño</Title>
            <Text size="sm" c="dimmed" mb="sm">
              Obligatorio: los cupos quedan asociados a esta persona.
            </Text>
            <Select
              placeholder="Buscar cliente…"
              searchable
              clearable
              data={customerOptions}
              value={customerId}
              onChange={setCustomerId}
              nothingFoundMessage="Crea el cliente en Clientes primero"
            />
            {customerId && balanceQuery.data && (
              <Text size="sm" mt="xs" c="teal">
                Cupos actuales: {balanceQuery.data.remainingTickets}
              </Text>
            )}
          </div>

          <Divider />

          <div>
            <Title order={4}>3. Pago</Title>
            <Group align="flex-end" mt="sm" grow preventGrowOverflow={false} wrap="wrap">
              <NumberInput
                label="Cantidad de paquetes"
                min={1}
                max={50}
                value={quantity}
                onChange={(v) => setQuantity(Math.max(1, Number(v) || 1))}
                style={{ maxWidth: 160 }}
              />
              <Select
                label="Método"
                data={SELL_PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))}
                value={paymentMethod}
                onChange={(v) => setPaymentMethod(v ?? String(EPaymentMethod.Cash))}
                style={{ maxWidth: 200 }}
              />
              <Stack gap={2} style={{ minWidth: 140 }}>
                <Text size="sm" c="dimmed">
                  Total a cobrar
                </Text>
                <Text fw={700} size="xl">
                  {formatMoney(total)}
                </Text>
              </Stack>
            </Group>
          </div>

          <Group justify="flex-end">
            <Button
              size="md"
              color="teal"
              disabled={!canConfirm || packs.length === 0}
              loading={sellMutation.isPending}
              onClick={() => sellMutation.mutate()}
            >
              Cobrar y asignar cupos
            </Button>
          </Group>
        </Stack>
      </Card>
    </Stack>
  )
}

function ConfigPanel({
  config,
  isLoading,
}: {
  config: TiqueteraConfig | undefined
  isLoading: boolean
}) {
  const queryClient = useQueryClient()
  const [editingPack, setEditingPack] = useState<TiqueteraPack | null>(null)
  const [redeemableIds, setRedeemableIds] = useState<string[]>([])

  const typesQuery = useQuery({
    queryKey: ['productTypes', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductType>>(
        buildListUrl('/api/ProductTypes', optionsListQuery('name')),
      )
      return data.items.filter((t) => t.isActive)
    },
  })

  const productsQuery = useQuery({
    queryKey: ['products', 'tiquetera-redeemable-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductListItem>>(
        buildListUrl('/api/Products', { ...optionsListQuery('name'), pageSize: 500 }),
      )
      return data.items.filter((p) => p.isActive)
    },
  })

  useEffect(() => {
    if (config) {
      setRedeemableIds(config.redeemableProducts.map((p) => p.productId))
    }
  }, [config])

  const typeOptions = useMemo(
    () => typesQuery.data?.map((t) => ({ value: t.id, label: t.name })) ?? [],
    [typesQuery.data],
  )

  const redeemableOptions = useMemo(() => {
    const packIds = new Set((config?.packs ?? []).filter((p) => p.isActive).map((p) => p.productId))
    return (
      productsQuery.data
        ?.filter((p) => !packIds.has(p.id) && !(p.lunchTicketPackSize != null && p.lunchTicketPackSize > 0))
        .map((p) => ({
          value: p.id,
          label: `${p.name} · ${formatMoney(p.unitPrice)}`,
        })) ?? []
    )
  }, [productsQuery.data, config?.packs])

  const packForm = useForm({
    initialValues: {
      name: '',
      productTypeId: '',
      unitPrice: 0,
      lunchTicketPackSize: 20,
      isActive: true,
    },
    validate: {
      name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      productTypeId: (v) => (!v ? 'Seleccione una categoría' : null),
      lunchTicketPackSize: (v) => (Number(v) < 1 ? 'Debe ser al menos 1' : null),
    },
  })

  const resetPackForm = () => {
    setEditingPack(null)
    packForm.setValues({
      name: '',
      productTypeId: typeOptions[0]?.value ?? '',
      unitPrice: 0,
      lunchTicketPackSize: 20,
      isActive: true,
    })
  }

  useEffect(() => {
    if (!editingPack && typeOptions.length > 0 && !packForm.values.productTypeId) {
      packForm.setFieldValue('productTypeId', typeOptions[0]!.value)
    }
  }, [typeOptions, editingPack, packForm.values.productTypeId, packForm.setFieldValue])

  const openEditPack = (pack: TiqueteraPack) => {
    setEditingPack(pack)
    packForm.setValues({
      name: pack.name,
      productTypeId: pack.productTypeId,
      unitPrice: pack.unitPrice,
      lunchTicketPackSize: pack.lunchTicketPackSize,
      isActive: pack.isActive,
    })
  }

  const savePackMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: packForm.values.name.trim(),
        productTypeId: packForm.values.productTypeId,
        unitPrice: Number(packForm.values.unitPrice) || 0,
        lunchTicketPackSize: Number(packForm.values.lunchTicketPackSize) || 0,
        ...(editingPack ? { isActive: packForm.values.isActive } : {}),
      }
      if (editingPack) {
        const { data } = await api.put<TiqueteraPack>(
          `/api/tiqueteras/packs/${editingPack.productId}`,
          payload,
        )
        return data
      }
      const { data } = await api.post<TiqueteraPack>('/api/tiqueteras/packs', payload)
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tiqueterasConfig'] })
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      notifications.show({
        title: 'Guardado',
        message: editingPack ? 'Paquete actualizado' : 'Paquete creado',
        color: 'teal',
      })
      resetPackForm()
    },
    onError: (err) => {
      notifications.show({
        title: 'No se pudo guardar',
        message: getApiErrorMessage(err),
        color: 'red',
      })
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: async (productId: string) => {
      await api.delete(`/api/tiqueteras/packs/${productId}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tiqueterasConfig'] })
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      notifications.show({ title: 'Desactivado', message: 'Paquete desactivado', color: 'teal' })
      if (editingPack) resetPackForm()
    },
    onError: (err) => {
      notifications.show({
        title: 'No se pudo desactivar',
        message: getApiErrorMessage(err),
        color: 'red',
      })
    },
  })

  const redeemableMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.put<TiqueteraConfig>('/api/tiqueteras/redeemable-products', {
        productIds: redeemableIds,
      })
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tiqueterasConfig'], data)
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      notifications.show({
        title: 'Guardado',
        message: 'Productos redimibles actualizados',
        color: 'teal',
      })
    },
    onError: (err) => {
      notifications.show({
        title: 'No se pudo guardar',
        message: getApiErrorMessage(err),
        color: 'red',
      })
    },
  })

  const packs = config?.packs ?? []

  if (isLoading) {
    return (
      <Text size="sm" c="dimmed">
        Cargando configuración…
      </Text>
    )
  }

  return (
    <Stack gap="md">
      <Alert variant="light" color="gray">
        Los paquetes no aparecen en Pedidos: se venden solo desde la pestaña <strong>Vender</strong>,
        siempre ligados a un cliente.
      </Alert>

      <Card withBorder padding="md" radius="md">
        <Stack gap="md">
          <Group justify="space-between" align="flex-start">
            <div>
              <Title order={4}>Paquetes</Title>
              <Text size="sm" c="dimmed">
                Define cupos (10, 20, 30…) y precio de venta.
              </Text>
            </div>
            {editingPack && (
              <Button variant="default" size="xs" onClick={resetPackForm}>
                Nuevo paquete
              </Button>
            )}
          </Group>

          <Group align="flex-end" grow preventGrowOverflow={false} wrap="wrap">
            <TextInput
              label="Nombre"
              placeholder="Tiquetera 20"
              style={{ minWidth: 180 }}
              {...packForm.getInputProps('name')}
            />
            <Select
              label="Categoría del menú"
              data={typeOptions}
              searchable
              style={{ minWidth: 160 }}
              {...packForm.getInputProps('productTypeId')}
            />
            <NumberInput
              label="Cupos"
              min={1}
              max={365}
              style={{ minWidth: 100 }}
              value={packForm.values.lunchTicketPackSize}
              onChange={(v) => packForm.setFieldValue('lunchTicketPackSize', Number(v) || 1)}
            />
            <MoneyInput label="Precio de venta" {...packForm.getInputProps('unitPrice')} />
            {editingPack && (
              <Switch
                label="Activo"
                checked={packForm.values.isActive}
                onChange={(e) => packForm.setFieldValue('isActive', e.currentTarget.checked)}
              />
            )}
            <Button
              onClick={() => {
                if (packForm.validate().hasErrors) return
                savePackMutation.mutate()
              }}
              loading={savePackMutation.isPending}
            >
              {editingPack ? 'Actualizar' : 'Agregar paquete'}
            </Button>
          </Group>

          <Divider />

          {packs.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aún no hay paquetes.
            </Text>
          ) : (
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nombre</Table.Th>
                  <Table.Th>Cupos</Table.Th>
                  <Table.Th>Precio</Table.Th>
                  <Table.Th>Categoría</Table.Th>
                  <Table.Th>Estado</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {packs.map((pack) => (
                  <Table.Tr key={pack.productId}>
                    <Table.Td>{pack.name}</Table.Td>
                    <Table.Td>{pack.lunchTicketPackSize}</Table.Td>
                    <Table.Td>{formatMoney(pack.unitPrice)}</Table.Td>
                    <Table.Td>{pack.productTypeName}</Table.Td>
                    <Table.Td>{pack.isActive ? 'Activo' : 'Inactivo'}</Table.Td>
                    <Table.Td>
                      <Group gap="xs" justify="flex-end">
                        <Button size="xs" variant="light" onClick={() => openEditPack(pack)}>
                          Editar
                        </Button>
                        {pack.isActive && (
                          <Button
                            size="xs"
                            variant="subtle"
                            color="red"
                            loading={deactivateMutation.isPending}
                            onClick={() => deactivateMutation.mutate(pack.productId)}
                          >
                            Desactivar
                          </Button>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Card>

      <Card withBorder padding="md" radius="md">
        <Stack gap="md">
          <div>
            <Title order={4}>Almuerzo redimible</Title>
            <Text size="sm" c="dimmed">
              Producto(s) que en Pagos se pueden cobrar con Tiquetera a $0. Créalos antes en Productos.
            </Text>
          </div>

          <MultiSelect
            label="Productos redimibles"
            placeholder="Ej. Almuerzo"
            searchable
            clearable
            data={redeemableOptions}
            value={redeemableIds}
            onChange={setRedeemableIds}
            nothingFoundMessage="Crea el almuerzo en Productos primero"
          />

          <Group justify="flex-end">
            <Button
              onClick={() => redeemableMutation.mutate()}
              loading={redeemableMutation.isPending}
              disabled={productsQuery.isLoading}
            >
              Guardar almuerzo redimible
            </Button>
          </Group>
        </Stack>
      </Card>
    </Stack>
  )
}
