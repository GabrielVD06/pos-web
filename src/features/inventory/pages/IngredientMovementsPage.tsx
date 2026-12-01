import {
  ActionIcon,
  Button,
  Card,
  Divider,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconEye, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  Ingredient,
  IngredientMovementDocument,
  IngredientMovementDocumentListItem,
  IngredientMovementType,
} from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import type { ColumnDef } from '../../../components/data-table/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { StatusBadge } from '../../../components/shared/StatusBadge'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { INGREDIENT_UNIT_LABEL } from '../../../lib/enums'
import { formatQuantity } from '../../../lib/quantity'
import { formatReportDateTime } from '../../../lib/reportDates'
import { formatUnitCost } from '../../../lib/recipeCost'

type LineDraft = {
  ingredientId: string
  quantity: number | string
}

function newLine(): LineDraft {
  return { ingredientId: '', quantity: '' }
}

export function IngredientMovementsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const invalidate = useInvalidate(['ingredientMovementDocuments', 'ingredients'])
  const list = usePagedListState('occurredAtUtc', { sortDir: 'desc' })
  const listQuery = usePagedListQuery<IngredientMovementDocumentListItem>(
    'ingredientMovementDocuments',
    '/api/IngredientMovementDocuments',
    list,
  )

  const ingredientsQuery = useQuery({
    queryKey: ['ingredients', 'movement-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<Ingredient>>(
        buildListUrl('/api/Ingredients', { ...optionsListQuery('name'), pageSize: 500 }),
      )
      return data.items.filter((i) => i.isActive)
    },
  })

  const movementTypesQuery = useQuery({
    queryKey: ['ingredientMovementTypes', 'options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<IngredientMovementType>>(
        buildListUrl('/api/IngredientMovementTypes', optionsListQuery('name')),
      )
      return data.items.filter((t) => t.isActive)
    },
  })

  const detailQuery = useQuery({
    queryKey: ['ingredientMovementDocument', detailId],
    queryFn: async () => {
      const { data } = await api.get<IngredientMovementDocument>(
        `/api/IngredientMovementDocuments/${detailId}`,
      )
      return data
    },
    enabled: detailId != null,
  })

  const form = useForm({
    initialValues: {
      ingredientMovementTypeId: '',
      documentNumber: '',
      notes: '',
      lines: [newLine()] as LineDraft[],
    },
    validate: {
      ingredientMovementTypeId: (v) => (!v ? 'Seleccione un tipo' : null),
      documentNumber: (v) => (v.trim().length < 1 ? 'El número de documento es obligatorio' : null),
    },
  })

  const movementTypeOptions =
    movementTypesQuery.data?.map((t) => ({
      value: t.id,
      label: `${t.name} (${t.isInput ? 'Entrada' : 'Salida'})`,
    })) ?? []

  const ingredientById = useMemo(
    () => new Map((ingredientsQuery.data ?? []).map((i) => [i.id, i])),
    [ingredientsQuery.data],
  )

  const ingredientOptions = useMemo(
    () =>
      (ingredientsQuery.data ?? []).map((i) => ({
        value: i.id,
        label: `${i.name} (${INGREDIENT_UNIT_LABEL[i.unit] ?? i.unit})`,
      })),
    [ingredientsQuery.data],
  )

  const selectedMovementType = useMemo(
    () => movementTypesQuery.data?.find((t) => t.id === form.values.ingredientMovementTypeId),
    [movementTypesQuery.data, form.values.ingredientMovementTypeId],
  )

  const openCreate = () => {
    form.setValues({
      ingredientMovementTypeId: movementTypeOptions[0]?.value ?? '',
      documentNumber: '',
      notes: '',
      lines: [newLine()],
    })
    void ingredientsQuery.refetch()
    setDrawerOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const lines = form.values.lines
        .filter((l) => l.ingredientId)
        .map((l) => ({
          ingredientId: l.ingredientId,
          quantity: Number(l.quantity),
        }))

      if (lines.length === 0) throw new Error('Agregue al menos un ingrediente')

      const { data } = await api.post<IngredientMovementDocument>('/api/IngredientMovementDocuments', {
        ingredientMovementTypeId: form.values.ingredientMovementTypeId,
        documentNumber: form.values.documentNumber.trim(),
        notes: form.values.notes.trim() || null,
        lines,
      })
      return data
    },
    onSuccess: () => {
      notifications.show({ title: 'Registrado', message: 'Documento de movimiento aplicado', color: 'teal' })
      setDrawerOpen(false)
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const openDetail = (id: string) => setDetailId(id)

  const columns = useMemo((): ColumnDef<IngredientMovementDocumentListItem>[] => {
    return [
      {
        key: 'documentNumber',
        header: 'Documento',
        sortKey: 'documentnumber',
        filter: 'text',
        filterKey: 'documentNumber',
        render: (row) => (
          <Text
            size="sm"
            fw={500}
            c="teal"
            style={{ cursor: 'pointer' }}
            onClick={() => openDetail(row.id)}
          >
            {row.documentNumber}
          </Text>
        ),
      },
      {
        key: 'occurredAtUtc',
        header: 'Fecha',
        sortKey: 'occurredatutc',
        filter: 'text',
        filterKey: 'occurredAtUtc',
        render: (row) => formatReportDateTime(row.occurredAtUtc),
      },
      {
        key: 'movementTypeName',
        header: 'Tipo',
        sortKey: 'movementtypename',
        filter: 'text',
        filterKey: 'movementTypeName',
        render: (row) => row.movementTypeName,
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
      {
        key: 'lineCount',
        header: 'Ítems',
        sortKey: 'linecount',
        filter: 'text',
        filterKey: 'lineCount',
        align: 'right',
        render: (row) => row.lineCount,
      },
      {
        key: 'createdByUserEmail',
        header: 'Usuario',
        sortKey: 'createdbyuseremail',
        filter: 'text',
        filterKey: 'createdByUserEmail',
        render: (row) => row.createdByUserEmail,
      },
      {
        key: 'actions',
        header: '',
        filter: 'none',
        width: 56,
        align: 'center',
        render: (row) => (
          <ActionIcon variant="light" color="teal" onClick={() => openDetail(row.id)} aria-label="Ver detalle">
            <IconEye size={18} stroke={1.75} />
          </ActionIcon>
        ),
      },
    ]
  }, [])

  const canCreate = ingredientOptions.length > 0 && movementTypeOptions.length > 0

  const addLine = () => {
    form.insertListItem('lines', newLine())
  }

  const removeLine = (index: number) => {
    if (form.values.lines.length <= 1) return
    form.removeListItem('lines', index)
  }

  return (
    <Stack gap="md">
      <PageHeader
        title="Movimientos de inventario"
        description={
          <>
            Documentos de ajuste agrupados por tipo y número. Configure tipos en{' '}
            <Text component={Link} to="/ingredient-movement-types" size="sm" c="teal" span>
              Tipos de movimiento
            </Text>
            .
          </>
        }
      />
      <ListToolbar onAdd={openCreate} addLabel="+ Nuevo documento" />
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
        searchPlaceholder="Buscar documento, tipo o ingrediente…"
        emptyMessage={
          canCreate
            ? 'Sin documentos registrados.'
            : 'Cree tipos de movimiento e ingredientes antes de registrar.'
        }
        renderCard={(item) => (
          <Card
            key={item.id}
            withBorder
            radius="md"
            padding="md"
            style={{ cursor: 'pointer' }}
            onClick={() => openDetail(item.id)}
          >
            <Stack gap={4}>
              <Group justify="space-between" wrap="nowrap">
                <Text fw={600} size="sm">
                  {item.documentNumber}
                </Text>
                <StatusBadge
                  variant={item.isInput ? 'active' : 'inactive'}
                  label={item.isInput ? 'Entrada' : 'Salida'}
                />
              </Group>
              <Text size="xs" c="dimmed">
                {item.movementTypeName} · {formatReportDateTime(item.occurredAtUtc)}
              </Text>
              <Text size="xs" c="dimmed">
                {item.lineCount} ingrediente(s) · {item.createdByUserEmail}
              </Text>
            </Stack>
          </Card>
        )}
      />

      <FormDrawer
        opened={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Registrar documento de movimiento"
      >
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <Select
              label="Tipo de movimiento"
              data={movementTypeOptions}
              required
              disabled={movementTypeOptions.length === 0}
              placeholder={movementTypesQuery.isLoading ? 'Cargando…' : 'Cree un tipo primero'}
              {...form.getInputProps('ingredientMovementTypeId')}
            />
            <TextInput
              label="Número de documento"
              placeholder="Ej. Movimiento 123"
              required
              {...form.getInputProps('documentNumber')}
            />
            <Textarea label="Notas (opcional)" minRows={2} {...form.getInputProps('notes')} />

            <Divider label="Ingredientes" labelPosition="left" />

            {form.values.lines.map((line, index) => {
              const ingredient = line.ingredientId ? ingredientById.get(line.ingredientId) : undefined
              const qty = line.quantity === '' ? null : Number(line.quantity)
              const current = ingredient?.stockQuantity ?? 0
              const projected =
                ingredient && selectedMovementType && qty != null && qty > 0
                  ? selectedMovementType.isInput
                    ? current + qty
                    : current - qty
                  : null

              return (
                <Stack key={index} gap="xs" p="sm" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}>
                  <Group align="flex-end" wrap="nowrap" gap="xs">
                    <Select
                      label={index === 0 ? 'Ingrediente' : undefined}
                      data={ingredientOptions}
                      searchable
                      required
                      style={{ flex: 1 }}
                      placeholder="Seleccione…"
                      {...form.getInputProps(`lines.${index}.ingredientId`)}
                    />
                    <NumberInput
                      label={index === 0 ? 'Cantidad' : undefined}
                      min={0.0001}
                      decimalScale={4}
                      required
                      style={{ width: 120 }}
                      {...form.getInputProps(`lines.${index}.quantity`)}
                    />
                    <ActionIcon
                      color="red"
                      variant="light"
                      mt={index === 0 ? 24 : 0}
                      disabled={form.values.lines.length <= 1}
                      onClick={() => removeLine(index)}
                      aria-label="Quitar línea"
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                  {ingredient && (
                    <Text size="xs" c="dimmed">
                      Stock actual: {formatQuantity(ingredient.stockQuantity)}{' '}
                      {INGREDIENT_UNIT_LABEL[ingredient.unit] ?? ''}
                      {projected != null && (
                        <>
                          {' '}
                          · Resultante:{' '}
                          <Text span c={projected < 0 ? 'red' : undefined}>
                            {formatQuantity(projected)}
                          </Text>
                        </>
                      )}
                    </Text>
                  )}
                </Stack>
              )
            })}

            <Button variant="light" leftSection={<IconPlus size={16} />} onClick={addLine} type="button">
              Agregar ingrediente
            </Button>

            <Button type="submit" fullWidth loading={saveMutation.isPending} disabled={!canCreate} mt="sm">
              Aplicar documento
            </Button>
          </Stack>
        </form>
      </FormDrawer>

      <Modal
        opened={detailId != null}
        onClose={() => setDetailId(null)}
        title={detailQuery.data?.documentNumber ?? 'Detalle del documento'}
        size="lg"
      >
        {detailQuery.isLoading ? (
          <Text size="sm" c="dimmed">
            Cargando…
          </Text>
        ) : detailQuery.data ? (
          <Stack gap="md">
            <Group gap="lg">
              <Text size="sm">
                <Text span fw={600}>
                  Tipo:
                </Text>{' '}
                {detailQuery.data.movementTypeName}
              </Text>
              <StatusBadge
                variant={detailQuery.data.isInput ? 'active' : 'inactive'}
                label={detailQuery.data.isInput ? 'Entrada' : 'Salida'}
              />
            </Group>
            <Text size="sm" c="dimmed">
              {formatReportDateTime(detailQuery.data.occurredAtUtc)} · {detailQuery.data.createdByUserEmail}
            </Text>
            {detailQuery.data.notes ? (
              <Text size="sm">{detailQuery.data.notes}</Text>
            ) : null}
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Ingrediente</Table.Th>
                  <Table.Th ta="right">Stock antes</Table.Th>
                  <Table.Th ta="right">Cantidad</Table.Th>
                  <Table.Th ta="right">Costo ref.</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {detailQuery.data.lines.map((line) => (
                  <Table.Tr key={line.id}>
                    <Table.Td>{line.ingredientName}</Table.Td>
                    <Table.Td ta="right">{formatQuantity(line.stockQuantitySnapshot)}</Table.Td>
                    <Table.Td ta="right">
                      {detailQuery.data!.isInput ? '+' : '−'}
                      {formatQuantity(line.quantity)}
                    </Table.Td>
                    <Table.Td ta="right">
                      {line.unitCostSnapshot != null ? formatUnitCost(line.unitCostSnapshot) : '—'}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Stack>
        ) : null}
      </Modal>
    </Stack>
  )
}
