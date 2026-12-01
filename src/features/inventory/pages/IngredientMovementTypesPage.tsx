import { Button, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { IngredientMovementType } from '../../../api/types'
import { EntityCard } from '../../../components/crud/EntityCard'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import { actionsColumn, activeColumn, nameColumn } from '../../../components/data-table/tableColumns'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { StatusBadge } from '../../../components/shared/StatusBadge'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'

export function IngredientMovementTypesPage() {
  const [drawer, setDrawer] = useState<'create' | IngredientMovementType | null>(null)
  const invalidate = useInvalidate(['ingredientMovementTypes'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<IngredientMovementType>(
    'ingredientMovementTypes',
    '/api/IngredientMovementTypes',
    list,
  )

  const form = useForm({
    initialValues: { name: '', description: '', isInput: false, isActive: true },
    validate: { name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null) },
  })

  const openCreate = () => {
    form.setValues({ name: '', description: '', isInput: false, isActive: true })
    setDrawer('create')
  }

  const openEdit = (item: IngredientMovementType) => {
    form.setValues({
      name: item.name,
      description: item.description ?? '',
      isInput: item.isInput,
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.values.name.trim(),
        description: form.values.description.trim() || null,
        isInput: form.values.isInput,
      }
      if (drawer === 'create') {
        const { data } = await api.post<IngredientMovementType>('/api/IngredientMovementTypes', payload)
        return data
      }
      const { data } = await api.put<IngredientMovementType>(
        `/api/IngredientMovementTypes/${drawer!.id}`,
        { ...payload, isActive: form.values.isActive },
      )
      return data
    },
    onSuccess: () => {
      notifications.show({ title: 'Guardado', message: 'Tipo de movimiento guardado', color: 'teal' })
      setDrawer(null)
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/IngredientMovementTypes/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Tipo desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<IngredientMovementType>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<IngredientMovementType>(),
      {
        key: 'description',
        header: 'Descripción',
        sortKey: 'description',
        filter: 'text',
        render: (row) => row.description ?? '—',
      },
      {
        key: 'isInput',
        header: 'Dirección',
        sortKey: 'isinput',
        filter: 'select',
        filterKey: 'isInput',
        filterOptions: [
          { value: 'true', label: 'Entrada' },
          { value: 'false', label: 'Salida' },
        ],
        render: (row) => (
          <StatusBadge
            variant={row.isInput ? 'active' : 'inactive'}
            label={row.isInput ? 'Entrada' : 'Salida'}
          />
        ),
      },
      activeColumn<IngredientMovementType>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader
        title="Tipos de movimiento"
        description="Defina entradas y salidas de inventario (baja, pérdida, regalo, ajustes). Solo afectan cantidad, no el costo unitario."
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
            meta={
              <StatusBadge
                variant={item.isInput ? 'active' : 'inactive'}
                label={item.isInput ? 'Entrada' : 'Salida'}
              />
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
        title={drawer === 'create' ? 'Nuevo tipo de movimiento' : 'Editar tipo de movimiento'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <Textarea label="Descripción" minRows={2} {...form.getInputProps('description')} />
            <Switch
              label="Es entrada (aumenta stock)"
              description="Desactivado = salida (reduce stock)"
              {...form.getInputProps('isInput', { type: 'checkbox' })}
            />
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
