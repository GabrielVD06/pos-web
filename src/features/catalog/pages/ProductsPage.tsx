import {
  ActionIcon,
  Alert,
  Autocomplete,
  Box,
  Button,
  FileInput,
  Group,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  Ingredient,
  ProductBundle,
  ProductListItem,
  ProductRecipe,
  ProductSpecifications,
  ProductType,
  ProductTypeAttribute,
  TenantSettings,
} from '../../../api/types'
import { useStockControlMode } from '../../../hooks/useStockControlMode'
import { formatQuantity } from '../../../lib/quantity'
import { EntityCard } from '../../../components/crud/EntityCard'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import {
  actionsColumn,
  activeColumn,
  moneyColumn,
  nameColumn,
} from '../../../components/data-table/tableColumns'
import type { ColumnDef } from '../../../components/data-table/types'
import { MoneyInput } from '../../../components/shared/MoneyInput'
import { PageHeader } from '../../../components/shared/PageHeader'
import { ProductBarcodeLabel } from '../../../components/shared/ProductBarcodeLabel'
import { formatMoney } from '../../../lib/money'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { E_PRODUCT_TYPE_LABEL, E_PRODUCT_TYPES, EProductType } from '../../../lib/enums'
import { formDrawerSelectComboboxProps } from '../../../lib/formDrawerSelect'
import {
  onProductImageError,
  removeProductImage,
  resolveProductImageUrl,
  uploadProductImage,
} from '../../../lib/productImage'

type BundleLineForm = {
  componentProductId: string
  quantity: number
}

