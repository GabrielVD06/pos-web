import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Group,
  NumberInput,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  Ingredient,
  IngredientCategory,
  ProductRecipe,
  SetProductRecipeLine,
} from '../../../api/types'
import { useInventoryEnabled } from '../../../hooks/useInventoryEnabled'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { E_PRODUCT_TYPE_LABEL, EProductType, INGREDIENT_UNIT_LABEL } from '../../../lib/enums'
import {
  formatMoney,
  isValidRecipeQuantity,
  lineCost,
  MIN_RECIPE_QUANTITY,
  parseRecipeQuantity,
  totalCost,
} from '../../../lib/recipeCost'

type DraftLine = {
  ingredientId: string
  ingredientName: string
  ingredientCategoryId: string
  ingredientCategoryName: string
  unit: number
  unitCost: number | null
  quantity: number
}

function ingredientToDraft(ingredient: Ingredient, quantity = 1): DraftLine {
  return {
    ingredientId: ingredient.id,
    ingredientName: ingredient.name,
    ingredientCategoryId: ingredient.ingredientCategoryId,
    ingredientCategoryName: ingredient.ingredientCategoryName,
    unit: ingredient.unit,
    unitCost: ingredient.unitCost,
    quantity,
  }
}

function recipeToDraft(recipe: ProductRecipe, isResale: boolean): DraftLine[] {
  return recipe.lines.map((line) => ({
    ingredientId: line.ingredientId,
    ingredientName: line.ingredientName,
    ingredientCategoryId: line.ingredientCategoryId,
    ingredientCategoryName: line.ingredientCategoryName,
    unit: line.unit,
    unitCost: line.unitCost,
    quantity: isResale ? 1 : line.quantity,
  }))
}

