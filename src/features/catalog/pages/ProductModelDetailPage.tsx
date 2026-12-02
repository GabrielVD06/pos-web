import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Card,
  Chip,
  Group,
  NumberInput,
  ScrollArea,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconArrowLeft, IconBarcode, IconPencil, IconRefresh } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  GenerateVariantsResult,
  ProductModelDetail,
  ProductType,
  ProductTypeAttribute,
  ProductVariant,
  TenantSettings,
} from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { BarcodeCapture } from '../../../components/shared/BarcodeCapture'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { formatMoney } from '../../../lib/money'
import { generateProductBarcode } from '../../../lib/productBarcode'
import { formatQuantity } from '../../../lib/quantity'
import { ProductModelForm } from '../components/ProductModelForm'
import { toModelPayload, type ProductModelFormValues } from '../lib/productModelForm'
import { ValueSwatch } from '../../../components/shared/ValueSwatch'

type VariantForm = {
  barcode: string
  sku: string
  ownPrice: boolean
  price: number | string
  stockQuantity: number | string
  minStockQuantity: number | string
  isActive: boolean
}

function toVariantForm(v: ProductVariant): VariantForm {
  return {
    barcode: v.barcode ?? '',
    sku: v.sku ?? '',
    ownPrice: !v.usesModelPrice,
    price: v.unitPrice,
    stockQuantity: v.stockQuantity,
    minStockQuantity: v.minStockQuantity,
    isActive: v.isActive,
  }
}

function stockColor(v: ProductVariant): string {
  if (!v.isActive) return 'gray'
  if (v.stockQuantity <= 0) return 'red'
  if (v.minStockQuantity > 0 && v.stockQuantity <= v.minStockQuantity) return 'orange'
  return 'teal'
}

