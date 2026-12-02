import { Button, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { CatalogAttribute, ProductType, ProductTypeAttribute } from '../../../api/types'
import {
  ProductTypeAttributesEditor,
  type AssignedAttribute,
} from '../components/ProductTypeAttributesEditor'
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

export function ProductTypesPage() {
  const [drawer, setDrawer] = useState<'create' | ProductType | null>(null)
  const [assigned, setAssigned] = useState<AssignedAttribute[]>([])
  const invalidate = useInvalidate(['productTypes', 'catalogAttributes', 'productTypeAttributes'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<ProductType>('productTypes', '/api/ProductTypes', list)

  const attributesQuery = useQuery({
    queryKey: ['catalogAttributes', false],
    queryFn: async () => {
      const { data } = await api.get<CatalogAttribute[]>('/api/catalog-attributes')
      return data
    },
  })

  const form = useForm({
    initialValues: { name: '', description: '', isActive: true },
    validate: { name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null) },
  })

  const openCreate = () => {
    form.setValues({ name: '', description: '', isActive: true })
    setAssigned([])
    setDrawer('create')
  }

  const openEdit = (item: ProductType) => {
    form.setValues({
      name: item.name,
      description: item.description ?? '',
      isActive: item.isActive,
    })
    setAssigned([])
    setDrawer(item)
    void api
      .get<ProductTypeAttribute[]>(`/api/catalog-attributes/product-types/${item.id}`)
      .then(({ data }) =>
        setAssigned(data.map((a) => ({ catalogAttributeId: a.catalogAttributeId, isVariant: a.isVariant }))),
      )
      .catch(() => setAssigned([]))
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.values.name.trim(),
        description: form.values.description.trim() || null,
      }
      const saved =
        drawer === 'create'
          ? (await api.post<ProductType>('/api/ProductTypes', payload)).data
          : (
              await api.put<ProductType>(`/api/ProductTypes/${drawer!.id}`, {
                ...payload,
                isActive: form.values.isActive,
              })
            ).data
      await api.put(`/api/catalog-attributes/product-types/${saved.id}`, assigned)
      return saved
    },
    onSuccess: () => {
      notifications.show({ title: 'Guardado', message: 'Cambios guardados', color: 'teal' })
      setDrawer(null)
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/ProductTypes/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<ProductType>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<ProductType>(),
      {
        key: 'description',
        header: 'Descripción',
        sortKey: 'description',
        filter: 'text',
        render: (row) => row.description ?? '—',
      },
      activeColumn<ProductType>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader
        title="Categorías"
        description="Agrupe la mercancía y defina qué atributos usa cada categoría (variantes o especificaciones)."
      />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo tipo"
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
            title={item.name}
            subtitle={item.description ?? undefined}
            inactive={!item.isActive}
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
        title={drawer === 'create' ? 'Nuevo tipo de producto' : 'Editar tipo de producto'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <Textarea label="Descripción" minRows={2} {...form.getInputProps('description')} />
            <ProductTypeAttributesEditor
              attributes={attributesQuery.data ?? []}
              value={assigned}
              onChange={setAssigned}
            />
            {drawer !== 'create' && drawer !== null && (
              <Switch label="Activo" {...form.getInputProps('isActive', { type: 'checkbox' })} />
            )}
            <Button type="submit" fullWidth loading={saveMutation.isPending}>
              Guardar
            </Button>
          </Stack>
        </form>
      </FormDrawer>
    </Stack>
  )
}
