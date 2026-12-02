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
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import { buildListUrl, optionsListQuery, type PagedResult } from '../../../api/paging'
import type {
  ProductListItem,
  ProductProductionDocument,
  ProductProductionDocumentListItem,
  TenantSettings,
} from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PagedEntityView } from '../../../components/data-table/PagedEntityView'
import type { ColumnDef } from '../../../components/data-table/types'
import { BarcodeCapture } from '../../../components/shared/BarcodeCapture'
import { PageHeader } from '../../../components/shared/PageHeader'
import { useInvalidate } from '../../../hooks/useInvalidate'
import { usePagedListQuery } from '../../../hooks/usePagedListQuery'
import { usePagedListState } from '../../../hooks/usePagedListState'
import { EProductType } from '../../../lib/enums'
import { formatQuantity } from '../../../lib/quantity'
import { formatReportDateTime } from '../../../lib/reportDates'

type LineDraft = {
  productId: string
  quantity: number | string
}

function newLine(): LineDraft {
  return { productId: '', quantity: '' }
}

export function ProductProductionsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const invalidate = useInvalidate(['productProductionDocuments', 'products'])
  const list = usePagedListState('occurredAtUtc', { sortDir: 'desc' })
  const listQuery = usePagedListQuery<ProductProductionDocumentListItem>(
    'productProductionDocuments',
    '/api/ProductProductionDocuments',
    list,
  )

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })
  const barcodesEnabled = settingsQuery.data?.barcodesEnabled !== false
  const codeFormat = settingsQuery.data?.productCodeFormat === 1 ? 'qr' : 'barcode'

  const productsQuery = useQuery({
    queryKey: ['products', 'production-options'],
    queryFn: async () => {
      const { data } = await api.get<PagedResult<ProductListItem>>(
        buildListUrl('/api/Products', { ...optionsListQuery('name'), pageSize: 500 }),
      )
      return data.items.filter(
        (p) =>
          p.isActive &&
          p.compositionType !== EProductType.Bundle &&
          !p.lunchTicketPackSize,
      )
    },
  })

  const detailQuery = useQuery({
    queryKey: ['productProductionDocument', detailId],
    queryFn: async () => {
      const { data } = await api.get<ProductProductionDocument>(
        `/api/ProductProductionDocuments/${detailId}`,
      )
      return data
    },
    enabled: detailId != null,
  })

  const form = useForm({
    initialValues: {
      documentNumber: '',
      notes: '',
      lines: [newLine()] as LineDraft[],
    },
    validate: {
      documentNumber: (v) => (v.trim().length < 1 ? 'El número de documento es obligatorio' : null),
    },
  })

  const productById = useMemo(
    () => new Map((productsQuery.data ?? []).map((p) => [p.id, p])),
    [productsQuery.data],
  )

  const productOptions = useMemo(
    () =>
      (productsQuery.data ?? []).map((p) => ({
        value: p.id,
        label: p.name,
      })),
    [productsQuery.data],
  )

  const openCreate = async () => {
    form.setValues({
      documentNumber: '',
      notes: '',
      lines: [newLine()],
    })
    void productsQuery.refetch()
    setDrawerOpen(true)
    try {
      const { data } = await api.get<{ documentNumber: string }>(
        '/api/ProductProductionDocuments/next-document-number',
      )
      if (data.documentNumber) {
        form.setFieldValue('documentNumber', data.documentNumber)
      }
    } catch {
      // User can still type a number; API also assigns one if left blank.
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const lines = form.values.lines
        .filter((l) => l.productId)
        .map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
        }))

      if (lines.length === 0) throw new Error('Agregue al menos un producto')

      const { data } = await api.post<ProductProductionDocument>('/api/ProductProductionDocuments', {
        documentNumber: form.values.documentNumber.trim(),
        notes: form.values.notes.trim() || null,
        lines,
      })
      return data
    },
    onSuccess: () => {
      notifications.show({ title: 'Registrado', message: 'Producción aplicada al stock', color: 'teal' })
      setDrawerOpen(false)
      invalidate()
    },
    onError: (err) =>
      notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const openDetail = (id: string) => setDetailId(id)

  const columns = useMemo((): ColumnDef<ProductProductionDocumentListItem>[] => {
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

  const canCreate = productOptions.length > 0

  const addLine = () => {
    form.insertListItem('lines', newLine())
  }

  const removeLine = (index: number) => {
    if (form.values.lines.length <= 1) return
    form.removeListItem('lines', index)
  }

  const applyBarcodeToDraft = async (code: string) => {
    try {
      const { data } = await api.get<ProductListItem>(
        `/api/Products/by-barcode/${encodeURIComponent(code)}`,
      )
      if (!productById.has(data.id)) {
        notifications.show({
          title: 'Producto no disponible',
          message: 'Solo productos activos de preparado o reventa entran en producción.',
          color: 'orange',
        })
        return
      }

      const lines = form.values.lines
      const existingIndex = lines.findIndex((line) => line.productId === data.id)
      if (existingIndex >= 0) {
        const current = Number(lines[existingIndex]!.quantity) || 0
        form.setFieldValue(`lines.${existingIndex}.quantity`, current + 1)
      } else {
        const emptyIndex = lines.findIndex((line) => !line.productId)
        if (emptyIndex >= 0) {
          form.setFieldValue(`lines.${emptyIndex}.productId`, data.id)
          form.setFieldValue(`lines.${emptyIndex}.quantity`, 1)
        } else {
          form.insertListItem('lines', { productId: data.id, quantity: 1 })
        }
      }
      notifications.show({
        title: data.name,
        message: '+1 en producción',
        color: 'teal',
        autoClose: 1200,
      })
    } catch (err) {
      notifications.show({
        title: 'Código no encontrado',
        message: `${getApiErrorMessage(err)} (leído: ${code}). Genere el código, pulse Guardar en Productos y vuelva a imprimir.`,
        color: 'orange',
      })
    }
  }

  return (
    <Stack gap="md">
      <PageHeader
        title="Producción de productos"
        description="Registre lotes de producción. Cada documento suma unidades al stock del producto (acumulativo)."
      />
      <ListToolbar onAdd={() => void openCreate()} addLabel="+ Nueva producción" />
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
        searchPlaceholder="Buscar documento o producto…"
        emptyMessage={
          canCreate
            ? 'Sin producciones registradas.'
            : 'Cree productos activos (preparados o reventa) antes de registrar producción.'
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
              <Text fw={600} size="sm">
                {item.documentNumber}
              </Text>
              <Text size="xs" c="dimmed">
                {formatReportDateTime(item.occurredAtUtc)}
              </Text>
              <Text size="xs" c="dimmed">
                {item.lineCount} producto(s) · {item.createdByUserEmail}
              </Text>
            </Stack>
          </Card>
        )}
      />

      <FormDrawer opened={drawerOpen} onClose={() => setDrawerOpen(false)} title="Registrar producción">
        <form onSubmit={form.onSubmit(() => saveMutation.mutate())}>
          <Stack gap="sm">
            <TextInput
              label="Número de documento"
              description="Sugerido automáticamente (fecha + consecutivo). Puedes cambiarlo."
              placeholder="Ej. PROD-20261121-0001"
              required
              {...form.getInputProps('documentNumber')}
            />
            <Textarea label="Notas (opcional)" minRows={2} {...form.getInputProps('notes')} />

            <Divider label="Productos" labelPosition="left" />

            {barcodesEnabled ? (
              <BarcodeCapture
                codeFormat={codeFormat}
                disabled={!canCreate || saveMutation.isPending}
                onCode={(code) => {
                  void applyBarcodeToDraft(code)
                }}
              />
            ) : null}

            {form.values.lines.map((line, index) => {
              const product = line.productId ? productById.get(line.productId) : undefined
              const qty = line.quantity === '' ? null : Number(line.quantity)
              const current = product?.stockQuantity ?? 0
              const projected = product && qty != null && qty > 0 ? current + qty : null

              return (
                <Stack
                  key={index}
                  gap="xs"
                  p="sm"
                  style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}
                >
                  <Group align="flex-end" wrap="nowrap" gap="xs">
                    <Select
                      label={index === 0 ? 'Producto' : undefined}
                      data={productOptions}
                      searchable
                      required
                      style={{ flex: 1 }}
                      placeholder="Seleccione…"
                      {...form.getInputProps(`lines.${index}.productId`)}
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
                  {product && (
                    <Text size="xs" c="dimmed">
                      Stock actual: {formatQuantity(product.stockQuantity ?? 0)}
                      {projected != null && (
                        <>
                          {' '}
                          · Resultante: {formatQuantity(projected)}
                        </>
                      )}
                    </Text>
                  )}
                </Stack>
              )
            })}

            <Button variant="light" leftSection={<IconPlus size={16} />} onClick={addLine} type="button">
              Agregar producto
            </Button>

            <Button type="submit" fullWidth loading={saveMutation.isPending} disabled={!canCreate} mt="sm">
              Aplicar producción
            </Button>
          </Stack>
        </form>
      </FormDrawer>

      <Modal
        opened={detailId != null}
        onClose={() => setDetailId(null)}
        title={detailQuery.data?.documentNumber ?? 'Detalle de producción'}
        size="lg"
      >
        {detailQuery.isLoading ? (
          <Text size="sm" c="dimmed">
            Cargando…
          </Text>
        ) : detailQuery.data ? (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              {formatReportDateTime(detailQuery.data.occurredAtUtc)} · {detailQuery.data.createdByUserEmail}
            </Text>
            {detailQuery.data.notes ? <Text size="sm">{detailQuery.data.notes}</Text> : null}
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Producto</Table.Th>
                  <Table.Th ta="right">Stock antes</Table.Th>
                  <Table.Th ta="right">Cantidad</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {detailQuery.data.lines.map((line) => (
                  <Table.Tr key={line.id}>
                    <Table.Td>{line.productName}</Table.Td>
                    <Table.Td ta="right">{formatQuantity(line.stockQuantitySnapshot)}</Table.Td>
                    <Table.Td ta="right">+{formatQuantity(line.quantity)}</Table.Td>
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
