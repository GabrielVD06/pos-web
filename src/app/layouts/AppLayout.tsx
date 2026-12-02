import {
  AppShell,
  Box,
  Divider,
  NavLink,
  ScrollArea,
  ThemeIcon,
} from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import {
  IconAdjustmentsHorizontal,
  IconBasket,
  IconLayersSubtract,
  IconCalendarStats,
  IconCash,
  IconChartBar,
  IconChefHat,
  IconClipboardList,
  IconFileSpreadsheet,
  IconIdBadge,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconPalette,
  IconReceipt,
  IconSettings,
  IconShieldLock,
  IconShoppingCart,
  IconTags,
  IconTruck,
  IconUsers,
} from '@tabler/icons-react'
import type { TablerIcon } from '@tabler/icons-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useMemo } from 'react'
import { useStockControlMode } from '../../hooks/useStockControlMode'
import { useTiqueterasEnabled } from '../../hooks/useTiqueterasEnabled'
import { FeatureCodes, isTenantAdministrator } from '../../lib/permissions'
import { useAuthStore } from '../../stores/authStore'
import { AppHeader } from './AppHeader'

type NavItem =
  | { section: string }
  | {
      to: string
      label: string
      permission: string
      icon: TablerIcon
      requiresInventory?: boolean
      requiresProductUnits?: boolean
      requiresTiqueteras?: boolean
      alternatePermission?: string
    }
  | { to: string; label: string; platformAdmin: true; icon: TablerIcon }

const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Panel', permission: FeatureCodes.dashboardView, icon: IconLayoutDashboard },

  { section: 'Venta' },
  { to: '/sale', label: 'Venta', permission: FeatureCodes.paymentsCheckout, icon: IconCash },
  { to: '/cashier-shift', label: 'Turno de caja', permission: FeatureCodes.cashierShifts, icon: IconReceipt },
  { to: '/daily-closure', label: 'Cierre diario', permission: FeatureCodes.reportsDailyClosure, icon: IconClipboardList },
  { to: '/planillas', label: 'Planillas', permission: FeatureCodes.reportsDailyClosure, icon: IconFileSpreadsheet },
  { to: '/customers', label: 'Clientes', permission: FeatureCodes.customersManage, icon: IconUsers },

  { section: 'Catálogo' },
  { to: '/product-types', label: 'Categorías', permission: FeatureCodes.catalogProductTypes, icon: IconTags },
  {
    to: '/catalog-attributes',
    label: 'Atributos',
    permission: FeatureCodes.catalogProductTypes,
    icon: IconAdjustmentsHorizontal,
  },
  { to: '/product-models', label: 'Modelos y variantes', permission: FeatureCodes.catalogProducts, icon: IconLayersSubtract },
  { to: '/products', label: 'Productos', permission: FeatureCodes.catalogProducts, icon: IconChefHat },

  { section: 'Reportes' },
  { to: '/reports/sales', label: 'Ventas', permission: FeatureCodes.reportsSales, icon: IconChartBar },
  {
    to: '/reports/sales-by-date',
    label: 'Ventas por fecha',
    permission: FeatureCodes.reportsSalesByDate,
    icon: IconCalendarStats,
  },
  {
    to: '/reports/purchases',
    label: 'Reporte de compras',
    permission: FeatureCodes.reportsPurchases,
    icon: IconShoppingCart,
  },
  {
    to: '/reports/egresos',
    label: 'Reporte de egresos',
    permission: FeatureCodes.reportsEgresos,
    icon: IconCash,
  },
  { section: 'Administración' },
  { to: '/settings', label: 'Configuración', permission: FeatureCodes.settingsTenant, icon: IconSettings },
  {
    to: '/settings/dashboard',
    label: 'Configurar panel',
    permission: FeatureCodes.dashboardConfigure,
    icon: IconLayoutGrid,
  },
  {
    to: '/providers',
    label: 'Proveedores',
    permission: FeatureCodes.procurementProviders,
    icon: IconTruck,
  },
  {
    to: '/purchases',
    label: 'Compras',
    permission: FeatureCodes.procurementPurchases,
    icon: IconBasket,
  },
  { to: '/employees', label: 'Empleados', permission: FeatureCodes.organizationEmployees, icon: IconIdBadge },
  { to: '/team', label: 'Equipo', permission: FeatureCodes.organizationTeam, icon: IconUsers },
  {
    to: '/role-permissions',
    label: 'Roles y permisos',
    permission: FeatureCodes.organizationRoles,
    icon: IconShieldLock,
  },
  {
    to: '/platform/tenant-initial-data',
    label: 'Carga inicial (Excel)',
    platformAdmin: true,
    icon: IconFileSpreadsheet,
  },

  { section: 'Mi cuenta' },
  { to: '/settings/appearance', label: 'Apariencia', permission: FeatureCodes.dashboardView, icon: IconPalette },
]

