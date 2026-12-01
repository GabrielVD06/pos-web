import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Divider,
  Group,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { useMediaQuery } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type { ProductListItem, Provider, Purchase, TenantSettings } from '../../../api/types'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useStockControlMode } from '../../../hooks/useStockControlMode'
import { localInputToUtcIso, utcIsoToLocalInput } from '../../../lib/datetime'
import { formatUnitCost } from '../../../lib/money'

type LineDraft = {
  productId: string
  quantity: number | string
  unitPrice: number | string
}

function newLine(): LineDraft {
  return { productId: '', quantity: '', unitPrice: '' }
}

function lineTotal(line: LineDraft): number {
  const qty = Number(line.quantity)
  const price = Number(line.unitPrice)
  if (!Number.isFinite(qty) || !Number.isFinite(price)) return 0
  return Math.round(qty * price * 100) / 100
}

const nowLocal = () => utcIsoToLocalInput(new Date().toISOString())

const LINE_TABLE_MQ = '(min-width: 48em)'
const FORM_MAX_WIDTH = 800
const numericInputStyles = {
  input: { textAlign: 'right' as const },
}

type ProductOption = { value: string; label: string; disabled?: boolean }

function unitLabelFor(product: ProductListItem | undefined): string {
  if (!product) return '—'
  return product.unitOfMeasure?.trim() || 'und'
}

function PurchaseLineRow({
  index,
  line,
  options,
  product,
  isDesktop,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number
  line: LineDraft
  options: ProductOption[]
  product: ProductListItem | undefined
  isDesktop: boolean
  canRemove: boolean
  onChange: (patch: Partial<LineDraft>) => void
  onRemove: () => void
}) {
  const itemLabel = `ítem ${index + 1}`
  const total = lineTotal(line)
  const unit = unitLabelFor(product)

  const productSelect = (
    <Select
      label={isDesktop ? undefined : 'Producto'}
      aria-label={`Producto, ${itemLabel}`}
      data={options}
      searchable
      required
      size="sm"
      w="100%"
      miw={0}
      comboboxProps={{ withinPortal: true }}
      value={line.productId}
      onChange={(v) => onChange({ productId: v ?? '' })}
    />
  )

  const quantityInput = (
    <NumberInput
      label={isDesktop ? undefined : 'Cantidad'}
      aria-label={`Cantidad, ${itemLabel}`}
      min={0.0001}
      decimalScale={4}
      hideControls
      required
      size="sm"
      w="100%"
      styles={numericInputStyles}
      value={line.quantity}
      onChange={(v) => onChange({ quantity: v })}
    />
  )

  const unitText = (
    <Text size="sm" c="dimmed" ta="center" aria-label={`Unidad, ${itemLabel}`}>
      {unit}
    </Text>
  )

  const priceInput = (
    <MoneyInput
      label={isDesktop ? undefined : 'Precio unitario'}
      aria-label={`Precio unitario, ${itemLabel}`}
      precision={4}
      hideControls
      required
      size="sm"
      w="100%"
      styles={numericInputStyles}
      value={line.unitPrice}
      onChange={(v) => onChange({ unitPrice: v })}
    />
  )

  const totalText = (
    <Stack gap={2} justify="flex-end">
      {isDesktop ? null : (
        <Text size="sm" fw={500}>
          Total línea
        </Text>
      )}
      <Text size="sm" ta="right" fw={600} aria-label={`Total, ${itemLabel}`}>
        {formatUnitCost(total)}
      </Text>
    </Stack>
  )

  const removeButton = (
    <ActionIcon
      variant="subtle"
      color="red"
      aria-label={`Quitar ${itemLabel}`}
      onClick={onRemove}
      disabled={!canRemove}
    >
      ✕
    </ActionIcon>
  )

  if (isDesktop) {
    return (
      <Table.Tr>
        <Table.Td miw={0}>{productSelect}</Table.Td>
        <Table.Td w={76} p="xs">
          {quantityInput}
        </Table.Td>
        <Table.Td w={44} ta="center" p="xs">
          {unitText}
        </Table.Td>
        <Table.Td w={112} p="xs">
          {priceInput}
        </Table.Td>
        <Table.Td w={104} ta="right" p="xs">
          {totalText}
        </Table.Td>
        <Table.Td w={40} p="xs">
          {removeButton}
        </Table.Td>
      </Table.Tr>
    )
  }

  return (
    <Box
      p="sm"
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 2.25rem',
        gap: 8,
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 8,
      }}
    >
      {productSelect}
      {removeButton}
      <Box
        style={{
          gridColumn: '1 / -1',
          display: 'grid',
          gridTemplateColumns: '5.5rem 2.5rem minmax(6rem, 1fr) auto',
          gap: 8,
          alignItems: 'start',
        }}
      >
        {quantityInput}
        {unitText}
        {priceInput}
        {totalText}
      </Box>
    </Box>
  )
}

