import {
  ActionIcon,
  Badge,
  Button,
  Group,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { DiningTable } from '../../../api/types'
import { EntityCard } from '../../../components/crud/EntityCard'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import { activeColumn } from '../../../components/data-table/tableColumns'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { E_TABLE_STATUSES, E_TABLE_STATUS_LABEL, ETableStatus } from '../../../lib/enums'

export function DiningTablesPage() {
  const [drawer, setDrawer] = useState<'create' | DiningTable | null>(null)
  const invalidate = useInvalidate(['diningTables'])
  const list = usePagedListState('code')
  const listQuery = usePagedListQuery<DiningTable>('diningTables', '/api/DiningTables', list)

  const form = useForm({
    initialValues: { code: '', capacity: 2, zone: '', isActive: true },
    validate: {
      code: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      capacity: (v) => (v < 1 ? 'Mín. 1' : null),
    },
  })

  const openCreate = () => {
    form.setValues({ code: '', capacity: 2, zone: '', isActive: true })
    setDrawer('create')
  }

  const openEdit = (item: DiningTable) => {
    form.setValues({
      code: item.code,
      capacity: item.capacity,
      zone: item.zone ?? '',
      isActive: item.isActive,
    })
    setDrawer(item)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: form.values.code.trim(),
        capacity: Number(form.values.capacity),
        zone: form.values.zone.trim() || null,
      }
      if (drawer === 'create') {
        const { data } = await api.post<DiningTable>('/api/DiningTables', payload)
        return data
      }
      const { data } = await api.put<DiningTable>(`/api/DiningTables/${drawer!.id}`, {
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
    mutationFn: (id: string) => api.delete(`/api/DiningTables/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Eliminado', message: 'Elemento desactivado', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: number }) =>
      api.patch<DiningTable>(`/api/DiningTables/${id}/status`, { status }),
    onSuccess: () => {
      notifications.show({ title: 'Actualizado', message: 'Estado de la mesa cambiado', color: 'teal' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<DiningTable>[] => {
    return [
      {
        key: 'code',
        header: 'Código',
        sortKey: 'code',
        filter: 'text',
        render: (row) => (
          <Text size="sm" fw={500}>
            {row.code}
          </Text>
        ),
      },
      {
        key: 'zone',
        header: 'Zona',
        sortKey: 'zone',
        filter: 'text',
        render: (row) => row.zone ?? '—',
      },
      {
        key: 'capacity',
        header: 'Capacidad',
        sortKey: 'capacity',
        filter: 'text',
        align: 'right',
        render: (row) => row.capacity,
      },
      {
        key: 'status',
        header: 'Estado',
        sortKey: 'status',
        filter: 'select',
        filterKey: 'status',
        filterOptions: [...E_TABLE_STATUSES],
        render: (row) => (
          <Badge
            size="sm"
            variant="light"
            color={
              row.status === ETableStatus.Busy
                ? 'orange'
                : row.status === ETableStatus.Reserved
                  ? 'violet'
                  : 'teal'
            }
          >
            {E_TABLE_STATUS_LABEL[row.status] ?? row.status}
          </Badge>
        ),
      },
      activeColumn<DiningTable>(),
      {
        key: 'actions',
        header: '',
        filter: 'none',
        width: 140,
        render: (row) => (
          <Group gap={4} wrap="nowrap">
            {(row.status === ETableStatus.Available || row.status === ETableStatus.Reserved) && (
              <ActionIcon
                variant="light"
                color="orange"
                size="md"
                title="Sentar comensales (ocupada)"
                aria-label="Sentar comensales"
                loading={statusMutation.isPending}
                onClick={() =>
                  statusMutation.mutate({ id: row.id, status: ETableStatus.Busy })
                }
              >
                ◉
              </ActionIcon>
            )}
            {row.status === ETableStatus.Busy && (
              <ActionIcon
                variant="light"
                color="teal"
                size="md"
                title="Liberar mesa (disponible)"
                aria-label="Liberar mesa"
                loading={statusMutation.isPending}
                onClick={() =>
                  statusMutation.mutate({ id: row.id, status: ETableStatus.Available })
                }
              >
                ○
              </ActionIcon>
            )}
            <ActionIcon variant="light" size="md" onClick={() => openEdit(row)} aria-label="Editar">
              ✎
            </ActionIcon>
            <ActionIcon
              variant="light"
              color="red"
              size="md"
              onClick={() => {
                if (window.confirm(`¿Desactivar la mesa "${row.code}"?`)) deleteMutation.mutate(row.id)
              }}
              aria-label="Eliminar"
            >
              ✕
            </ActionIcon>
          </Group>
        ),
      },
    ]
  }, [deleteMutation, statusMutation])

  return (
    <Stack gap="md">
      <PageHeader title="Mesas" description="Plano de mesas y capacidad" />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nueva mesa"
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
            title={item.code}
            subtitle={item.zone ? `Zona: ${item.zone}` : undefined}
            inactive={!item.isActive}
            badges={
              <Badge
                size="xs"
                variant="light"
                color={
                  item.status === ETableStatus.Busy
                    ? 'orange'
                    : item.status === ETableStatus.Reserved
                      ? 'violet'
                      : 'teal'
                }
              >
                {E_TABLE_STATUS_LABEL[item.status] ?? item.status}
              </Badge>
            }
            meta={
              <span style={{ fontSize: 12, color: 'var(--mantine-color-dimmed)' }}>
                Plazas {item.capacity}
              </span>
            }
            onEdit={() => openEdit(item)}
            onDelete={() => {
              if (window.confirm(`¿Desactivar la mesa "${item.code}"?`)) deleteMutation.mutate(item.id)
            }}
            deleteLabel="Desactivar"
          />
        )}
      />

      <FormDrawer
        opened={drawer !== null}
        onClose={() => setDrawer(null)}
        title={drawer === 'create' ? 'Nueva mesa' : 'Editar mesa'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Código" required placeholder="T-12" {...form.getInputProps('code')} />
            <NumberInput label="Capacidad" min={1} max={500} {...form.getInputProps('capacity')} />
            <TextInput label="Zona" placeholder="Terraza" {...form.getInputProps('zone')} />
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
