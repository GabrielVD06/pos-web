import { Alert, Badge, Card, Group, Select, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconSearch } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type { ProductModelDetail, ProductModelListItem, ProductType } from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PageHeader } from '../../../components/shared/PageHeader'
import { formatMoney } from '../../../lib/money'
import { formatQuantity } from '../../../lib/quantity'
import { ProductModelForm } from '../components/ProductModelForm'
import { EMPTY_MODEL_FORM, toModelPayload } from '../lib/productModelForm'

export function ProductModelsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [productTypeId, setProductTypeId] = useState<string | null>(null)
  const [includeInactive, setIncludeInactive] = useState(false)
  const [creating, setCreating] = useState(false)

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

  const listQuery = useQuery({
    queryKey: ['productModels', search, productTypeId, includeInactive],
    queryFn: async () => {
      const { data } = await api.get<ProductModelListItem[]>('/api/product-models', {
        params: { search: search.trim() || undefined, productTypeId: productTypeId ?? undefined, includeInactive },
      })
      return data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (payload: ReturnType<typeof toModelPayload>) => {
      const { data } = await api.post<ProductModelDetail>('/api/product-models', payload)
      return data
    },
    onSuccess: (model) => {
      notifications.show({ title: 'Modelo creado', message: 'Ahora genere sus variantes', color: 'teal' })
      setCreating(false)
      navigate(`/product-models/${model.id}`)
    },
    onError: (err) => notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  return (
    <Stack gap="md">
      <PageHeader
        title="Modelos y variantes"
        description="Un modelo agrupa variantes (Color × Talla, Medida × Material). Cada variante es un producto con su propio código de fábrica, precio y stock."
      />
      <ListToolbar
        onAdd={() => setCreating(true)}
        addLabel="+ Nuevo modelo"
        includeInactive={includeInactive}
        onIncludeInactiveChange={setIncludeInactive}
        extra={
          <Group gap="xs" wrap="wrap">
            <TextInput
              size="xs"
              placeholder="Buscar modelo, marca o código"
              leftSection={<IconSearch size={14} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Select
              size="xs"
              placeholder="Todas las categorías"
              data={typeOptions}
              value={productTypeId}
              onChange={setProductTypeId}
              clearable
              searchable
            />
          </Group>
        }
      />

      {listQuery.data && listQuery.data.length === 0 ? (
        <Alert color="gray" variant="light">
          No hay modelos. Cree uno (por ejemplo "Camisa Oxford") en una categoría que tenga atributos de variante.
        </Alert>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
        {(listQuery.data ?? []).map((model) => (
          <Card
            key={model.id}
            withBorder
            radius="md"
            padding="sm"
            style={{ cursor: 'pointer', opacity: model.isActive ? 1 : 0.55 }}
            onClick={() => navigate(`/product-models/${model.id}`)}
          >
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Stack gap={0} style={{ minWidth: 0 }}>
                <Text fw={600} truncate>
                  {model.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {model.productTypeName}
                  {model.brand ? ` · ${model.brand}` : ''}
                </Text>
              </Stack>
              <Text fw={600} size="sm">
                {formatMoney(model.basePrice)}
              </Text>
            </Group>
            <Group gap={6} mt="xs">
              <Badge variant="light" tt="none">
                {model.variantCount} variantes
              </Badge>
              <Badge variant="light" color="teal" tt="none">
                Stock {formatQuantity(model.totalStock)}
              </Badge>
              {model.outOfStockCount > 0 ? (
                <Badge variant="light" color="red" tt="none">
                  {model.outOfStockCount} agotadas
                </Badge>
              ) : null}
              {model.withoutBarcodeCount > 0 ? (
                <Badge variant="light" color="orange" tt="none">
                  {model.withoutBarcodeCount} sin código
                </Badge>
              ) : null}
            </Group>
          </Card>
        ))}
      </SimpleGrid>

      <FormDrawer opened={creating} onClose={() => setCreating(false)} title="Nuevo modelo">
        <ProductModelForm
          initialValues={EMPTY_MODEL_FORM}
          typeOptions={typeOptions}
          isEdit={false}
          lockCategory={false}
          saving={createMutation.isPending}
          onSubmit={(values) => createMutation.mutate(toModelPayload(values))}
        />
      </FormDrawer>
    </Stack>
  )
}
