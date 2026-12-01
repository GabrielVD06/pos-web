import { Center, Loader, Stack } from '@mantine/core'
import type { ReactNode } from 'react'
import { ListEmptyState } from '../shared/ListStates'

type Props = {
  loading: boolean
  empty: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyClearLabel?: string
  onClearEmpty?: () => void
  /** @deprecated prefer emptyTitle */
  emptyMessage?: string
  children: ReactNode
}

export function EntityList({
  loading,
  empty,
  emptyTitle,
  emptyDescription,
  emptyClearLabel,
  onClearEmpty,
  emptyMessage = 'Aún no hay registros.',
  children,
}: Props) {
  if (loading) {
    return (
      <Center py="xl">
        <Loader size="sm" />
      </Center>
    )
  }
  if (empty) {
    return (
      <ListEmptyState
        title={emptyTitle ?? emptyMessage}
        description={emptyDescription}
        clearLabel={emptyClearLabel}
        onClear={onClearEmpty}
      />
    )
  }
  return <Stack gap="sm">{children}</Stack>
}
