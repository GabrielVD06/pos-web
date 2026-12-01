import { Button, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { Provider } from '../../../api/types'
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

export function ProvidersPage() {
  const [drawer, setDrawer] = useState<'create' | Provider | null>(null)
  const invalidate = useInvalidate(['providers'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<Provider>('providers', '/api/Providers', list)

  const form = useForm({
    initialValues: {
      name: '',
      contactName: '',
      address: '',
      taxId: '',
      email: '',
      phone: '',
      notes: '',
      isActive: true,
    },
    validate: { name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null) },
  })

  const openCreate = () => {
    form.setValues({
      name: '',
      contactName: '',
      address: '',
      taxId: '',
      email: '',
      phone: '',
      notes: '',
      isActive: true,
    })
    setDrawer('create')
  }

  const openEdit = (item: Provider) => {
    form.setValues({
      name: item.name,
      contactName: item.contactName ?? '',
      address: item.address ?? '',
      taxId: item.taxId ?? '',
      email: item.email ?? '',
      phone: item.phone ?? '',
      notes: item.notes ?? '',
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.values.name.trim(),
        contactName: form.values.contactName.trim() || null,
        address: form.values.address.trim() || null,
        taxId: form.values.taxId.trim() || null,
        email: form.values.email.trim() || null,
        phone: form.values.phone.trim() || null,
        notes: form.values.notes.trim() || null,
      }
      if (drawer === 'create') {
        const { data } = await api.post<Provider>('/api/Providers', payload)
        return data
      }
      const { data } = await api.put<Provider>(`/api/Providers/${drawer!.id}`, {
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
    mutationFn: (id: string) => api.delete(`/api/Providers/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<Provider>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<Provider>(),
      {
        key: 'contactName',
        header: 'Contacto',
        sortKey: 'contactname',
        filter: 'text',
        filterKey: 'contactName',
        render: (row) => row.contactName ?? '—',
      },
      {
        key: 'address',
        header: 'Dirección',
        sortKey: 'address',
        filter: 'text',
        render: (row) => row.address ?? '—',
      },
      {
        key: 'email',
        header: 'Correo',
        sortKey: 'email',
        filter: 'text',
        render: (row) => row.email ?? '—',
      },
      {
        key: 'phone',
        header: 'Teléfono',
        sortKey: 'phone',
        filter: 'text',
        render: (row) => row.phone ?? '—',
      },
      {
        key: 'taxId',
        header: 'NIF / CIF',
        sortKey: 'taxid',
        filter: 'text',
        filterKey: 'taxId',
        render: (row) => row.taxId ?? '—',
      },
      activeColumn<Provider>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader title="Proveedores" description="Proveedores y suministradores" />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo proveedor"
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
            subtitle={
              [item.contactName, item.address, item.email, item.phone].filter(Boolean).join(' · ') ||
              undefined
            }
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
        title={drawer === 'create' ? 'Nuevo proveedor' : 'Editar proveedor'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <TextInput label="Nombre de contacto" {...form.getInputProps('contactName')} />
            <TextInput label="Dirección" {...form.getInputProps('address')} />
            <TextInput label="NIF / CIF" {...form.getInputProps('taxId')} />
            <TextInput label="Correo" type="email" {...form.getInputProps('email')} />
            <TextInput label="Teléfono" {...form.getInputProps('phone')} />
            <Textarea label="Notas" minRows={2} {...form.getInputProps('notes')} />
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
