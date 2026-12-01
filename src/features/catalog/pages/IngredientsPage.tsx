import {
  Button,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type { Ingredient, IngredientCategory } from '../../../api/types'
import { EntityCard } from '../../../components/crud/EntityCard'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import { actionsColumn, activeColumn, nameColumn } from '../../../components/data-table/tableColumns'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { INGREDIENT_UNIT_LABEL, INGREDIENT_UNITS } from '../../../lib/enums'
import { formatQuantity } from '../../../lib/quantity'
import { formatUnitCost } from '../../../lib/recipeCost'

export function IngredientsPage() {
  const [drawer, setDrawer] = useState<'create' | Ingredient | null>(null)
  const invalidate = useInvalidate(['ingredients', 'ingredientCategories', 'products'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<Ingredient>('ingredients', '/api/Ingredients', list)

  const categoriesQuery = useQuery({
    queryKey: ['ingredientCategories', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<IngredientCategory>>(
        buildListUrl('/api/IngredientCategories', optionsListQuery('name')),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  const categoryOptions =
    categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []

  const form = useForm({
    initialValues: {
      ingredientCategoryId: '',
      name: '',
      unit: '0',
      reorderLevel: '' as string | number,
      isActive: true,
    },
    validate: {
      name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      ingredientCategoryId: (v) => (!v ? 'Seleccione una categoría' : null),
    },
  })

  const openCreate = () => {
    form.setValues({
      ingredientCategoryId: categoryOptions[0]?.value ?? '',
      name: '',
      unit: '0',
      reorderLevel: '',
      isActive: true,
    })
    setDrawer('create')
  }

  const openEdit = (item: Ingredient) => {
    form.setValues({
      ingredientCategoryId: item.ingredientCategoryId,
      name: item.name,
      unit: String(item.unit),
      reorderLevel: item.reorderLevel ?? '',
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ingredientCategoryId: form.values.ingredientCategoryId,
        name: form.values.name.trim(),
        unit: Number(form.values.unit),
        reorderLevel: form.values.reorderLevel === '' ? null : Number(form.values.reorderLevel),
      }
      if (drawer === 'create') {
        const { data } = await api.post<Ingredient>('/api/Ingredients', payload)
        return data
      }
      const { data } = await api.put<Ingredient>(`/api/Ingredients/${drawer!.id}`, {
        ...payload,
        isActive: form.values.isActive,
      })
      return data
    },
    onSuccess: () => {
      notifications.show({ title: 'Guardado', message: 'Ingrediente actualizado', color: 'teal' })
      setDrawer(null)
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/Ingredients/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Ingrediente desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<Ingredient>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<Ingredient>(),
      {
        key: 'category',
        header: 'Categoría',
        sortKey: 'ingredientcategoryname',
        filterKey: 'ingredientCategoryName',
        filter: 'text',
        render: (row) => row.ingredientCategoryName,
      },
      {
        key: 'unit',
        header: 'Unidad',
        sortKey: 'unit',
        filter: 'select',
        filterOptions: [...INGREDIENT_UNITS],
        render: (row) => INGREDIENT_UNIT_LABEL[row.unit] ?? row.unit,
      },
      {
        key: 'unitCost',
        header: 'Costo unitario',
        sortKey: 'unitcost',
        filter: 'text',
        filterKey: 'unitCost',
        align: 'right',
        render: (row) => (row.unitCost != null ? formatUnitCost(row.unitCost) : '—'),
      },
      {
        key: 'stock',
        header: 'Stock',
        sortKey: 'stockquantity',
        filter: 'text',
        filterKey: 'stockQuantity',
        align: 'right',
        render: (row) => formatQuantity(row.stockQuantity),
      },
      {
        key: 'reorder',
        header: 'Reorden',
        sortKey: 'reorderlevel',
        filter: 'text',
        filterKey: 'reorderLevel',
        align: 'right',
        render: (row) => formatQuantity(row.reorderLevel),
      },
      activeColumn<Ingredient>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader
        title="Ingredientes"
        description={
          <>
            El stock y el costo unitario se actualizan al registrar una compra. Administre grupos en{' '}
            <Text component={Link} to="/ingredient-categories" size="sm" c="teal" span>
              Categorías de ingrediente
            </Text>
            .
          </>
        }
      />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo ingrediente"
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
        searchPlaceholder="Buscar nombre o categoría…"
        renderCard={(item) => (
          <EntityCard
            key={item.id}
            title={item.name}
            subtitle={`${item.ingredientCategoryName} · Unidad: ${INGREDIENT_UNIT_LABEL[item.unit] ?? item.unit}`}
            inactive={!item.isActive}
            meta={
              <Text size="xs" c="dimmed">
                Costo unitario: {item.unitCost != null ? formatUnitCost(item.unitCost) : '—'} · Stock:{' '}
                {formatQuantity(item.stockQuantity)} · Reorden: {formatQuantity(item.reorderLevel)}
              </Text>
            }
            onEdit={() => openEdit(item)}
            onDelete={() => {
              if (window.confirm(`¿Desactivar "${item.name}"?`)) deleteMutation.mutate(item.id)
            }}
            deleteLabel="Desactivar"
          />
        )}
      />

      <FormDrawer
        opened={drawer !== null}
        onClose={() => setDrawer(null)}
        title={drawer === 'create' ? 'Nuevo ingrediente' : 'Editar ingrediente'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <Select
              label="Categoría"
              data={categoryOptions}
              required
              disabled={categoryOptions.length === 0}
              placeholder={categoriesQuery.isLoading ? 'Cargando…' : 'Cree una categoría primero'}
              {...form.getInputProps('ingredientCategoryId')}
            />
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <Select label="Unidad" data={[...INGREDIENT_UNITS]} {...form.getInputProps('unit')} />
            <NumberInput
              label="Nivel de reorden"
              min={0}
              decimalScale={4}
              {...form.getInputProps('reorderLevel')}
            />
            {drawer !== 'create' && drawer !== null && (
              <Switch label="Activo" {...form.getInputProps('isActive', { type: 'checkbox' })} />
            )}
            <Button
              type="submit"
              fullWidth
              loading={saveMutation.isPending}
              mt="sm"
              disabled={categoryOptions.length === 0}
            >
              Guardar
            </Button>
          </Stack>
        </form>
      </FormDrawer>
    </Stack>
  )
}
