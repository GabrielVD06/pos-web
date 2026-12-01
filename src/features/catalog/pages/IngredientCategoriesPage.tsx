import { Button, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { IngredientCategory } from '../../../api/types'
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

export function IngredientCategoriesPage() {
  const [drawer, setDrawer] = useState<'create' | IngredientCategory | null>(null)
  const invalidate = useInvalidate(['ingredientCategories'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<IngredientCategory>(
    'ingredientCategories',
    '/api/IngredientCategories',
    list,
  )

  const form = useForm({
    initialValues: { name: '', description: '', isActive: true },
    validate: { name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null) },
  })

  const openCreate = () => {
    form.setValues({ name: '', description: '', isActive: true })
    setDrawer('create')
  }

  const openEdit = (item: IngredientCategory) => {
    form.setValues({
      name: item.name,
      description: item.description ?? '',
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.values.name.trim(),
        description: form.values.description.trim() || null,
      }
      if (drawer === 'create') {
        const { data } = await api.post<IngredientCategory>('/api/IngredientCategories', payload)
        return data
      }
      const { data } = await api.put<IngredientCategory>(`/api/IngredientCategories/${drawer!.id}`, {
        ...payload,
        isActive: form.values.isActive,
      })
      return data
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
    mutationFn: (id: string) => api.delete(`/api/IngredientCategories/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<IngredientCategory>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<IngredientCategory>(),
      {
        key: 'description',
        header: 'Descripción',
        sortKey: 'description',
        filter: 'text',
        render: (row) => row.description ?? '—',
      },
      activeColumn<IngredientCategory>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader title="Categorías de ingredientes" description="Agrupe artículos de despensa para recetas" />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nueva categoría"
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
        title={drawer === 'create' ? 'Nueva categoría' : 'Editar categoría'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <Textarea label="Descripción" minRows={2} {...form.getInputProps('description')} />
            {drawer !== 'create' && (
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
