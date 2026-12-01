import {
  ActionIcon,
  Badge,
  Button,
  Group,
  NumberInput,
  MultiSelect,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type { Customer, DiningTable, Reservation } from '../../../api/types'
import { EntityCard } from '../../../components/crud/EntityCard'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { formatColombiaDateTime } from '../../../lib/colombiaTime'
import { localInputToUtcIso, utcIsoToLocalInput } from '../../../lib/datetime'
import {
  E_TABLE_STATUS_LABEL,
  ETableStatus,
  RESERVATION_STATUS_LABEL,
  RESERVATION_STATUSES,
} from '../../../lib/enums'

const formatWhen = (iso: string) => formatColombiaDateTime(iso)

export function ReservationsPage() {
  const [drawer, setDrawer] = useState<'create' | Reservation | null>(null)
  const invalidate = useInvalidate(['reservations', 'customers', 'diningTables'])
  const list = usePagedListState('contactName', { sortBy: 'startAtUtc', sortDir: 'desc' })
  const listQuery = usePagedListQuery<Reservation>('reservations', '/api/Reservations', list)

  const customersQuery = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Customer>>(
        buildListUrl('/api/Customers', optionsListQuery('name')),
      )
      return data.items.filter((c) => c.isActive)
    },
  })

  const customerOptions = [
    { value: '', label: 'Sin registro de cliente' },
    ...(customersQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []),
  ]

  const tablesQuery = useQuery({
    queryKey: ['diningTables', 'reservation-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<DiningTable>>(
        buildListUrl('/api/DiningTables', { ...optionsListQuery('code'), pageSize: 200 }),
      )
      return data.items.filter((t) => t.isActive)
    },
  })

  const form = useForm({
    initialValues: {
      customerId: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      partySize: 2,
      startAt: '',
      endAt: '',
      status: '0',
      notes: '',
      diningTableIds: [] as string[],
    },
    validate: {
      contactName: (v) => (v.trim().length < 1 ? 'Obligatorio' : null),
      startAt: (v) => (!v ? 'Obligatorio' : null),
      endAt: (v) => (!v ? 'Obligatorio' : null),
    },
  })

  const openCreate = () => {
    const now = new Date()
    const start = new Date(now.getTime() + 60 * 60 * 1000)
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
    form.setValues({
      customerId: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      partySize: 2,
      startAt: utcIsoToLocalInput(start.toISOString()),
      endAt: utcIsoToLocalInput(end.toISOString()),
      status: '0',
      notes: '',
      diningTableIds: [],
    })
    setDrawer('create')
  }

  const openEdit = (item: Reservation) => {
    form.setValues({
      customerId: item.customerId ?? '',
      contactName: item.contactName,
      contactEmail: item.contactEmail ?? '',
      contactPhone: item.contactPhone ?? '',
      partySize: item.partySize,
      startAt: utcIsoToLocalInput(item.startAtUtc),
      endAt: utcIsoToLocalInput(item.endAtUtc),
      status: String(item.status),
      notes: item.notes ?? '',
      diningTableIds: item.diningTableIds ?? [],
    })
    setDrawer(item)
  }

  const tableOptions = useMemo(() => {
    const selected = new Set(form.values.diningTableIds)
    return (tablesQuery.data ?? [])
      .filter((t) => t.status === ETableStatus.Available || selected.has(t.id))
      .map((t) => ({
        value: t.id,
        label: `${t.code} · ${E_TABLE_STATUS_LABEL[t.status] ?? t.status}`,
      }))
  }, [tablesQuery.data, form.values.diningTableIds])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        customerId: form.values.customerId || null,
        contactName: form.values.contactName.trim(),
        contactEmail: form.values.contactEmail.trim() || null,
        contactPhone: form.values.contactPhone.trim() || null,
        partySize: Number(form.values.partySize),
        startAtUtc: localInputToUtcIso(form.values.startAt),
        endAtUtc: localInputToUtcIso(form.values.endAt),
        status: Number(form.values.status),
        notes: form.values.notes.trim() || null,
        diningTableIds: form.values.diningTableIds,
      }
      if (drawer === 'create') {
        const { data } = await api.post<Reservation>('/api/Reservations', payload)
        return data
      }
      const { data } = await api.put<Reservation>(`/api/Reservations/${drawer!.id}`, payload)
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
    mutationFn: (id: string) => api.delete(`/api/Reservations/${id}`),
    onSuccess: () => {
      notifications.show({ title: 'Cancelada', message: 'Reserva eliminada', color: 'gray' })
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const columns = useMemo((): ColumnDef<Reservation>[] => {
    return [
      {
        key: 'contactName',
        header: 'Contacto',
        sortKey: 'contactname',
        filter: 'text',
        filterKey: 'contactName',
        render: (row) => (
          <Text size="sm" fw={500}>
            {row.contactName}
          </Text>
        ),
      },
      {
        key: 'partySize',
        header: 'Comensales',
        sortKey: 'partysize',
        filter: 'text',
        filterKey: 'partySize',
        align: 'right',
        render: (row) => row.partySize,
      },
      {
        key: 'startAtUtc',
        header: 'Inicio',
        sortKey: 'startatutc',
        filter: 'text',
        filterKey: 'startAtUtc',
        render: (row) => formatWhen(row.startAtUtc),
      },
      {
        key: 'status',
        header: 'Estado',
        sortKey: 'status',
        filter: 'select',
        filterKey: 'status',
        filterOptions: [...RESERVATION_STATUSES],
        render: (row) => RESERVATION_STATUS_LABEL[row.status] ?? String(row.status),
      },
      {
        key: 'actions',
        header: '',
        filter: 'none',
        width: 88,
        render: (row) => (
          <Group gap={4} wrap="nowrap">
            <ActionIcon variant="light" size="md" onClick={() => openEdit(row)} aria-label="Editar">
              ✎
            </ActionIcon>
            <ActionIcon
              variant="light"
              color="red"
              size="md"
              onClick={() => {
                if (window.confirm(`¿Cancelar la reserva de "${row.contactName}"?`))
                  deleteMutation.mutate(row.id)
              }}
              aria-label="Eliminar"
            >
              ✕
            </ActionIcon>
          </Group>
        ),
      },
    ]
  }, [deleteMutation])

  return (
    <Stack gap="md">
      <PageHeader title="Reservas" description="Reservas y visitas a mesas" />
      <ListToolbar onAdd={openCreate} addLabel="+ Nueva reserva" />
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
            title={item.contactName}
            subtitle={`${formatWhen(item.startAtUtc)} · ${item.partySize} comensales`}
            badges={
              <Badge size="xs" variant="light">
                {RESERVATION_STATUS_LABEL[item.status] ?? item.status}
              </Badge>
            }
            onEdit={() => openEdit(item)}
            onDelete={() => {
              if (window.confirm(`¿Cancelar la reserva de "${item.contactName}"?`))
                deleteMutation.mutate(item.id)
            }}
          />
        )}
      />

      <FormDrawer
        opened={drawer !== null}
        onClose={() => setDrawer(null)}
        title={drawer === 'create' ? 'Nueva reserva' : 'Editar reserva'}
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <Select label="Cliente" data={customerOptions} {...form.getInputProps('customerId')} />
            <TextInput label="Nombre de contacto" required {...form.getInputProps('contactName')} />
            <TextInput label="Correo" type="email" {...form.getInputProps('contactEmail')} />
            <TextInput label="Teléfono" {...form.getInputProps('contactPhone')} />
            <NumberInput label="Número de comensales" min={1} max={500} {...form.getInputProps('partySize')} />
            <TextInput label="Inicio" type="datetime-local" required {...form.getInputProps('startAt')} />
            <TextInput label="Fin" type="datetime-local" required {...form.getInputProps('endAt')} />
            <Select label="Estado" data={[...RESERVATION_STATUSES]} {...form.getInputProps('status')} />
            <MultiSelect
              label="Mesas"
              description="Solo se pueden agregar mesas disponibles. Las mesas ocupadas no se pueden reservar."
              data={tableOptions}
              searchable
              clearable
              {...form.getInputProps('diningTableIds')}
            />
            <Textarea label="Notas" minRows={2} {...form.getInputProps('notes')} />
            <Text size="xs" c="dimmed">
              Las horas se almacenan en UTC en el servidor.
            </Text>
            <Button type="submit" fullWidth loading={saveMutation.isPending}>
              Guardar
            </Button>
          </Stack>
        </form>
      </FormDrawer>
    </Stack>
  )
}