export function PurchaseCreatePage() {
  const navigate = useNavigate()
  const { productUnitsEnabled, stockControlMode } = useStockControlMode()
  const tracksStock = productUnitsEnabled === true || stockControlMode === 0
  const defaultDateTime = nowLocal()

  const providersQuery = useQuery({
    queryKey: ['providers', 'purchase-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Provider>>(
        buildListUrl('/api/Providers', optionsListQuery('name')),
      )
      return data.items.filter((p) => p.isActive)
    },
  })

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
  })
  const autoGenerateBillNumbers = settingsQuery.data?.autoGeneratePurchaseBillNumbers === true
  const autoGenerateBillNumbersRef = useRef(autoGenerateBillNumbers)
  autoGenerateBillNumbersRef.current = autoGenerateBillNumbers

  const productsQuery = useQuery({
    queryKey: ['products', 'purchase-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductListItem>>(
        buildListUrl('/api/Products', { ...optionsListQuery('name'), pageSize: 500 }),
      )
      return data.items.filter((i) => i.isActive)
    },
  })

  const isDesktopLines = useMediaQuery(LINE_TABLE_MQ, true, { getInitialValueInEffect: false })

  const providerOptions =
    providersQuery.data?.map((p) => ({ value: p.id, label: p.name })) ?? []

  const productById = useMemo(() => {
    const map = new Map<string, ProductListItem>()
    for (const item of productsQuery.data ?? []) {
      map.set(item.id, item)
    }
    return map
  }, [productsQuery.data])

  const form = useForm({
    initialValues: {
      providerId: '',
      billNumber: '',
      purchasedAt: defaultDateTime,
      paymentAt: defaultDateTime,
      taxAmount: 0 as number | string,
      notes: '',
      lines: [newLine()] as LineDraft[],
    },
    validate: {
      providerId: (v) => (!v ? 'Seleccione un proveedor' : null),
      billNumber: (v) =>
        autoGenerateBillNumbersRef.current || v.trim().length > 0
          ? null
          : 'El número de factura es obligatorio',
      purchasedAt: (v) => (!v ? 'La fecha de compra es obligatoria' : null),
      paymentAt: (v) => (!v ? 'La fecha de pago es obligatoria' : null),
    },
  })

  const productOptions = useMemo(
    () =>
      (productsQuery.data ?? []).map((i) => ({
        value: i.id,
        label: i.sku ? `${i.name} · ${i.sku}` : i.name,
      })),
    [productsQuery.data],
  )

  const subtotal = useMemo(
    () => form.values.lines.reduce((sum, line) => sum + lineTotal(line), 0),
    [form.values.lines],
  )

  const taxAmount = Number(form.values.taxAmount) || 0
  const total = Math.round((subtotal + taxAmount) * 100) / 100

  const saveMutation = useMutation({
    mutationFn: async () => {
      const lines = form.values.lines
        .filter((l) => l.productId)
        .map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
        }))

      if (lines.length === 0) {
        throw new Error('Agregue al menos un ítem')
      }

      const productIds = lines.map((l) => l.productId)
      if (new Set(productIds).size !== productIds.length) {
        throw new Error('Cada producto solo puede aparecer una vez')
      }

      for (const line of lines) {
        if (!(line.quantity > 0)) throw new Error('La cantidad debe ser mayor que cero')
        if (line.unitPrice < 0) throw new Error('El precio unitario no puede ser negativo')
      }

      const { data } = await api.post<Purchase>('/api/Purchases', {
        providerId: form.values.providerId,
        billNumber: form.values.billNumber.trim() || null,
        purchasedAtUtc: localInputToUtcIso(form.values.purchasedAt),
        paymentDateUtc: localInputToUtcIso(form.values.paymentAt),
        taxAmount,
        notes: form.values.notes.trim() || null,
        lines,
      })
      return data
    },
    onSuccess: (data) => {
      notifications.show({
        title: 'Guardado',
        message: `Compra ${data.billNumber} registrada`,
        color: 'teal',
      })
      navigate(`/purchases/${data.id}`)
    },
    onError: (err) =>
      notifications.show({
        title: 'Error',
        message: err instanceof Error ? err.message : getApiErrorMessage(err),
        color: 'red',
      }),
  })

  const updateLine = (index: number, patch: Partial<LineDraft>) => {
    const lines = [...form.values.lines]
    lines[index] = { ...lines[index], ...patch }
    form.setFieldValue('lines', lines)
  }

  const addLine = () => form.setFieldValue('lines', [...form.values.lines, newLine()])

  const removeLine = (index: number) => {
    const lines = form.values.lines.filter((_, i) => i !== index)
    form.setFieldValue('lines', lines.length > 0 ? lines : [newLine()])
  }

  const handlePurchaseDateChange = (value: string) => {
    const previousPurchaseDate = form.values.purchasedAt
    const paymentStillMatchesPurchase = form.values.paymentAt === previousPurchaseDate
    form.setFieldValue('purchasedAt', value)
    if (paymentStillMatchesPurchase) {
      form.setFieldValue('paymentAt', value)
    }
  }

  return (
    <Stack gap="md">
      <PageHeader
        title="Nueva compra"
        description={
          <>
            {tracksStock
              ? 'Registre la factura del proveedor. El stock y el costo del producto se actualizan al guardar. '
              : 'Registre la factura del proveedor. Con stock desactivado, la compra se guarda sin alterar existencias. '}
            <Text component={Link} to="/purchases" size="sm" c="teal" span>
              Volver a compras
            </Text>
          </>
        }
      />

      <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
        <Stack gap="md" maw={FORM_MAX_WIDTH}>
          {stockControlMode === 1 ? (
            <Alert variant="light" color="gray" title="Sin control de stock">
              Esta compra queda registrada para costos y reportes; no se actualizarán las existencias.
            </Alert>
          ) : null}
          <Select
            label="Proveedor"
            data={providerOptions}
            required
            searchable
            comboboxProps={{ withinPortal: true }}
            disabled={providerOptions.length === 0}
            placeholder={providersQuery.isLoading ? 'Cargando…' : 'Seleccionar proveedor'}
            {...form.getInputProps('providerId')}
          />
          <TextInput
            label="Número de factura"
            required={!autoGenerateBillNumbers}
            description={
              autoGenerateBillNumbers
                ? 'Opcional. Si lo deja vacío, se asigna un número COMPRA-fecha-0001.'
                : undefined
            }
            placeholder={autoGenerateBillNumbers ? 'Vacío = número automático' : undefined}
            {...form.getInputProps('billNumber')}
          />
          <TextInput
            label="Fecha de compra"
            type="datetime-local"
            required
            value={form.values.purchasedAt}
            onChange={(e) => handlePurchaseDateChange(e.currentTarget.value)}
            onBlur={() => form.validateField('purchasedAt')}
            error={form.errors.purchasedAt}
          />
          <TextInput
            label="Fecha de pago"
            description="Por defecto coincide con la fecha de compra; cámbiela para compras a crédito."
            type="datetime-local"
            required
            {...form.getInputProps('paymentAt')}
          />
          <Textarea label="Notas" minRows={2} {...form.getInputProps('notes')} />
        </Stack>

        <Stack gap="sm" maw={FORM_MAX_WIDTH} mt="md">
          <Divider label="Ítems" labelPosition="left" />

          {isDesktopLines ? (
            <Table
              withTableBorder
              withRowBorders
              highlightOnHover={false}
              horizontalSpacing={8}
              verticalSpacing={6}
              layout="fixed"
            >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th fw={600} c="dimmed" fz="xs">
                    Producto
                  </Table.Th>
                  <Table.Th w={76} fw={600} c="dimmed" fz="xs" ta="right">
                    Cant.
                  </Table.Th>
                  <Table.Th w={44} fw={600} c="dimmed" fz="xs" ta="center">
                    Und.
                  </Table.Th>
                  <Table.Th w={112} fw={600} c="dimmed" fz="xs" ta="right">
                    Precio
                  </Table.Th>
                  <Table.Th w={104} fw={600} c="dimmed" fz="xs" ta="right">
                    Total
                  </Table.Th>
                  <Table.Th w={40} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {form.values.lines.map((line, index) => {
                  const selectedElsewhere = new Set(
                    form.values.lines
                      .filter((_, i) => i !== index)
                      .map((l) => l.productId)
                      .filter(Boolean),
                  )
                  const options = productOptions.map((o) => ({
                    ...o,
                    disabled: selectedElsewhere.has(o.value) && o.value !== line.productId,
                  }))

                  return (
                    <PurchaseLineRow
                      key={index}
                      index={index}
                      line={line}
                      options={options}
                      product={productById.get(line.productId)}
                      isDesktop
                      canRemove={form.values.lines.length > 1}
                      onChange={(patch) => updateLine(index, patch)}
                      onRemove={() => removeLine(index)}
                    />
                  )
                })}
              </Table.Tbody>
            </Table>
          ) : (
            form.values.lines.map((line, index) => {
              const selectedElsewhere = new Set(
                form.values.lines
                  .filter((_, i) => i !== index)
                  .map((l) => l.productId)
                  .filter(Boolean),
              )
              const options = productOptions.map((o) => ({
                ...o,
                disabled: selectedElsewhere.has(o.value) && o.value !== line.productId,
              }))

              return (
                <PurchaseLineRow
                  key={index}
                  index={index}
                  line={line}
                  options={options}
                  product={productById.get(line.productId)}
                  isDesktop={false}
                  canRemove={form.values.lines.length > 1}
                  onChange={(patch) => updateLine(index, patch)}
                  onRemove={() => removeLine(index)}
                />
              )
            })
          )}

          <Button type="button" variant="light" onClick={addLine}>
            Agregar ítem
          </Button>

          <Divider />

          <Group grow>
            <MoneyInput label="Subtotal" readOnly precision={2} value={subtotal} />
            <MoneyInput label="Impuesto" precision={2} {...form.getInputProps('taxAmount')} />
            <MoneyInput label="Total" readOnly precision={2} value={total} />
          </Group>

          <Text size="xs" c="dimmed">
            El precio unitario es el costo de compra. Si el stock está activo, las existencias suben al guardar.
          </Text>

          <Button type="submit" loading={saveMutation.isPending} disabled={providerOptions.length === 0}>
            Guardar compra
          </Button>
        </Stack>
      </form>
    </Stack>
  )
}
