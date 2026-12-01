import { Box, Burger, Group, Indicator, Menu, Text, UnstyledButton } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconBuildingStore,
  IconCheck,
  IconChevronDown,
  IconLogout,
  IconUser,
} from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import type { AuthResponse, LoginTenantOption, TenantSettings } from '../../api/types'
import { AppLogo } from '../../components/shared/AppLogo'
import { AppUpdateMenuItems, usePwaUpdateWaiting } from '../../components/shared/AppUpdateControls'
import { queryClient } from '../../api/queryClient'
import { applyAuthSession, clearAuthSession } from '../../features/auth/applyAuthSession'
import { ROLE_LABELS } from '../../lib/permissions'
import { resolveTenantLogoUrl } from '../../lib/tenantLogo'
import { useAuthStore } from '../../stores/authStore'

type Props = {
  navOpened: boolean
  onNavToggle: () => void
}

/**
 * Persistent authenticated toolbar (POS brand, tenant context, user actions).
 * Page titles stay in page content — not here.
 */
export function AppHeader({ navOpened, onNavToggle }: Props) {
  const navigate = useNavigate()
  const email = useAuthStore((s) => s.email)
  const roles = useAuthStore((s) => s.roles)
  const tenantSlug = useAuthStore((s) => s.tenantSlug)
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin)

  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })

  const myTenantsQuery = useQuery({
    queryKey: ['auth', 'my-tenants'],
    queryFn: async () => {
      const { data } = await api.get<LoginTenantOption[]>('/api/Auth/my-tenants')
      return data
    },
    enabled: isPlatformAdmin,
    staleTime: 60_000,
  })

  const switchTenantMutation = useMutation({
    mutationFn: async (slug: string) => {
      const { data } = await api.post<AuthResponse>('/api/Auth/switch-tenant', {
        tenantSlug: slug,
      })
      return data
    },
    onSuccess: (data) => {
      applyAuthSession(data)
      queryClient.clear()
      notifications.show({
        title: 'Local cambiado',
        message: data.tenantSlug,
        color: 'teal',
      })
      navigate('/dashboard', { replace: true })
    },
    onError: (err) =>
      notifications.show({
        title: 'No se pudo cambiar de local',
        message: getApiErrorMessage(err),
        color: 'red',
      }),
  })

  const tenantLabel =
    settingsQuery.data?.tradeName?.trim() ||
    settingsQuery.data?.legalName?.trim() ||
    tenantSlug

  useEffect(() => {
    const label = tenantLabel?.trim()
    document.title = label ? `POS - ${label}` : 'POS'
    return () => {
      document.title = 'POS'
    }
  }, [tenantLabel])

  const tenantLogoSrc = resolveTenantLogoUrl(settingsQuery.data?.logoUrl)

  const roleSummary = useMemo(() => {
    const labels = roles.map((role) => ROLE_LABELS[role] ?? role)
    return labels.length > 0 ? labels.join(', ') : null
  }, [roles])

  const displayName = email?.split('@')[0] || email || 'Usuario'
  const updateWaiting = usePwaUpdateWaiting()
  const otherTenants = (myTenantsQuery.data ?? []).filter((t) => t.slug !== tenantSlug)

  return (
    <Group h="100%" px="md" wrap="nowrap" w="100%" justify="space-between" gap="sm">
      <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
        <Burger
          opened={navOpened}
          onClick={onNavToggle}
          size="sm"
          aria-label={navOpened ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
          className="app-header-icon-btn"
        />
        <AppLogo variant="header" />
      </Group>

      <Group
        gap={8}
        wrap="nowrap"
        justify="center"
        style={{ flex: 1, minWidth: 0 }}
        title={tenantSlug || undefined}
      >
        {tenantLogoSrc ? (
          <Box
            component="img"
            src={tenantLogoSrc}
            alt=""
            h={28}
            w="auto"
            maw={{ base: 72, sm: 96 }}
            style={{ objectFit: 'contain', display: 'block', flexShrink: 0 }}
          />
        ) : null}
        <Text fw={600} size="sm" lineClamp={1} style={{ minWidth: 0 }} visibleFrom="xs">
          {tenantLabel}
        </Text>
      </Group>

      <Menu shadow="md" width={260} position="bottom-end" withinPortal>
        <Menu.Target>
          <UnstyledButton
            className="app-header-user-btn"
            aria-label="Menú de usuario"
            aria-haspopup="menu"
          >
            <Group gap={6} wrap="nowrap">
              <Indicator disabled={!updateWaiting} color="orange" size={8} offset={2} processing>
                <IconUser size={18} stroke={1.75} aria-hidden />
              </Indicator>
              <Text size="sm" fw={500} lineClamp={1} visibleFrom="sm" maw={140}>
                {displayName}
              </Text>
              <IconChevronDown size={14} stroke={1.75} aria-hidden />
            </Group>
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          {email ? <Menu.Label>{email}</Menu.Label> : null}
          {roleSummary ? <Menu.Label>{roleSummary}</Menu.Label> : null}
          {tenantSlug ? (
            <Menu.Label>
              Local: {tenantLabel}
              {tenantSlug !== tenantLabel ? ` (${tenantSlug})` : null}
            </Menu.Label>
          ) : null}
          <AppUpdateMenuItems />

          {isPlatformAdmin ? (
            <>
              <Menu.Divider />
              <Menu.Label>Cambiar de local</Menu.Label>
              {(myTenantsQuery.data ?? []).map((tenant) => {
                const active = tenant.slug === tenantSlug
                return (
                  <Menu.Item
                    key={tenant.slug}
                    leftSection={
                      active ? (
                        <IconCheck size={16} stroke={1.75} />
                      ) : (
                        <IconBuildingStore size={16} stroke={1.75} />
                      )
                    }
                    disabled={active || switchTenantMutation.isPending}
                    onClick={() => {
                      if (!active) switchTenantMutation.mutate(tenant.slug)
                    }}
                  >
                    {tenant.name}
                    <Text span size="xs" c="dimmed" ml={6}>
                      {tenant.slug}
                    </Text>
                  </Menu.Item>
                )
              })}
              {myTenantsQuery.isLoading ? (
                <Menu.Item disabled>Cargando locales…</Menu.Item>
              ) : null}
              {!myTenantsQuery.isLoading && otherTenants.length === 0 && (myTenantsQuery.data?.length ?? 0) <= 1 ? (
                <Menu.Item disabled>Solo tienes un local</Menu.Item>
              ) : null}
            </>
          ) : null}

          <Menu.Divider />
          <Menu.Item
            color="red"
            leftSection={<IconLogout size={16} stroke={1.75} />}
            onClick={() => {
              clearAuthSession()
              queryClient.clear()
              navigate('/login')
            }}
          >
            Cerrar sesión
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  )
}
