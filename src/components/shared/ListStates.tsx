import { Button, Center, Stack, Text } from '@mantine/core'
import { IconFilterOff, IconPlus, IconRefresh } from '@tabler/icons-react'

type EmptyProps = {
  title: string
  description?: string
  clearLabel?: string
  onClear?: () => void
  primaryLabel?: string
  onPrimary?: () => void
}

/** Empty list vs no search/filter matches. */
export function ListEmptyState({
  title,
  description,
  clearLabel = 'Limpiar búsqueda',
  onClear,
  primaryLabel,
  onPrimary,
}: EmptyProps) {
  return (
    <Center py="xl" px="md">
      <Stack gap="sm" align="center" maw={360}>
        <Text fw={600} size="sm" ta="center">
          {title}
        </Text>
        {description ? (
          <Text size="sm" c="dimmed" ta="center">
            {description}
          </Text>
        ) : null}
        {onClear ? (
          <Button variant="light" leftSection={<IconFilterOff size={16} />} onClick={onClear}>
            {clearLabel}
          </Button>
        ) : null}
        {onPrimary ? (
          <Button leftSection={<IconPlus size={16} />} onClick={onPrimary}>
            {primaryLabel}
          </Button>
        ) : null}
      </Stack>
    </Center>
  )
}

type ErrorProps = {
  onRetry?: () => void
}

export function ListErrorState({ onRetry }: ErrorProps) {
  return (
    <Center py="xl" px="md">
      <Stack gap="sm" align="center" maw={360}>
        <Text fw={600} size="sm" ta="center">
          No pudimos cargar los registros
        </Text>
        <Text size="sm" c="dimmed" ta="center">
          Ocurrió un problema al obtener la información.
        </Text>
        {onRetry ? (
          <Button variant="light" leftSection={<IconRefresh size={16} />} onClick={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </Stack>
    </Center>
  )
}

export function listEmptyCopy(opts: {
  search: string
  hasFilters: boolean
  entityPlural?: string
}): { title: string; description?: string; clearLabel: string } {
  const q = opts.search.trim()
  if (q || opts.hasFilters) {
    return {
      title: 'No encontramos resultados',
      description: q
        ? `No hay registros que coincidan con "${q}".`
        : 'No hay registros que coincidan con los filtros.',
      clearLabel: q && !opts.hasFilters ? 'Limpiar búsqueda' : 'Limpiar filtros',
    }
  }
  return {
    title: opts.entityPlural ? `No hay ${opts.entityPlural}` : 'Aún no hay registros',
    description: opts.entityPlural
      ? `Aún no has creado ningún elemento en ${opts.entityPlural}.`
      : undefined,
    clearLabel: 'Limpiar búsqueda',
  }
}