export function AppLayout() {
  const isMobileNav = useMediaQuery('(max-width: 61.99em)', false, {
    getInitialValueInEffect: false,
  })
  const [opened, { toggle, close, open }] = useDisclosure(!isMobileNav)
  const location = useLocation()
  const permissions = useAuthStore((s) => s.permissions)
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin)
  const isGeneralAdmin = useAuthStore((s) => isTenantAdministrator(s.roles))

  const { inventoryEnabled, productUnitsEnabled } = useStockControlMode()
  const { tiqueterasEnabled } = useTiqueterasEnabled()

  const visibleNav = useMemo(() => {
    const canSee = (item: Exclude<NavItem, { section: string }>) => {
      if ('platformAdmin' in item)
        return item.platformAdmin && isPlatformAdmin && isGeneralAdmin
      // Hide until settings confirm inventory is ON (null/false → hide).
      if ('requiresInventory' in item && item.requiresInventory && inventoryEnabled !== true)
        return false
      if ('requiresProductUnits' in item && item.requiresProductUnits && productUnitsEnabled !== true)
        return false
      if ('requiresTiqueteras' in item && item.requiresTiqueteras && tiqueterasEnabled !== true)
        return false
      if (permissions.includes(item.permission)) return true
      if ('alternatePermission' in item && item.alternatePermission)
        return permissions.includes(item.alternatePermission)
      return false
    }

    return NAV.filter((item) => {
      if ('section' in item) {
        const sectionIndex = NAV.indexOf(item)
        for (let i = sectionIndex + 1; i < NAV.length; i++) {
          const next = NAV[i]
          if ('section' in next) break
          if (canSee(next)) return true
        }
        return false
      }
      return canSee(item)
    })
  }, [permissions, isPlatformAdmin, isGeneralAdmin, inventoryEnabled, productUnitsEnabled, tiqueterasEnabled])

  useEffect(() => {
    if (isMobileNav) close()
    else open()
  }, [isMobileNav, close, open])

  return (
    <AppShell
      mode="fixed"
      header={{ height: 56 }}
      navbar={{
        width: 280,
        breakpoint: 'md',
        collapsed: { mobile: !opened, desktop: !opened },
      }}
      padding="md"
    >
      <AppShell.Header className="app-shell-header" bg="body">
        <AppHeader navOpened={opened} onNavToggle={toggle} />
      </AppShell.Header>

      {opened && isMobileNav ? (
        <Box className="app-shell-navbar-backdrop" onClick={close} aria-hidden />
      ) : null}

      <AppShell.Navbar p="md" className="app-shell-navbar">
        <ScrollArea flex={1} offsetScrollbars>
          {visibleNav.map((item, i) =>
            'section' in item ? (
              <Divider key={`s-${i}`} label={item.section} labelPosition="left" my="sm" />
            ) : (
              <NavLink
                key={item.to}
                component={Link}
                to={item.to}
                label={item.label}
                leftSection={
                  <ThemeIcon variant="light" size="md" radius="md">
                    <item.icon size={16} stroke={1.75} />
                  </ThemeIcon>
                }
                active={
                  location.pathname === item.to ||
                  (item.to !== '/dashboard' && location.pathname.startsWith(`${item.to}/`))
                }
                onClick={isMobileNav ? close : undefined}
              />
            ),
          )}
        </ScrollArea>
      </AppShell.Navbar>

      <AppShell.Main className="app-main">
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
