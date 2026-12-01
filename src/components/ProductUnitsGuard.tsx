import { Center, Loader } from '@mantine/core'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useStockControlMode } from '../hooks/useStockControlMode'

/** Blocks product-production UI unless tenant uses ProductUnits stock mode. */
export function ProductUnitsGuard({ children }: { children: ReactNode }) {
  const { productUnitsEnabled, isLoading } = useStockControlMode()

  if (isLoading || productUnitsEnabled === null) {
    return (
      <Center mih={240}>
        <Loader size="sm" />
      </Center>
    )
  }

  if (!productUnitsEnabled) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
