import { Center, Stack, Text, Title } from '@mantine/core'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import {
  isInventoryRoute,
  isPlatformOnlyRoute,
  isProductUnitsRoute,
  isTiqueterasRoute,
  resolveRoutePermission,
} from '../app/routePermissions'
import { FeatureCodes } from '../lib/permissions'
import { useAuthStore } from '../stores/authStore'
import { FeatureGuard } from './FeatureGuard'
import { InventoryGuard } from './InventoryGuard'
import { PlatformGuard } from './PlatformGuard'
import { ProductUnitsGuard } from './ProductUnitsGuard'
import { TiqueterasGuard } from './TiqueterasGuard'

function TiqueterasFeatureGate({ children }: { children: React.ReactNode }) {
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const allowed =
    hasPermission(FeatureCodes.paymentsCheckout) || hasPermission(FeatureCodes.catalogProducts)

  if (!allowed) {
    return (
      <>
        <Center mih="50vh">
          <Stack align="center" gap="xs" maw={360}>
            <Title order={3}>Acceso restringido</Title>
            <Text c="dimmed" ta="center">
              No tiene permiso para ver esta sección.
            </Text>
          </Stack>
        </Center>
        <Navigate to="/dashboard" replace />
      </>
    )
  }

  return children
}

export function FeatureRoute() {
  const { pathname } = useLocation()

  if (isPlatformOnlyRoute(pathname)) {
    return (
      <PlatformGuard>
        <Outlet />
      </PlatformGuard>
    )
  }

  if (isTiqueterasRoute(pathname)) {
    return (
      <TiqueterasGuard>
        <TiqueterasFeatureGate>
          <Outlet />
        </TiqueterasFeatureGate>
      </TiqueterasGuard>
    )
  }

  const permission = resolveRoutePermission(pathname)

  const gated = !permission ? (
    <Outlet />
  ) : (
    <FeatureGuard permission={permission}>
      <Outlet />
    </FeatureGuard>
  )

  if (isInventoryRoute(pathname)) {
    return <InventoryGuard>{gated}</InventoryGuard>
  }

  if (isProductUnitsRoute(pathname)) {
    return <ProductUnitsGuard>{gated}</ProductUnitsGuard>
  }

  return gated
}
