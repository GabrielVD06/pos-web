import { Center, Stack, Text, Title } from '@mantine/core'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { isTenantAdministrator } from '../lib/permissions'
import { useAuthStore } from '../stores/authStore'

type PlatformGuardProps = {
  children: ReactNode
}

export function PlatformGuard({ children }: PlatformGuardProps) {
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin)
  const isGeneralAdmin = useAuthStore((s) => isTenantAdministrator(s.roles))

  if (!isPlatformAdmin || !isGeneralAdmin) {
    return (
      <>
        <Center mih="50vh">
          <Stack align="center" gap="xs" maw={360}>
            <Title order={3}>Acceso restringido</Title>
            <Text c="dimmed" ta="center">
              Esta sección es solo para Administrator Gral. de plataforma.
            </Text>
          </Stack>
        </Center>
        <Navigate to="/dashboard" replace />
      </>
    )
  }

  return children
}
