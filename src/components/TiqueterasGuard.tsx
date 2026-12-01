import { Center, Loader } from '@mantine/core'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useTiqueterasEnabled } from '../hooks/useTiqueterasEnabled'

/** Blocks Tiquetera UI when the tenant has the feature disabled. */
export function TiqueterasGuard({ children }: { children: ReactNode }) {
  const { tiqueterasEnabled, isLoading } = useTiqueterasEnabled()

  if (isLoading || tiqueterasEnabled === null) {
    return (
      <Center mih={240}>
        <Loader size="sm" />
      </Center>
    )
  }

  if (!tiqueterasEnabled) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