export function ProductRecipePage() {
  const { productId } = useParams<{ productId: string }>()
  const navigate = useNavigate()
  const invalidateProducts = useInvalidate(['products'])
  const [categoryFilter, setCategoryFilter] = useState<string | null>('all')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState<DraftLine[] | null>(null)
  const [initialized, setInitialized] = useState(false)

  const { inventoryEnabled: inventoryEnabledFlag } = useInventoryEnabled()
  const inventoryEnabled = inventoryEnabledFlag === true

  const recipeQuery = useQuery({
    queryKey: ['productRecipe', productId],
    enabled: Boolean(productId),
    queryFn: async () => {
      const { data } = await api.get<ProductRecipe>(`/api/Products/${productId}/recipe`)
      return data
    },
  })

  const compositionType = recipeQuery.data?.compositionType ?? EProductType.Prepared
  const isResale = compositionType === EProductType.Resale
  const kindLabel = E_PRODUCT_TYPE_LABEL[compositionType] ?? 'Producto'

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

  const categoriesQuery = useQuery({
    queryKey: ['ingredientCategories', 'options'],
    enabled: inventoryEnabled,
    queryFn: async () => {
      const { data } = await api.get<PagedResult<IngredientCategory>>(
        buildListUrl('/api/IngredientCategories', optionsListQuery('name')),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  useEffect(() => {
    if (recipeQuery.isSuccess && recipeQuery.data && !initialized) {
      setDraft(recipeToDraft(recipeQuery.data, recipeQuery.data.compositionType === EProductType.Resale))
      setInitialized(true)
    }
  }, [recipeQuery.isSuccess, recipeQuery.data, initialized])

  const lines = draft ?? []
  const costPrice = useMemo(
    () => totalCost(lines.map((l) => ({ quantity: l.quantity, unitCost: l.unitCost }))),
    [lines],
  )

  const unitPrice = recipeQuery.data?.unitPrice ?? 0
  const margin = unitPrice - costPrice

  const selectedIds = useMemo(() => new Set(lines.map((l) => l.ingredientId)), [lines])

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'Todas las categorías' },
      ...(categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []),
    ],
    [categoriesQuery.data],
  )

  const availableIngredients = useMemo(() => {
    const all = ingredientsQuery.data ?? []
    const term = search.trim().toLowerCase()
    return all
      .filter((i) => isResale || !selectedIds.has(i.id))
      .filter((i) => categoryFilter === 'all' || i.ingredientCategoryId === categoryFilter)
      .filter((i) => !term || i.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [ingredientsQuery.data, selectedIds, categoryFilter, search, isResale])

  const addIngredient = (ingredient: Ingredient) => {
    const line = ingredientToDraft(ingredient, 1)
    if (isResale) {
      setDraft([line])
      return
    }
    setDraft((prev) => [...(prev ?? []), line])
  }

  const updateQuantity = (ingredientId: string, quantity: number) => {
    if (!isValidRecipeQuantity(quantity)) return
    setDraft((prev) =>
      (prev ?? []).map((line) =>
        line.ingredientId === ingredientId ? { ...line, quantity } : line,
      ),
    )
  }

  const removeLine = (ingredientId: string) => {
    setDraft((prev) => (prev ?? []).filter((line) => line.ingredientId !== ingredientId))
  }

  const hasInvalidQuantity = lines.some((line) => !isValidRecipeQuantity(line.quantity))
  const hasNoIngredients = lines.length === 0
  const canSave =
    !hasInvalidQuantity && (!hasNoIngredients || !inventoryEnabled)

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        lines: lines.map(
          (line): SetProductRecipeLine => ({
            ingredientId: line.ingredientId,
            quantity: isResale ? 1 : line.quantity,
          }),
        ),
      }
      const { data } = await api.put<ProductRecipe>(`/api/Products/${productId}/recipe`, payload)
      return data
    },
    onSuccess: (data) => {
      setDraft(recipeToDraft(data, data.compositionType === EProductType.Resale))
      invalidateProducts()
      notifications.show({ title: 'Guardado', message: 'Receta actualizada', color: 'teal' })
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const handleSave = () => {
    if (hasNoIngredients && inventoryEnabled) {
      notifications.show({
        title: 'Faltan ingredientes',
        message: 'Agregue al menos un ingrediente antes de guardar.',
        color: 'red',
      })
      return
    }
    if (hasInvalidQuantity) {
      notifications.show({
        title: 'Cantidad no válida',
        message: 'Cada ingrediente debe tener una cantidad mayor que cero.',
        color: 'red',
      })
      return
    }
    saveMutation.mutate()
  }

  if (!productId) {
    return <Text>Producto no válido.</Text>
  }

  const recipeDescription = !inventoryEnabled
    ? 'Este local no usa inventario. Puede dejar la receta vacía.'
    : isResale
      ? 'Vincule exactamente un artículo de inventario (cantidad 1 por venta). Cambie el artículo desde la lista de la izquierda.'
      : 'Agregue al menos un ingrediente y cantidades para calcular el precio de costo.'

  return (
    <Stack gap="md">
      {!inventoryEnabled ? (
        <Alert variant="light" color="gray" title="Inventario desactivado">
          En Configuración del local puede volver a activar inventario e ingredientes.
        </Alert>
      ) : null}
      <PageHeader
        title={recipeQuery.data?.productName ?? 'Receta del producto'}
        description={
          <>
            <Badge variant="light" size="sm" mb={4}>
              {kindLabel}
            </Badge>
            <Text size="sm" c="dimmed" component="span" display="block">
              {recipeDescription}
            </Text>
          </>
        }
        actions={
          <Button variant="default" component={Link} to="/products">
            Volver a productos
          </Button>
        }
      />

      <Paper withBorder p="md" radius="md" bg="var(--mantine-color-teal-light)">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <Stack gap={4}>
            <Text size="xs" tt="uppercase" fw={600} c="dimmed">
              Precio de costo (receta)
            </Text>
            <Title order={2}>{formatMoney(costPrice)}</Title>
          </Stack>
          <Stack gap={4} align="flex-end">
            <Text size="sm" c="dimmed">
              Precio de venta: {formatMoney(unitPrice)}
            </Text>
            <Text size="sm" fw={600} c={margin >= 0 ? 'teal' : 'red'}>
              Margen: {formatMoney(margin)}
            </Text>
          </Stack>
        </Group>
      </Paper>

      <Group align="flex-start" grow preventGrowOverflow={false} wrap="wrap">
        <Card withBorder radius="md" padding="md" style={{ flex: '1 1 280px', minWidth: 280 }}>
          <Stack gap="sm">
            <Text fw={600} size="sm">
              {isResale ? 'Artículo de inventario' : 'Agregar ingredientes'}
            </Text>
            <Select
              label="Categoría"
              data={categoryOptions}
              value={categoryFilter}
              onChange={(v) => setCategoryFilter(v ?? 'all')}
            />
            <TextInput
              label="Buscar"
              placeholder="Filtrar por nombre…"
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <ScrollArea h={320} offsetScrollbars>
              <Stack gap="xs">
                {ingredientsQuery.isLoading ? (
                  <Text size="sm" c="dimmed">
                    Cargando ingredientes…
                  </Text>
                ) : availableIngredients.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    No hay ingredientes para agregar. Pruebe otra categoría o cree ingredientes primero.
                  </Text>
                ) : (
                  availableIngredients.map((ingredient) => (
                    <Paper key={ingredient.id} withBorder p="xs" radius="sm">
                      <Group justify="space-between" wrap="nowrap">
                        <Box style={{ minWidth: 0 }}>
                          <Text size="sm" fw={500} lineClamp={1}>
                            {ingredient.name}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {ingredient.ingredientCategoryName} · {INGREDIENT_UNIT_LABEL[ingredient.unit]}
                            {ingredient.unitCost != null ? ` · ${formatMoney(ingredient.unitCost)}/unidad` : ''}
                          </Text>
                        </Box>
                        <Button size="xs" variant="light" onClick={() => addIngredient(ingredient)}>
                          {isResale && lines.length > 0 ? 'Usar' : 'Agregar'}
                        </Button>
                      </Group>
                    </Paper>
                  ))
                )}
              </Stack>
            </ScrollArea>
          </Stack>
        </Card>

        <Card withBorder radius="md" padding="md" style={{ flex: '2 1 360px', minWidth: 320 }}>
          <Stack gap="sm">
            <Text fw={600} size="sm">
              Receta ({lines.length})
            </Text>
            {recipeQuery.isLoading || draft === null ? (
              <Text size="sm" c="dimmed">
                Cargando receta…
              </Text>
            ) : lines.length === 0 ? (
              <Text size="sm" c={inventoryEnabled ? 'red' : 'dimmed'}>
                {inventoryEnabled
                  ? 'Se requiere al menos un ingrediente. Elija un artículo de la lista de la izquierda.'
                  : 'Sin ingredientes. Con inventario desactivado puede guardar la receta vacía.'}
              </Text>
            ) : (
              <Stack gap="sm">
                {lines.map((line) => {
                  const rowCost = lineCost(line.quantity, line.unitCost)
                  return (
                    <Paper key={line.ingredientId} withBorder p="sm" radius="sm">
                      <Group align="flex-start" wrap="nowrap">
                        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
                          <Group gap="xs" wrap="wrap">
                            <Text size="sm" fw={600}>
                              {line.ingredientName}
                            </Text>
                            <Badge size="xs" variant="light">
                              {line.ingredientCategoryName}
                            </Badge>
                          </Group>
                          <Text size="xs" c="dimmed">
                            Unidad: {INGREDIENT_UNIT_LABEL[line.unit]}
                            {line.unitCost != null
                              ? ` · Costo ${formatMoney(line.unitCost)}/unidad`
                              : ' · Sin costo unitario definido'}
                          </Text>
                          {isResale ? (
                            <Text size="sm" c="dimmed">
                              Cantidad: 1 (fija para reventa)
                            </Text>
                          ) : (
                            <NumberInput
                              label="Cantidad"
                              min={MIN_RECIPE_QUANTITY}
                              allowNegative={false}
                              decimalScale={4}
                              value={line.quantity}
                              error={
                                !isValidRecipeQuantity(line.quantity)
                                  ? 'Debe ser mayor que cero'
                                  : undefined
                              }
                              onChange={(v) => {
                                const qty = parseRecipeQuantity(v)
                                if (qty !== null) updateQuantity(line.ingredientId, qty)
                              }}
                              onBlur={() => {
                                if (!isValidRecipeQuantity(line.quantity)) {
                                  updateQuantity(line.ingredientId, MIN_RECIPE_QUANTITY)
                                }
                              }}
                              size="xs"
                            />
                          )}
                        </Stack>
                        <Stack gap={4} align="flex-end">
                          {!isResale && (
                            <ActionIcon
                              variant="light"
                              color="red"
                              size="lg"
                              aria-label="Quitar"
                              onClick={() => removeLine(line.ingredientId)}
                            >
                              ✕
                            </ActionIcon>
                          )}
                          <Text size="xs" c="dimmed">
                            Costo de línea
                          </Text>
                          <Text size="sm" fw={700}>
                            {formatMoney(rowCost)}
                          </Text>
                        </Stack>
                      </Group>
                    </Paper>
                  )
                })}
              </Stack>
            )}
          </Stack>
        </Card>
      </Group>

      <Divider />

      <Group justify="space-between">
        <Button variant="default" onClick={() => navigate('/products')}>
          Cancelar
        </Button>
        <Button
          loading={saveMutation.isPending}
          disabled={recipeQuery.isLoading || draft === null || !canSave}
          onClick={handleSave}
        >
          Guardar receta
        </Button>
      </Group>
    </Stack>
  )
}
