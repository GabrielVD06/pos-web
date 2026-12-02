import { ActionIcon, Badge, Group, SegmentedControl, Select, Stack, Text } from '@mantine/core'
import { IconArrowDown, IconArrowUp, IconTrash } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import type { CatalogAttribute } from '../../../api/types'
import { formDrawerSelectComboboxProps } from '../../../lib/formDrawerSelect'

export type AssignedAttribute = { catalogAttributeId: string; isVariant: boolean }

type Props = {
  attributes: CatalogAttribute[]
  value: AssignedAttribute[]
  onChange: (next: AssignedAttribute[]) => void
}

const AXIS_HINT = ['filas de la matriz', 'columnas de la matriz', 'filtro']

/** Assign store attributes to a category as variant axes or specifications. */
export function ProductTypeAttributesEditor({ attributes, value, onChange }: Props) {
  const byId = new Map(attributes.map((a) => [a.id, a]))
  const available = attributes.filter((a) => a.isActive && !value.some((v) => v.catalogAttributeId === a.id))

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= value.length) return
    const copy = [...value]
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
    onChange(copy)
  }

  let variantIndex = 0

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        Atributos de la categoría
      </Text>
      <Text size="xs" c="dimmed">
        <strong>Variante</strong>: crea un producto por combinación, con su propio código y stock (Color × Talla,
        Medida × Material). <strong>Especificación</strong>: solo describe el producto (Voltaje, Garantía). El
        orden de las variantes define filas, columnas y filtro de la matriz.
      </Text>

      {value.map((item, index) => {
        const attribute = byId.get(item.catalogAttributeId)
        const hint = item.isVariant ? AXIS_HINT[Math.min(variantIndex++, 2)] : null
        const hasValues = (attribute?.values.filter((v) => v.isActive).length ?? 0) > 0
        return (
          <Group key={item.catalogAttributeId} gap={6} wrap="nowrap" align="center">
            <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
              <Text size="sm" truncate>
                {attribute?.name ?? '—'}
              </Text>
              {hint ? (
                <Text size="xs" c="dimmed">
                  {hint}
                </Text>
              ) : null}
            </Stack>
            <SegmentedControl
              size="xs"
              value={item.isVariant ? 'variant' : 'spec'}
              data={[
                { value: 'variant', label: 'Variante', disabled: !hasValues },
                { value: 'spec', label: 'Especificación' },
              ]}
              onChange={(next) =>
                onChange(value.map((v, i) => (i === index ? { ...v, isVariant: next === 'variant' } : v)))
              }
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
              onClick={() => onChange(value.filter((_, i) => i !== index))}
            >
              <IconTrash size={14} />
            </ActionIcon>
          </Group>
        )
      })}

      {value.length === 0 ? (
        <Badge variant="light" color="gray" tt="none" style={{ alignSelf: 'flex-start' }}>
          Sin atributos: los productos de esta categoría son simples
        </Badge>
      ) : null}

      <Select
        placeholder={available.length > 0 ? 'Agregar atributo…' : 'No hay más atributos'}
        data={available.map((a) => ({ value: a.id, label: a.name }))}
        value={null}
        disabled={available.length === 0}
        searchable
        comboboxProps={formDrawerSelectComboboxProps}
        onChange={(id) => {
          if (!id) return
          const attribute = byId.get(id)
          const hasValues = (attribute?.values.filter((v) => v.isActive).length ?? 0) > 0
          onChange([...value, { catalogAttributeId: id, isVariant: hasValues }])
        }}
      />
      <Text size="xs" c="dimmed">
        ¿Falta un atributo o un valor? Créelo en <Link to="/catalog-attributes">Atributos</Link>.
      </Text>
    </Stack>
  )
}
