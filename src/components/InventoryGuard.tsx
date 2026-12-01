import { Center, Loader } from '@mantine/core'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useInventoryEnabled } from '../hooks/useInventoryEnabled'

/** Blocks inventory/procurement UI when the tenant has inventory disabled. */
export function InventoryGuard({ children }: { children: ReactNode }) {
  const { inventoryEnabled, isLoading } = useInventoryEnabled()

  if (isLoading || inventoryEnabled === null) {
    return (
      <Center mih={240}>
        <Loader size="sm" />
      </Center>
    )
  }

  if (!inventoryEnabled) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
