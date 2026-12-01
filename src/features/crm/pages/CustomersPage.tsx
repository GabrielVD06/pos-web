import { Button, Group, SegmentedControl, Select, Stack, Switch, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { Customer } from '../../../api/types'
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

const MONTH_OPTIONS = [
  { value: '1', label: 'Enero' },
  { value: '2', label: 'Febrero' },
  { value: '3', label: 'Marzo' },
  { value: '4', label: 'Abril' },
  { value: '5', label: 'Mayo' },
  { value: '6', label: 'Junio' },
  { value: '7', label: 'Julio' },
  { value: '8', label: 'Agosto' },
  { value: '9', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' },
]

function daysInMonth(month: number) {
  return new Date(2000, month, 0).getDate()
}

function formatBirthday(month: number | null, day: number | null) {
  if (month == null || day == null) return '—'
  const label = MONTH_OPTIONS.find((m) => m.value === String(month))?.label
  if (!label) return `${day}/${month}`
  return `${day} de ${label.toLowerCase()}`
}

function parseMonthDay(month: string, day: string): { birthMonth: number | null; birthDay: number | null } {
  if (!month && !day) return { birthMonth: null, birthDay: null }
  return {
    birthMonth: month ? Number(month) : null,
    birthDay: day ? Number(day) : null,
  }
}

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  taxId: '',
  address: '',
  birthMonth: '',
  birthDay: '',
  isActive: true,
}

export function CustomersPage() {
  const [drawer, setDrawer] = useState<'create' | Customer | null>(null)
  const invalidate = useInvalidate(['customers'])
  const list = usePagedListState('name')
  const listQuery = usePagedListQuery<Customer>('customers', '/api/Customers', list)

  const form = useForm({
    initialValues: emptyForm,
    validate: {
      name: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      birthMonth: (v, values) => {
        if (!v && !values.birthDay) return null
        if (!v) return 'Elija el mes'
        const month = Number(v)
        const day = Number(values.birthDay)
        if (!values.birthDay) return null
        if (day > daysInMonth(month)) return 'Ese mes no tiene ese día'
        return null
      },
      birthDay: (v, values) => {
        if (!v && !values.birthMonth) return null
        if (!v) return 'Elija el día'
        const month = Number(values.birthMonth)
        const day = Number(v)
        if (!values.birthMonth) return null
        if (day > daysInMonth(month)) return 'Ese mes no tiene ese día'
        return null
      },
    },
  })

  const openCreate = () => {
    form.setValues(emptyForm)
    setDrawer('create')
  }

  const openEdit = (item: Customer) => {
    form.setValues({
      name: item.name,
      email: item.email ?? '',
      phone: item.phone ?? '',
      taxId: item.taxId ?? '',
      address: item.address ?? '',
      birthMonth: item.birthMonth != null ? String(item.birthMonth) : '',
      birthDay: item.birthDay != null ? String(item.birthDay) : '',
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.values.name.trim(),
        email: form.values.email.trim() || null,
        phone: form.values.phone.trim() || null,
        taxId: form.values.taxId.trim() || null,
        address: form.values.address.trim() || null,
        ...parseMonthDay(form.values.birthMonth, form.values.birthDay),
      }
      if (drawer === 'create') {
        const { data } = await api.post<Customer>('/api/Customers', payload)
        return data
      }
      const { data } = await api.put<Customer>(`/api/Customers/${drawer!.id}`, {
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
    mutationFn: (id: string) => api.delete(`/api/Customers/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<Customer>[] => {
    const onDelete = (id: string, name: string) => {
      if (window.confirm(`¿Desactivar "${name}"?`)) deleteMutation.mutate(id)
    }
    return [
      nameColumn<Customer>(),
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
        header: 'Documento',
        sortKey: 'taxid',
        filter: 'text',
        filterKey: 'taxId',
        render: (row) => row.taxId ?? '—',
      },
      {
        key: 'address',
        header: 'Dirección',
        sortKey: 'address',
        filter: 'text',
        render: (row) => row.address ?? '—',
      },
      {
        key: 'birthday',
        header: 'Cumpleaños',
        sortKey: 'birthday',
        render: (row) => formatBirthday(row.birthMonth, row.birthDay),
      },
      activeColumn<Customer>(),
      actionsColumn(openEdit, onDelete, { deleteLabel: 'Desactivar' }),
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader title="Clientes" description="Invitados y contactos" />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo cliente"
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
        toolbarExtra={
          <Stack gap={4}>
            <Text size="xs" fw={500}>
              Cumpleaños
            </Text>
            <SegmentedControl
              size="sm"
              value={list.state.columnFilters.birthday ?? 'all'}
              onChange={(value) => list.setColumnFilter('birthday', value === 'all' ? '' : value)}
              data={[
                { value: 'all', label: 'Todos' },
                { value: 'week', label: 'Próxima semana' },
                { value: 'month', label: 'Próximo mes' },
              ]}
            />
          </Stack>
        }
        renderCard={(item) => (
          <EntityCard
            key={item.id}
            title={item.name}
            subtitle={
              [
                item.email,
                item.phone,
                item.birthMonth != null && item.birthDay != null
                  ? formatBirthday(item.birthMonth, item.birthDay)
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || undefined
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
        title={drawer === 'create' ? 'Nuevo cliente' : 'Editar cliente'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Nombre" required {...form.getInputProps('name')} />
            <TextInput label="Correo" type="email" {...form.getInputProps('email')} />
            <TextInput label="Teléfono" {...form.getInputProps('phone')} />
            <TextInput label="Documento" {...form.getInputProps('taxId')} />
            <TextInput label="Dirección" {...form.getInputProps('address')} />
            <Text size="sm" fw={500}>
              Cumpleaños
            </Text>
            <Text size="xs" c="dimmed">
              Solo día y mes. No se pide ni se guarda el año.
            </Text>
            <Group grow align="flex-start">
              <Select
                label="Mes"
                placeholder="Mes"
                clearable
                data={MONTH_OPTIONS}
                {...form.getInputProps('birthMonth')}
                onChange={(value) => {
                  form.setFieldValue('birthMonth', value ?? '')
                  const day = Number(form.values.birthDay)
                  if (value && form.values.birthDay && day > daysInMonth(Number(value))) {
                    form.setFieldValue('birthDay', '')
                  }
                }}
              />
              <Select
                label="Día"
                placeholder="Día"
                clearable
                data={Array.from(
                  { length: form.values.birthMonth ? daysInMonth(Number(form.values.birthMonth)) : 31 },
                  (_, i) => String(i + 1),
                )}
                {...form.getInputProps('birthDay')}
              />
            </Group>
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