export function ProductsPage() {
  const navigate = useNavigate()
  const [drawer, setDrawer] = useState<'create' | ProductListItem | null>(null)
  const [bundleLines, setBundleLines] = useState<BundleLineForm[]>([])
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const invalidate = useInvalidate(['products', 'productTypes'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<ProductListItem>('products', '/api/Products', list)

  const typesQuery = useQuery({
    queryKey: ['productTypes', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductType>>(
        buildListUrl('/api/ProductTypes', optionsListQuery('name')),
      )
      return data.items.filter((t) => t.isActive)
    },
  })

  const { inventoryEnabled: inventoryEnabledFlag, productUnitsEnabled: productUnitsFlag } =
    useStockControlMode()
  const inventoryEnabled = inventoryEnabledFlag === true
  const productUnitsEnabled = productUnitsFlag === true
  const inventoryEnabledRef = useRef(inventoryEnabled)
  inventoryEnabledRef.current = inventoryEnabled

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })
  const barcodesEnabled = settingsQuery.data?.barcodesEnabled !== false
  const codeFormat = settingsQuery.data?.productCodeFormat === 1 ? 'qr' : 'barcode'

  const ingredientsQuery = useQuery({
    queryKey: ['ingredients', 'options'],
    enabled: inventoryEnabled,
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Ingredient>>(
        buildListUrl('/api/Ingredients', optionsListQuery('name')),
      )
      return data.items.filter((i) => i.isActive)
    },
  })

  const componentProductsQuery = useQuery({
    queryKey: ['products', 'bundle-components'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductListItem>>(
        buildListUrl('/api/Products', { ...optionsListQuery('name'), pageSize: 200 }),
      )
      return data.items.filter(
        (p) => p.isActive && p.compositionType !== EProductType.Bundle,
      )
    },
  })

  const typeOptions = useMemo(
    () => typesQuery.data?.map((t) => ({ value: t.id, label: t.name })) ?? [],
    [typesQuery.data],
  )

  const ingredientOptions = useMemo(
    () => ingredientsQuery.data?.map((i) => ({ value: i.id, label: i.name })) ?? [],
    [ingredientsQuery.data],
  )

  const form = useForm({
    initialValues: {
      name: '',
      description: '',
      barcode: '',
      sku: '',
      brand: '',
      unitOfMeasure: 'und',
      size: '',
      color: '',
      minStockQuantity: 0,
      taxPercent: 19,
      stockQuantity: 0,
      compositionType: String(EProductType.Resale),
      productTypeId: '',
      unitPrice: 0,
      costPrice: 0,
      resaleIngredientId: '',
      resaleQuantity: 1,
      isActive: true,
    },
    validate: {
      name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      productTypeId: (v) => (!v ? 'Seleccione una categoría' : null),
      resaleIngredientId: (v, values) =>
        inventoryEnabledRef.current &&
        values.compositionType === String(EProductType.Resale) &&
        !v
          ? 'Seleccione un ingrediente'
          : null,
    },
  })

  const isResale = form.values.compositionType === String(EProductType.Resale)
  const isBundle = form.values.compositionType === String(EProductType.Bundle)
  const editingItem = drawer !== 'create' && drawer ? drawer : null

  const [specValues, setSpecValues] = useState<Record<string, string>>({})
  const specTypeId = drawer ? form.values.productTypeId : ''
  const specDefsQuery = useQuery({
    queryKey: ['productTypeAttributes', specTypeId],
    enabled: Boolean(specTypeId),
    queryFn: async () => {
      const { data } = await api.get<ProductTypeAttribute[]>(
        `/api/catalog-attributes/product-types/${specTypeId}`,
      )
      return data
    },
  })
  const specDefs = useMemo(
    () => (specTypeId ? (specDefsQuery.data ?? []).filter((a) => !a.isVariant) : []),
    [specTypeId, specDefsQuery.data],
  )

  const componentProductOptions = useMemo(() => {
    const excludeId = editingItem?.id
    return (
      componentProductsQuery.data
        ?.filter((p) => p.id !== excludeId)
        .map((p) => ({
          value: p.id,
          label: `${p.name} (${E_PRODUCT_TYPE_LABEL[p.compositionType] ?? '—'})`,
        })) ?? []
    )
  }, [componentProductsQuery.data, editingItem?.id])

  const bundleReferencePrice = useMemo(() => {
    const byId = new Map(componentProductsQuery.data?.map((p) => [p.id, p.unitPrice]) ?? [])
    return bundleLines.reduce((sum, line) => {
      if (!line.componentProductId) return sum
      return sum + (byId.get(line.componentProductId) ?? 0) * line.quantity
    }, 0)
  }, [bundleLines, componentProductsQuery.data])

  const editingProductQuery = useQuery({
    queryKey: ['products', 'detail', editingItem?.id],
    enabled: Boolean(editingItem),
    queryFn: async () => {
      const { data } = await api.get<ProductListItem>(`/api/Products/${editingItem!.id}`)
      return data
    },
  })

  const displayCostPrice = editingProductQuery.data?.costPrice ?? editingItem?.costPrice ?? 0

  const existingImageUrl =
    editingProductQuery.data?.imageUrl ?? (editingItem ? editingItem.imageUrl : null)

  const displayImageUrl = useMemo(() => {
    if (previewUrl) return previewUrl
    if (removeImage) return resolveProductImageUrl(null)
    return resolveProductImageUrl(existingImageUrl)
  }, [previewUrl, removeImage, existingImageUrl])

  const hasStoredImage = Boolean(existingImageUrl) && !removeImage

  const resetImageState = useCallback(() => {
    setPreviewUrl((current) => {
      if (current?.startsWith('blob:')) URL.revokeObjectURL(current)
      return null
    })
    setImageFile(null)
    setRemoveImage(false)
  }, [])

  useEffect(() => () => resetImageState(), [resetImageState])

  const closeDrawer = () => {
    resetImageState()
    setBundleLines([])
    setDrawer(null)
  }

  const handleImageSelect = (file: File | null) => {
    setPreviewUrl((current) => {
      if (current?.startsWith('blob:')) URL.revokeObjectURL(current)
      return file ? URL.createObjectURL(file) : null
    })
    setImageFile(file)
    setRemoveImage(false)
  }

  const openCreate = () => {
    resetImageState()
    setSpecValues({})
    setBundleLines([{ componentProductId: '', quantity: 1 }])
    form.setValues({
      name: '',
      description: '',
      barcode: '',
      sku: '',
      brand: '',
      unitOfMeasure: 'und',
      size: '',
      color: '',
      minStockQuantity: 0,
      taxPercent: 19,
      stockQuantity: 0,
      compositionType: String(productUnitsEnabled ? EProductType.Resale : EProductType.Prepared),
      productTypeId: typeOptions[0]?.value ?? '',
      unitPrice: 0,
      costPrice: 0,
      resaleIngredientId: '',
      resaleQuantity: 1,
      isActive: true,
    })
    setDrawer('create')
  }

  useEffect(() => {
    if (drawer !== 'create' || typeOptions.length === 0) return
    if (!form.values.productTypeId) {
      form.setFieldValue('productTypeId', typeOptions[0].value)
    }
  }, [drawer, typeOptions, form.values.productTypeId, form.setFieldValue])

  const openEdit = async (item: ProductListItem) => {
    resetImageState()
    setSpecValues({})
    void api
      .get<ProductSpecifications>(`/api/product-specifications/${item.id}`)
      .then(({ data }) =>
        setSpecValues(
          Object.fromEntries(data.specifications.map((s) => [s.catalogAttributeId, s.value ?? ''])),
        ),
      )
      .catch(() => setSpecValues({}))
    let resaleIngredientId = ''
    let resaleQuantity = 1
    let nextBundleLines: BundleLineForm[] = [{ componentProductId: '', quantity: 1 }]

    if (item.compositionType === EProductType.Resale && inventoryEnabled) {
      try {
        const { data } = await api.get<ProductRecipe>(`/api/Products/${item.id}/recipe`)
        resaleIngredientId = data.lines[0]?.ingredientId ?? ''
        resaleQuantity = data.lines[0]?.quantity ?? 1
      } catch {
        notifications.show({
          title: 'No se pudo cargar la receta',
          message: 'Los detalles del ingrediente pueden faltar hasta que guarde de nuevo.',
          color: 'yellow',
        })
      }
    }

    if (item.compositionType === EProductType.Bundle) {
      try {
        const { data } = await api.get<ProductBundle>(`/api/Products/${item.id}/bundle`)
        nextBundleLines =
          data.lines.length > 0
            ? data.lines.map((line) => ({
                componentProductId: line.componentProductId,
                quantity: line.quantity,
              }))
            : [{ componentProductId: '', quantity: 1 }]
      } catch {
        notifications.show({
          title: 'No se pudo cargar el combo',
          message: 'Los productos incluidos pueden faltar hasta que guarde de nuevo.',
          color: 'yellow',
        })
      }
    }

    setBundleLines(nextBundleLines)

    form.setValues({
      name: item.name,
      description: item.description ?? '',
      barcode: item.barcode ?? '',
      sku: item.sku ?? '',
      brand: item.brand ?? '',
      unitOfMeasure: item.unitOfMeasure ?? 'und',
      size: item.size ?? '',
      color: item.color ?? '',
      minStockQuantity: item.minStockQuantity ?? 0,
      taxPercent: item.taxPercent ?? 19,
      stockQuantity: item.stockQuantity ?? 0,
      compositionType: String(item.compositionType),
      productTypeId: item.productTypeId,
      unitPrice: item.unitPrice,
      costPrice: item.costPrice ?? 0,
      resaleIngredientId,
      resaleQuantity,
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const isResalePayload = form.values.compositionType === String(EProductType.Resale)
      const isBundlePayload = form.values.compositionType === String(EProductType.Bundle)
      const normalizedBundleLines = bundleLines
        .filter((line) => line.componentProductId)
        .map((line, index) => ({
          componentProductId: line.componentProductId,
          quantity: Number(line.quantity) || 1,
          sortOrder: index,
        }))

      if (isBundlePayload && normalizedBundleLines.length === 0) {
        throw new Error('Agregue al menos un producto al combo.')
      }

      const payload = {
        name: form.values.name.trim(),
        description: form.values.description.trim() || null,
        barcode: form.values.barcode.trim() || null,
        sku: form.values.sku.trim() || null,
        brand: form.values.brand.trim() || null,
        unitOfMeasure: form.values.unitOfMeasure.trim() || 'und',
        size: form.values.size.trim() || null,
        color: form.values.color.trim() || null,
        minStockQuantity: Number(form.values.minStockQuantity) || 0,
        taxPercent: Number(form.values.taxPercent) || 0,
        stockQuantity: Number(form.values.stockQuantity) || 0,
        compositionType: Number(form.values.compositionType),
        productTypeId: form.values.productTypeId,
        unitPrice: Number(form.values.unitPrice),
        ...(!inventoryEnabled
          ? { costPrice: Number(form.values.costPrice) || 0 }
          : {}),
        ...(isResalePayload && inventoryEnabled && form.values.resaleIngredientId
          ? {
              resaleIngredientId: form.values.resaleIngredientId,
              resaleQuantity: Number(form.values.resaleQuantity) || 1,
            }
          : {}),
        ...(isBundlePayload ? { bundleLines: normalizedBundleLines } : {}),
      }
      let product: ProductListItem
      if (drawer === 'create') {
        const { data } = await api.post<ProductListItem>('/api/Products', payload)
        product = data
      } else {
        const { data } = await api.put<ProductListItem>(`/api/Products/${drawer!.id}`, {
          ...payload,
          isActive: form.values.isActive,
        })
        product = data
      }

      if (removeImage) {
        await removeProductImage(product.id)
      } else if (imageFile) {
        await uploadProductImage(product.id, imageFile)
      }

      if (specDefs.length > 0) {
        await api.put(
          `/api/product-specifications/${product.id}`,
          specDefs.map((s) => ({ catalogAttributeId: s.catalogAttributeId, value: specValues[s.catalogAttributeId] ?? '' })),
        )
      }

      return product
    },
    onSuccess: (data) => {
      const message =
        data.compositionType === EProductType.Prepared
          ? inventoryEnabled
            ? 'Producto guardado. Abra la página de receta para agregar ingredientes.'
            : 'Producto guardado.'
          : data.compositionType === EProductType.Bundle
            ? 'Combo guardado con sus productos incluidos.'
            : inventoryEnabled
              ? 'Producto y vínculo de inventario guardados.'
              : 'Producto guardado.'
      notifications.show({
        title: 'Guardado',
        message,
        color: 'teal',
      })
      closeDrawer()
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/Products/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<ProductListItem>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      {
        key: 'image',
        header: 'Imagen',
        filter: 'none',
        align: 'center',
        width: 72,
        render: (row) => (
          <Box
            component="img"
            src={resolveProductImageUrl(row.imageUrl)}
            alt=""
            w={60}
            h={60}
            style={{
              objectFit: 'cover',
              borderRadius: '50%',
              display: 'block',
              margin: '0 auto',
            }}
            onError={onProductImageError}
          />
        ),
      },
      nameColumn<ProductListItem>(),
      {
        key: 'description',
        header: 'Descripción',
        sortKey: 'description',
        filter: 'text',
        render: (row) => row.description ?? '—',
      },
      {
        key: 'compositionType',
        header: 'Tipo',
        sortKey: 'compositiontype',
        filter: 'select',
        filterKey: 'compositionType',
        filterOptions: [...E_PRODUCT_TYPES],
        render: (row) => E_PRODUCT_TYPE_LABEL[row.compositionType] ?? '—',
      },
      {
        key: 'productTypeName',
        header: 'Categoría',
        sortKey: 'producttypename',
        filter: 'text',
        filterKey: 'productTypeName',
        render: (row) => row.productTypeName,
      },
      moneyColumn<ProductListItem>(
        'unitPrice',
        'Precio unitario',
        'unitprice',
        'unitPrice',
        (row) => formatMoney(row.unitPrice),
      ),
      moneyColumn<ProductListItem>(
        'costPrice',
        inventoryEnabled ? 'Precio de costo' : 'Costo',
        'costprice',
        'costPrice',
        (row) => formatMoney(row.costPrice),
      ),
      ...(productUnitsEnabled
        ? [
            {
              key: 'stockQuantity',
              header: 'Stock',
              sortKey: 'stockquantity',
              filter: 'text' as const,
              filterKey: 'stockQuantity',
              align: 'right' as const,
              render: (row: ProductListItem) => formatQuantity(row.stockQuantity ?? 0),
            } satisfies ColumnDef<ProductListItem>,
          ]
        : []),
      activeColumn<ProductListItem>(),
      actionsColumn(openEdit, onDelete, {
        onRecipe: (row) => navigate(`/products/${row.id}/recipe`),
        showRecipe: (row) =>
          inventoryEnabled && row.compositionType === EProductType.Prepared,
        deleteLabel: 'Desactivar',
      }),
    ]
  }, [deleteMutation, navigate, inventoryEnabled, productUnitsEnabled])

  return (
    <Stack gap="md">
      <PageHeader title="Productos" description="Artículos del menú y precios" />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo producto"
        includeInactive={list.state.includeInactive}
        onIncludeInactiveChange={list.setIncludeInactive}
      />
      <PagedEntityView
        loading={listQuery.isLoading}
        error={listQuery.isError}
        onRetry={() => void listQuery.refetch()}
        data={listQuery.data}
        columns={columns}
        listState={list.state}
        onToggleSort={list.toggleSort}
        onColumnFilter={list.setColumnFilter}
        onClearColumnFilters={list.clearColumnFilters}
        onSearchChange={list.setSearch}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
        renderCard={(item) => (
          <EntityCard
            key={item.id}
            badges={
              <Box
                component="img"
                src={resolveProductImageUrl(item.imageUrl)}
                alt=""
                w={60}
                h={60}
                style={{
                  objectFit: 'cover',
                  borderRadius: '50%',
                  display: 'block',
                  flexShrink: 0,
                }}
                onError={onProductImageError}
              />
            }
            title={item.name}
            subtitle={item.description ?? undefined}
            inactive={!item.isActive}
            meta={
              <span style={{ fontSize: 12, color: 'var(--mantine-color-dimmed)' }}>
                {E_PRODUCT_TYPE_LABEL[item.compositionType]} · {item.productTypeName}
                {' · '}
                {formatMoney(item.unitPrice)}
              </span>
            }
            onEdit={() => void openEdit(item)}
            onRecipe={
              inventoryEnabled && item.compositionType === EProductType.Prepared
                ? () => navigate(`/products/${item.id}/recipe`)
                : undefined
            }
            onDelete={() => {
              if (window.confirm(`¿Desactivar "${item.name}"?`)) deleteMutation.mutate(item.id)
            }}
            deleteLabel="Desactivar"
          />
        )}
      />

      <FormDrawer
        opened={drawer !== null}
        onClose={closeDrawer}
        title={drawer === 'create' ? 'Nuevo producto' : 'Editar producto'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <Stack gap="xs">
              <Text size="sm" fw={500}>
                Imagen del producto
              </Text>
              <Box
                component="img"
                src={displayImageUrl}
                alt={form.values.name || 'Producto'}
                w="100%"
                maw={280}
                mah={200}
                mx="auto"
                style={{ objectFit: 'contain', borderRadius: 8, display: 'block' }}
                onError={onProductImageError}
              />
              <FileInput
                label="Subir imagen"
                description="JPEG, PNG, WebP o GIF. Máx. 5 MB."
                accept="image/png,image/jpeg,image/webp,image/gif"
                value={imageFile}
                onChange={handleImageSelect}
                clearable
              />
              {hasStoredImage || imageFile ? (
                <Group gap="xs">
                  <Button
                    type="button"
                    variant="light"
                    color="red"
                    size="xs"
                    onClick={() => {
                      handleImageSelect(null)
                      setRemoveImage(true)
                    }}
                  >
                    Quitar imagen
                  </Button>
                </Group>
              ) : null}
            </Stack>
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            {barcodesEnabled ? (
              <ProductBarcodeLabel
                productName={form.values.name}
                barcode={form.values.barcode}
                savedBarcode={drawer && drawer !== 'create' ? drawer.barcode : null}
                codeFormat={codeFormat}
                onBarcodeChange={(next) => form.setFieldValue('barcode', next)}
              />
            ) : null}
            <Textarea label="Descripción" minRows={2} {...form.getInputProps('description')} />
            <Select
              label="Composición"
              description={
                inventoryEnabled
                  ? 'Preparado: receta con ingredientes. Reventa: un artículo de inventario. Combo: promoción con varios productos del menú.'
                  : 'Preparado o reventa sin control de inventario. Combo: promoción con varios productos del menú.'
              }
              data={[...E_PRODUCT_TYPES]}
              required
              allowDeselect={false}
              comboboxProps={formDrawerSelectComboboxProps}
              {...form.getInputProps('compositionType')}
              onChange={(value) => {
                form.setFieldValue('compositionType', value ?? String(EProductType.Prepared))
                if (value === String(EProductType.Prepared)) {
                  form.setFieldValue('resaleIngredientId', '')
                  form.setFieldValue('resaleQuantity', 1)
                  setBundleLines([])
                } else if (value === String(EProductType.Resale)) {
                  setBundleLines([])
                } else if (value === String(EProductType.Bundle)) {
                  form.setFieldValue('resaleIngredientId', '')
                  form.setFieldValue('resaleQuantity', 1)
                  setBundleLines([{ componentProductId: '', quantity: 1 }])
                }
              }}
            />
            {isResale && inventoryEnabled ? (
              <>
                <Select
                  label="Artículo de inventario"
                  description="Cada venta usa una unidad de este ingrediente."
                  data={ingredientOptions}
                  required
                  searchable
                  comboboxProps={formDrawerSelectComboboxProps}
                  disabled={ingredientOptions.length === 0}
                  placeholder={
                    ingredientsQuery.isLoading ? 'Cargando…' : 'Cree un ingrediente primero'
                  }
                  {...form.getInputProps('resaleIngredientId')}
                />
                <NumberInput
                  label="Cantidad por venta"
                  description="Los productos de reventa siempre descuentan exactamente 1 unidad por venta."
                  min={1}
                  max={1}
                  allowDecimal={false}
                  value={1}
                  readOnly
                  styles={{ input: { cursor: 'default' } }}
                />
              </>
            ) : isResale && productUnitsEnabled ? (
              <Alert variant="light" color="teal" title="Mercancía">
                La compra al proveedor aumenta el stock. La venta de mostrador lo descuenta.
              </Alert>
            ) : isResale && !inventoryEnabled ? (
              <Alert variant="light" color="gray" title="Sin inventario">
                Este local no usa inventario. La reventa se vende sin descontar existencias.
              </Alert>
            ) : isBundle ? (
              <Stack gap="xs">
                <Text size="sm" fw={500}>
                  Productos incluidos
                </Text>
                <Text size="xs" c="dimmed">
                  Elija productos existentes (preparados o reventa). El precio del combo es independiente
                  de la suma de sus partes.
                  {bundleReferencePrice > 0
                    ? ` Referencia si se vendieran por separado: ${formatMoney(bundleReferencePrice)}.`
                    : ''}
                </Text>
                {bundleLines.map((line, index) => (
                  <Group key={index} align="flex-end" wrap="nowrap">
                    <Select
                      label={index === 0 ? 'Producto' : undefined}
                      placeholder={
                        componentProductsQuery.isLoading ? 'Cargando…' : 'Seleccione un producto'
                      }
                      data={componentProductOptions}
                      searchable
                      required
                      flex={1}
                      comboboxProps={formDrawerSelectComboboxProps}
                      value={line.componentProductId || null}
                      onChange={(value) => {
                        setBundleLines((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, componentProductId: value ?? '' }
                              : row,
                          ),
                        )
                      }}
                    />
                    <NumberInput
                      label={index === 0 ? 'Cant.' : undefined}
                      min={0.0001}
                      allowDecimal
                      decimalScale={2}
                      w={88}
                      value={line.quantity}
                      onChange={(value) => {
                        setBundleLines((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, quantity: typeof value === 'number' ? value : 1 }
                              : row,
                          ),
                        )
                      }}
                    />
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Quitar producto"
                      disabled={bundleLines.length <= 1}
                      onClick={() =>
                        setBundleLines((current) => current.filter((_, rowIndex) => rowIndex !== index))
                      }
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                ))}
                <Button
                  type="button"
                  variant="light"
                  size="xs"
                  disabled={componentProductOptions.length === 0}
                  onClick={() =>
                    setBundleLines((current) => [...current, { componentProductId: '', quantity: 1 }])
                  }
                >
                  Agregar producto
                </Button>
              </Stack>
            ) : inventoryEnabled ? (
              <Alert variant="light" color="blue" title="Ingredientes">
                Después de guardar, use la acción de receta en la fila del producto para agregar
                ingredientes y calcular el precio de costo.
              </Alert>
            ) : (
              <Alert variant="light" color="gray" title="Sin inventario">
                Este local no usa inventario. Los preparados se venden sin receta; indique un costo
                opcional si lo necesita en reportes.
              </Alert>
            )}
            <TextInput
              label="SKU"
              description="Referencia interna opcional (no sustituye el código de barras de venta)."
              {...form.getInputProps('sku')}
            />
            <TextInput label="Marca" {...form.getInputProps('brand')} />
            {editingItem?.productModelId ? (
              <Alert variant="light" color="blue" title={`Variante: ${editingItem.variantLabel ?? ''}`}>
                Este producto es una variante de un modelo. Nombre, marca, IVA y precio base se administran
                desde{' '}
                <Link to={`/product-models/${editingItem.productModelId}`}>el modelo</Link>; aquí puede ajustar
                código, stock o imagen.
              </Alert>
            ) : (
              <Alert variant="light" color="gray" title="¿Llega en varias tallas, colores o medidas?">
                Créelo en <Link to="/product-models">Modelos y variantes</Link>: se genera una variante por
                combinación (Color × Talla, Medida × Material), cada una con su código de fábrica y su stock.
              </Alert>
            )}
            <TextInput label="Unidad" placeholder="und, par, m, kg" {...form.getInputProps('unitOfMeasure')} />
            {specDefs.length > 0 ? (
              <Stack gap={6}>
                <Text size="sm" fw={500}>
                  Especificaciones
                </Text>
                <SimpleGrid cols={2} spacing="xs">
                  {specDefs.map((spec) => (
                    <Autocomplete
                      key={spec.catalogAttributeId}
                      label={spec.name}
                      data={spec.values.filter((v) => v.isActive).map((v) => v.value)}
                      value={specValues[spec.catalogAttributeId] ?? ''}
                      onChange={(value) =>
                        setSpecValues((current) => ({ ...current, [spec.catalogAttributeId]: value }))
                      }
                      comboboxProps={formDrawerSelectComboboxProps}
                    />
                  ))}
                </SimpleGrid>
              </Stack>
            ) : null}
            <Group grow>
              <NumberInput label="IVA incluido (%)" min={0} max={100} decimalScale={2} {...form.getInputProps('taxPercent')} />
              <NumberInput label="Stock" min={0} decimalScale={4} {...form.getInputProps('stockQuantity')} />
              <NumberInput label="Stock mínimo" min={0} decimalScale={4} {...form.getInputProps('minStockQuantity')} />
            </Group>
            <Select
              label="Categoría"
              description="Agrupe la mercancía (ropa, ferretería, abarrotes). Administre más en Tipos de producto."
              data={typeOptions}
              required
              searchable
              comboboxProps={formDrawerSelectComboboxProps}
              disabled={typeOptions.length === 0}
              placeholder={typesQuery.isLoading ? 'Cargando…' : 'Cree una categoría primero'}
              {...form.getInputProps('productTypeId')}
            />
            <MoneyInput label="Precio unitario" {...form.getInputProps('unitPrice')} />
            {!inventoryEnabled ? (
              <MoneyInput
                label="Costo"
                description={
                  isBundle
                    ? 'Opcional. Costo de este combo (no se suma el de los productos incluidos). Vacío equivale a 0. Se usa en reportes y margen.'
                    : 'Opcional. Vacío equivale a 0. Se usa en reportes y margen mientras el inventario está desactivado.'
                }
                min={0}
                precision={2}
                {...form.getInputProps('costPrice')}
              />
            ) : editingItem !== null ? (
              <MoneyInput
                label="Precio de costo"
                description={
                  isResale ? (
                    displayCostPrice === 0 ? (
                      <>
                        Según el costo unitario del ingrediente vinculado. Si muestra $0, defina un costo
                        unitario en el ingrediente en Inventario.
                      </>
                    ) : (
                      'Según el costo unitario del ingrediente vinculado.'
                    )
                  ) : isBundle ? (
                    'Suma del costo de los productos incluidos.'
                  ) : (
                    <>
                      Calculado desde la{' '}
                      <Text
                        component={Link}
                        to={`/products/${editingItem.id}/recipe`}
                        size="sm"
                        c="teal"
                        span
                      >
                        receta de ingredientes
                      </Text>
                      .
                    </>
                  )
                }
                value={displayCostPrice}
                readOnly
                precision={2}
                styles={{ input: { cursor: 'default' } }}
              />
            ) : null}
            {editingItem !== null && (
              <Switch label="Activo" {...form.getInputProps('isActive', { type: 'checkbox' })} />
            )}
            <Button
              type="submit"
              fullWidth
              loading={saveMutation.isPending}
              disabled={
                typeOptions.length === 0 ||
                (isResale && inventoryEnabled && ingredientOptions.length === 0) ||
                (isBundle &&
                  (componentProductOptions.length === 0 ||
                    bundleLines.every((line) => !line.componentProductId)))
              }
            >
              Guardar
            </Button>
          </Stack>
        </form>
      </FormDrawer>
    </Stack>
  )
}
