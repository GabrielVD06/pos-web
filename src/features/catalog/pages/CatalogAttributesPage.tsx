import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  ColorInput,
  Group,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { CatalogAttribute } from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PageHeader } from '../../../components/shared/PageHeader'
import { ValueSwatch } from '../../../components/shared/ValueSwatch'
import { useInvalidate } from '../../../hooks/useInvalidate'

type ValueRow = { key: string; id: string | null; value: string; colorHex: string; isActive: boolean }

let rowKey = 0
const nextKey = () => `row-${++rowKey}`

export function CatalogAttributesPage() {
  const [includeInactive, setIncludeInactive] = useState(false)
  const [drawer, setDrawer] = useState<'create' | CatalogAttribute | null>(null)
  const [name, setName] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [rows, setRows] = useState<ValueRow[]>([])
  const [newValue, setNewValue] = useState('')
  const invalidate = useInvalidate(['catalogAttributes'])

  const listQuery = useQuery({
    queryKey: ['catalogAttributes', includeInactive],
    queryFn: async () => {
      const { data } = await api.get<CatalogAttribute[]>('/api/catalog-attributes', {
        params: { includeInactive },
      })
      return data
    },
  })

  const openCreate = () => {
    setName('')
    setIsActive(true)
    setRows([])
    setNewValue('')
    setDrawer('create')
  }

  const openEdit = (item: CatalogAttribute) => {
    setName(item.name)
    setIsActive(item.isActive)
    setRows(
      item.values.map((v) => ({
        key: nextKey(),
        id: v.id,
        value: v.value,
        colorHex: v.colorHex ?? '',
        isActive: v.isActive,
      })),
    )
    setNewValue('')
    setDrawer(item)
  }

  const addValues = () => {
    const parts = newValue
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
    if (parts.length === 0) return
    setRows((current) => {
      const existing = new Set(current.map((r) => r.value.toLowerCase()))
      const added = parts
        .filter((p) => !existing.has(p.toLowerCase()))
        .map((p) => ({ key: nextKey(), id: null, value: p, colorHex: '', isActive: true }))
      return [...current, ...added]
    })
    setNewValue('')
  }

  const move = (index: number, delta: number) => {
    setRows((current) => {
      const target = index + delta
      if (target < 0 || target >= current.length) return current
      const copy = [...current]
      ;[copy[index], copy[target]] = [copy[target], copy[index]]
      return copy
    })
  }

  const updateRow = (key: string, patch: Partial<ValueRow>) =>
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        isActive,
        values: rows.map((r) => ({
          id: r.id,
          value: r.value.trim(),
          colorHex: r.colorHex.trim() || null,
          isActive: r.isActive,
        })),
      }
      if (drawer === 'create') {
        const { data } = await api.post<CatalogAttribute>('/api/catalog-attributes', payload)
        return data
      }
      const { data } = await api.put<CatalogAttribute>(`/api/catalog-attributes/${drawer!.id}`, payload)
      return data
    },
    onSuccess: () => {
      notifications.show({ title: 'Guardado', message: 'Atributo guardado', color: 'teal' })
      setDrawer(null)
      invalidate()
    },
    onError: (err) => notifications.show({ title: 'Error', message: getApiErrorMessage(err), color: 'red' }),
  })

  const showSwatches = /color/i.test(name)

  return (
    <Stack gap="md">
      <PageHeader
        title="Atributos"
        description="Listas fijas por tienda (Color, Talla, Medida, Material, Voltaje…). En cada categoría se decide si separan variantes con su propio stock o si son solo especificaciones."
      />
      <ListToolbar
        onAdd={openCreate}
        addLabel="+ Nuevo atributo"
        includeInactive={includeInactive}
        onIncludeInactiveChange={setIncludeInactive}
      />

      {listQuery.data && listQuery.data.length === 0 ? (
        <Alert color="gray" variant="light">
          Aún no hay atributos. Cree, por ejemplo, Color con sus valores y luego asígnelo a una categoría.
        </Alert>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
        {(listQuery.data ?? []).map((item) => (
          <Card
            key={item.id}
            withBorder
            radius="md"
            padding="sm"
            style={{ cursor: 'pointer', opacity: item.isActive ? 1 : 0.55 }}
            onClick={() => openEdit(item)}
          >
            <Group justify="space-between" mb={6}>
              <Text fw={600}>{item.name}</Text>
              <Text size="xs" c="dimmed">
                {item.values.filter((v) => v.isActive).length} valores
              </Text>
            </Group>
            <Group gap={4} mb={6}>
              {item.values
                .filter((v) => v.isActive)
                .slice(0, 14)
                .map((v) => (
                  <Badge key={v.id} variant="light" color="gray" size="sm" tt="none">
                    <ValueSwatch hex={v.colorHex} />
                    {v.value}
                  </Badge>
                ))}
              {item.values.length === 0 ? (
                <Text size="xs" c="dimmed">
                  Sin lista (texto libre, solo para especificaciones)
                </Text>
              ) : null}
            </Group>
            <Text size="xs" c="dimmed">
              {item.productTypeNames.length > 0
                ? `Categorías: ${item.productTypeNames.join(', ')}`
                : 'Sin categorías asignadas'}
            </Text>
          </Card>
        ))}
      </SimpleGrid>

      <FormDrawer
        opened={drawer !== null}
        onClose={() => setDrawer(null)}
        title={drawer === 'create' ? 'Nuevo atributo' : 'Editar atributo'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            saveMutation.mutate()
          }}
        >
          <Stack gap="sm">
            <TextInput
              label="Nombre"
              placeholder="Color, Talla, Medida, Material…"
              required
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
            />
            {drawer !== 'create' ? (
              <Switch label="Activo" checked={isActive} onChange={(e) => setIsActive(e.currentTarget.checked)} />
            ) : null}

            <Text size="sm" fw={500}>
              Valores (en el orden en que se mostrarán)
            </Text>
            <Group gap="xs" align="flex-end" wrap="nowrap">
              <TextInput
                style={{ flex: 1 }}
                placeholder="Ej. S, M, L, XL"
                description="Puede pegar varios separados por coma"
                value={newValue}
                onChange={(e) => setNewValue(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addValues()
                  }
                }}
              />
              <Button type="button" variant="light" leftSection={<IconPlus size={14} />} onClick={addValues}>
                Agregar
              </Button>
            </Group>

            <Stack gap={6}>
              {rows.map((row, index) => (
                <Group key={row.key} gap={6} wrap="nowrap" style={{ opacity: row.isActive ? 1 : 0.5 }}>
                  <TextInput
                    size="xs"
                    style={{ flex: 1 }}
                    value={row.value}
                    onChange={(e) => updateRow(row.key, { value: e.currentTarget.value })}
                  />
                  {showSwatches ? (
                    <ColorInput
                      size="xs"
                      w={120}
                      placeholder="#RRGGBB"
                      format="hex"
                      value={row.colorHex}
                      onChange={(value) => updateRow(row.key, { colorHex: value })}
                    />
                  ) : null}
                  <Switch
                    size="xs"
                    aria-label="Activo"
                    checked={row.isActive}
                    onChange={(e) => updateRow(row.key, { isActive: e.currentTarget.checked })}
                  />
                  <ActionIcon variant="subtle" size="sm" aria-label="Subir" onClick={() => move(index, -1)}>
                    <IconArrowUp size={14} />
                  </ActionIcon>
                  <ActionIcon variant="subtle" size="sm" aria-label="Bajar" onClick={() => move(index, 1)}>
                    <IconArrowDown size={14} />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="sm"
                    aria-label="Quitar"
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                  >
                    <IconTrash size={14} />
                  </ActionIcon>
                </Group>
              ))}
            </Stack>
            <Text size="xs" c="dimmed">
              Si quita un valor que ya usan variantes, se desactiva en lugar de borrarse. Sin valores, el atributo
              solo sirve como especificación de texto libre.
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