export function ProductModelDetailPage() {
  const { modelId } = useParams<{ modelId: string }>()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [selection, setSelection] = useState<Record<string, string[]>>({})
  const [filters, setFilters] = useState<Record<string, string | null>>({})
  const [listFilter, setListFilter] = useState<'all' | 'nocode' | 'out'>('all')
  const [variant, setVariant] = useState<ProductVariant | null>(null)
  const [variantForm, setVariantForm] = useState<VariantForm | null>(null)

  const modelKey = ['productModel', modelId]
  const modelQuery = useQuery({
    queryKey: modelKey,
    enabled: Boolean(modelId),
    queryFn: async () => {
      const { data } = await api.get<ProductModelDetail>(`/api/product-models/${modelId}`)
      return data
    },
  })
  const model = modelQuery.data

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })
  const codeFormat = settingsQuery.data?.productCodeFormat === 1 ? 'qr' : 'barcode'

  const typesQuery = useQuery({
    queryKey: ['productTypes', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductType>>(
        buildListUrl('/api/ProductTypes', optionsListQuery('name')),
      )
      return data.items.filter((t) => t.isActive)
    },
  })
  const typeOptions = useMemo(
    () => (typesQuery.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    [typesQuery.data],
  )

  const refresh = (next?: ProductModelDetail) => {
    if (next) queryClient.setQueryData(modelKey, next)
    void queryClient.invalidateQueries({ queryKey: ['productModels'] })
    void queryClient.invalidateQueries({ queryKey: ['products'] })
  }

  const updateModelMutation = useMutation({
    mutationFn: async (values: ProductModelFormValues) => {
      const { data } = await api.put<ProductModelDetail>(`/api/product-models/${modelId}`, toModelPayload(values))
      return data
    },
    onSuccess: (data) => {
      notifications.show({ title: 'Guardado', message: 'Modelo y variantes actualizados', color: 'teal' })
      setEditing(false)
      refresh(data)
    },
    onError: (err) => notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const generateMutation = useMutation({
    mutationFn: async () => {
      const selections = (model?.variantAttributes ?? []).map((a) => ({
        catalogAttributeId: a.catalogAttributeId,
        valueIds: selection[a.catalogAttributeId] ?? [],
      }))
      const { data } = await api.post<GenerateVariantsResult>(
        `/api/product-models/${modelId}/variants/generate`,
        { selections },
      )
      return data
    },
    onSuccess: (data) => {
      notifications.show({
        title: 'Variantes generadas',
        message:
          `${data.created} nuevas` +
          (data.skipped > 0 ? `, ${data.skipped} ya existían` : '') +
          '. Escanee el código de fábrica de cada una.',
        color: 'teal',
      })
      setSelection({})
      refresh(data.model)
    },
    onError: (err) => notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const saveVariantMutation = useMutation({
    mutationFn: async (args: { v: ProductVariant; form: VariantForm; goNext: boolean }) => {
      const { data } = await api.put<ProductVariant>(
        `/api/product-models/${modelId}/variants/${args.v.productId}`,
        {
          barcode: args.form.barcode.trim() || null,
          sku: args.form.sku.trim() || null,
          ownPrice: args.form.ownPrice ? Number(args.form.price) || 0 : null,
          stockQuantity: Number(args.form.stockQuantity) || 0,
          minStockQuantity: Number(args.form.minStockQuantity) || 0,
          isActive: args.form.isActive,
        },
      )
      return { saved: data, goNext: args.goNext }
    },
    onSuccess: ({ saved, goNext }) => {
      const current = queryClient.getQueryData<ProductModelDetail>(modelKey)
      const variants = (current?.variants ?? []).map((v) => (v.productId === saved.productId ? saved : v))
      if (current) refresh({ ...current, variants })
      notifications.show({ title: 'Guardado', message: saved.variantLabel ?? saved.name, color: 'teal', autoClose: 1500 })
      const next = goNext ? variants.find((v) => v.isActive && !v.barcode && v.productId !== saved.productId) : null
      if (next) {
        setVariant(next)
        setVariantForm(toVariantForm(next))
      } else {
        setVariant(null)
        setVariantForm(null)
        if (goNext) notifications.show({ title: 'Listo', message: 'Todas las variantes tienen código', color: 'teal' })
      }
    },
    onError: (err) => notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const axes = model?.variantAttributes ?? []
  const rowAxis = axes[0] as ProductTypeAttribute | undefined
  const colAxis = axes[1] as ProductTypeAttribute | undefined
  const filterAxes = axes.slice(2)

  const filteredVariants = useMemo(() => {
    const all = model?.variants ?? []
    return all.filter((v) =>
      filterAxes.every((axis) => {
        const wanted = filters[axis.catalogAttributeId]
        return !wanted || v.valueIds[axis.catalogAttributeId] === wanted
      }),
    )
  }, [model?.variants, filterAxes, filters])

  const usedValues = (axis: ProductTypeAttribute | undefined) => {
    if (!axis) return []
    const used = new Set((model?.variants ?? []).map((v) => v.valueIds[axis.catalogAttributeId]))
    return axis.values.filter((value) => used.has(value.id))
  }

  const openVariant = (v: ProductVariant) => {
    setVariant(v)
    setVariantForm(toVariantForm(v))
  }

  const combinationCount = axes.reduce((acc, a) => acc * (selection[a.catalogAttributeId]?.length ?? 0), axes.length ? 1 : 0)

  if (modelQuery.isLoading) return <Text c="dimmed">Cargando…</Text>
  if (!model) {
    return (
      <Alert color="red" variant="light">
        No se encontró el modelo. <Link to="/product-models">Volver</Link>
      </Alert>
    )
  }

  const rows = usedValues(rowAxis)
  const cols = usedValues(colAxis)

  const cellVariants = (rowId: string, colId: string | null) =>
    filteredVariants.filter(
      (v) =>
        v.valueIds[rowAxis!.catalogAttributeId] === rowId &&
        (colId === null || v.valueIds[colAxis!.catalogAttributeId] === colId),
    )

  const listed = (model.variants ?? []).filter((v) =>
    listFilter === 'nocode' ? v.isActive && !v.barcode : listFilter === 'out' ? v.isActive && v.stockQuantity <= 0 : true,
  )

  const editInitial: ProductModelFormValues = {
    name: model.name,
    productTypeId: model.productTypeId,
    brand: model.brand ?? '',
    unitOfMeasure: model.unitOfMeasure,
    basePrice: model.basePrice,
    taxPercent: model.taxPercent,
    description: model.description ?? '',
    isActive: model.isActive,
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap={2}>
          <Anchor component={Link} to="/product-models" size="sm">
            <Group gap={4}>
              <IconArrowLeft size={14} /> Modelos
            </Group>
          </Anchor>
          <Title order={2} size="h4">
            {model.name}
          </Title>
          <Text size="sm" c="dimmed">
            {model.productTypeName}
            {model.brand ? ` · ${model.brand}` : ''} · Precio base {formatMoney(model.basePrice)} · IVA{' '}
            {model.taxPercent}%
            {!model.isActive ? ' · INACTIVO' : ''}
          </Text>
        </Stack>
        <Button variant="light" leftSection={<IconPencil size={14} />} onClick={() => setEditing(true)}>
          Editar modelo
        </Button>
      </Group>

      {axes.length === 0 ? (
        <Alert color="orange" variant="light" title="La categoría no tiene atributos de variante">
          Asigne atributos de variante a "{model.productTypeName}" en <Link to="/product-types">Categorías</Link>{' '}
          (por ejemplo Color y Talla) para poder generar variantes.
        </Alert>
      ) : (
        <Card withBorder radius="md" padding="sm">
          <Text fw={600} mb={4}>
            Generar variantes
          </Text>
          <Text size="xs" c="dimmed" mb="xs">
            Marque los valores que llegaron de fábrica. Se crea una variante por combinación; las que ya existen se
            omiten.
          </Text>
          <Stack gap="xs">
            {axes.map((axis) => (
              <Stack key={axis.catalogAttributeId} gap={4}>
                <Group gap="xs">
                  <Text size="sm" fw={500}>
                    {axis.name}
                  </Text>
                  <Anchor
                    size="xs"
                    component="button"
                    type="button"
                    onClick={() =>
                      setSelection((s) => ({
                        ...s,
                        [axis.catalogAttributeId]: axis.values.filter((v) => v.isActive).map((v) => v.id),
                      }))
                    }
                  >
                    todos
                  </Anchor>
                  <Anchor
                    size="xs"
                    component="button"
                    type="button"
                    onClick={() => setSelection((s) => ({ ...s, [axis.catalogAttributeId]: [] }))}
                  >
                    ninguno
                  </Anchor>
                </Group>
                <Chip.Group
                  multiple
                  value={selection[axis.catalogAttributeId] ?? []}
                  onChange={(ids) => setSelection((s) => ({ ...s, [axis.catalogAttributeId]: ids }))}
                >
                  <Group gap={6}>
                    {axis.values
                      .filter((v) => v.isActive)
                      .map((v) => (
                        <Chip key={v.id} value={v.id} size="xs">
                          <ValueSwatch hex={v.colorHex} />
                          {v.value}
                        </Chip>
                      ))}
                  </Group>
                </Chip.Group>
              </Stack>
            ))}
            <Group>
              <Button
                disabled={combinationCount === 0 || !model.isActive}
                loading={generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
              >
                Generar {combinationCount > 0 ? `${combinationCount} combinaciones` : 'variantes'}
              </Button>
            </Group>
          </Stack>
        </Card>
      )}

      {rowAxis && model.variants.length > 0 ? (
        <Card withBorder radius="md" padding="sm">
          <Group justify="space-between" mb="xs" wrap="wrap">
            <Text fw={600}>
              Disponibilidad {rowAxis.name}
              {colAxis ? ` × ${colAxis.name}` : ''}
            </Text>
            <Group gap="xs">
              {filterAxes.map((axis) => (
                <Select
                  key={axis.catalogAttributeId}
                  size="xs"
                  w={170}
                  placeholder={`${axis.name}: todos`}
                  clearable
                  data={usedValues(axis).map((v) => ({ value: v.id, label: v.value }))}
                  value={filters[axis.catalogAttributeId] ?? null}
                  onChange={(value) => setFilters((f) => ({ ...f, [axis.catalogAttributeId]: value }))}
                />
              ))}
            </Group>
          </Group>
          <ScrollArea>
            <Table withTableBorder withColumnBorders striped={false} style={{ minWidth: 320 }}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{rowAxis.name}</Table.Th>
                  {colAxis ? (
                    cols.map((c) => (
                      <Table.Th key={c.id} ta="center">
                        {c.value}
                      </Table.Th>
                    ))
                  ) : (
                    <Table.Th ta="center">Stock</Table.Th>
                  )}
                  <Table.Th ta="center">Total</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((r) => {
                  const rowTotal = cellVariants(r.id, null)
                    .filter((v) => v.isActive)
                    .reduce((sum, v) => sum + v.stockQuantity, 0)
                  return (
                    <Table.Tr key={r.id}>
                      <Table.Td fw={500}>
                        <ValueSwatch hex={r.colorHex} />
                        {r.value}
                      </Table.Td>
                      {(colAxis ? cols : [null]).map((c) => {
                        const items = cellVariants(r.id, c?.id ?? null)
                        if (items.length === 0) {
                          return (
                            <Table.Td key={c?.id ?? 'single'} ta="center" c="dimmed">
                              —
                            </Table.Td>
                          )
                        }
                        const total = items.filter((v) => v.isActive).reduce((sum, v) => sum + v.stockQuantity, 0)
                        const single = items.length === 1 ? items[0] : null
                        const color = single
                          ? stockColor(single)
                          : total <= 0
                            ? 'red'
                            : 'teal'
                        return (
                          <Table.Td key={c?.id ?? 'single'} ta="center" p={4}>
                            <Badge
                              variant={total <= 0 ? 'filled' : 'light'}
                              color={color}
                              size="lg"
                              tt="none"
                              style={{ cursor: single ? 'pointer' : 'default', minWidth: 48 }}
                              onClick={single ? () => openVariant(single) : undefined}
                            >
                              {formatQuantity(total)}
                            </Badge>
                            {single && !single.barcode ? (
                              <Text size="10px" c="orange">
                                sin código
                              </Text>
                            ) : null}
                          </Table.Td>
                        )
                      })}
                      <Table.Td ta="center" fw={600}>
                        {formatQuantity(rowTotal)}
                      </Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
          <Text size="xs" c="dimmed" mt={6}>
            Rojo: agotado · Naranja: en o bajo el stock mínimo. Toque una celda para editar o escanear esa variante.
            {filterAxes.length > 0 && Object.values(filters).every((f) => !f)
              ? ` Las celdas suman todas las opciones de ${filterAxes.map((a) => a.name).join(', ')}.`
              : ''}
          </Text>
        </Card>
      ) : null}

      {model.variants.length > 0 ? (
        <Card withBorder radius="md" padding="sm">
          <Group justify="space-between" mb="xs" wrap="wrap">
            <Text fw={600}>Variantes ({model.variants.length})</Text>
            <SegmentedControl
              size="xs"
              value={listFilter}
              onChange={(v) => setListFilter(v as typeof listFilter)}
              data={[
                { value: 'all', label: 'Todas' },
                { value: 'nocode', label: 'Sin código' },
                { value: 'out', label: 'Agotadas' },
              ]}
            />
          </Group>
          {model.variants.some((v) => v.isActive && !v.barcode) ? (
            <Button
              mb="xs"
              size="xs"
              variant="light"
              color="orange"
              leftSection={<IconBarcode size={14} />}
              onClick={() => {
                const first = model.variants.find((v) => v.isActive && !v.barcode)
                if (first) openVariant(first)
              }}
            >
              Escanear códigos pendientes uno tras otro
            </Button>
          ) : null}
          <ScrollArea>
            <Table striped highlightOnHover style={{ minWidth: 520 }}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Variante</Table.Th>
                  <Table.Th>Código</Table.Th>
                  <Table.Th ta="right">Precio</Table.Th>
                  <Table.Th ta="right">Stock</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {listed.map((v) => (
                  <Table.Tr
                    key={v.productId}
                    style={{ cursor: 'pointer', opacity: v.isActive ? 1 : 0.5 }}
                    onClick={() => openVariant(v)}
                  >
                    <Table.Td>{v.variantLabel ?? v.name}</Table.Td>
                    <Table.Td>
                      {v.barcode ? (
                        <Text size="sm" ff="monospace">
                          {v.barcode}
                        </Text>
                      ) : (
                        <Badge color="orange" variant="light" tt="none">
                          sin código
                        </Badge>
                      )}
                    </Table.Td>
                    <Table.Td ta="right">
                      {formatMoney(v.unitPrice)}
                      {!v.usesModelPrice ? (
                        <Badge ml={4} size="xs" variant="light" tt="none">
                          propio
                        </Badge>
                      ) : null}
                    </Table.Td>
                    <Table.Td ta="right">
                      <Badge variant="light" color={stockColor(v)} tt="none">
                        {formatQuantity(v.stockQuantity)}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Card>
      ) : null}

      <FormDrawer opened={editing} onClose={() => setEditing(false)} title="Editar modelo">
        <ProductModelForm
          initialValues={editInitial}
          typeOptions={typeOptions}
          isEdit
          lockCategory={model.variants.length > 0}
          saving={updateModelMutation.isPending}
          onSubmit={(values) => updateModelMutation.mutate(values)}
        />
      </FormDrawer>

      <FormDrawer
        opened={variant !== null && variantForm !== null}
        onClose={() => {
          setVariant(null)
          setVariantForm(null)
        }}
        title={variant ? `${model.name} · ${variant.variantLabel ?? ''}` : 'Variante'}
      >
        {variant && variantForm ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              saveVariantMutation.mutate({ v: variant, form: variantForm, goNext: false })
            }}
          >
            <Stack gap="sm">
              <Box>
                <TextInput
                  label={codeFormat === 'qr' ? 'Código QR / producto' : 'Código de barras de fábrica'}
                  description="Escanee la etiqueta de esta talla/color. Use Generar solo si no trae código."
                  value={variantForm.barcode}
                  onChange={(e) => setVariantForm({ ...variantForm, barcode: e.currentTarget.value })}
                  rightSection={
                    <IconRefresh
                      size={16}
                      style={{ cursor: 'pointer' }}
                      aria-label="Generar código interno"
                      onClick={() =>
                        setVariantForm({ ...variantForm, barcode: generateProductBarcode(model.name) })
                      }
                    />
                  }
                />
                <Box mt={6}>
                  <BarcodeCapture
                    size="sm"
                    codeFormat={codeFormat}
                    closeOnSuccess
                    onCode={(code) => {
                      setVariantForm((f) => (f ? { ...f, barcode: code.trim() } : f))
                      notifications.show({
                        title: 'Código capturado',
                        message: code,
                        color: 'teal',
                        autoClose: 1500,
                      })
                    }}
                  />
                </Box>
              </Box>
              <TextInput
                label="SKU (opcional)"
                value={variantForm.sku}
                onChange={(e) => setVariantForm({ ...variantForm, sku: e.currentTarget.value })}
              />
              <Switch
                label={`Precio propio (si no, usa el base: ${formatMoney(model.basePrice)})`}
                checked={variantForm.ownPrice}
                onChange={(e) => setVariantForm({ ...variantForm, ownPrice: e.currentTarget.checked })}
              />
              {variantForm.ownPrice ? (
                <MoneyInput
                  label="Precio de esta variante"
                  value={variantForm.price}
                  onChange={(value) => setVariantForm({ ...variantForm, price: value })}
                />
              ) : null}
              <Group grow>
                <NumberInput
                  label="Stock"
                  min={0}
                  decimalScale={4}
                  value={variantForm.stockQuantity}
                  onChange={(value) => setVariantForm({ ...variantForm, stockQuantity: value })}
                />
                <NumberInput
                  label="Stock mínimo"
                  min={0}
                  decimalScale={4}
                  value={variantForm.minStockQuantity}
                  onChange={(value) => setVariantForm({ ...variantForm, minStockQuantity: value })}
                />
              </Group>
              <Switch
                label="Activa (se vende)"
                checked={variantForm.isActive}
                onChange={(e) => setVariantForm({ ...variantForm, isActive: e.currentTarget.checked })}
              />
              <Button type="submit" fullWidth loading={saveVariantMutation.isPending}>
                Guardar
              </Button>
              {model.variants.some((v) => v.isActive && !v.barcode && v.productId !== variant.productId) ? (
                <Button
                  type="button"
                  variant="light"
                  fullWidth
                  loading={saveVariantMutation.isPending}
                  onClick={() => saveVariantMutation.mutate({ v: variant, form: variantForm, goNext: true })}
                >
                  Guardar y siguiente sin código
                </Button>
              ) : null}
              <Text size="xs" c="dimmed">
                El stock normalmente sube con Compras y baja con Ventas; edítelo aquí solo para ajustes o carga
                inicial.
              </Text>
            </Stack>
          </form>
        ) : null}
      </FormDrawer>
    </Stack>
  )
}
