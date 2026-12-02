import { FeatureCodes, type FeatureCode } from '../lib/permissions'

/** Routes only for Platform:AdminEmails users (not tenant feature permissions). */
export const PLATFORM_ONLY_ROUTES = new Set(['/platform/tenant-initial-data'])

export function isPlatformOnlyRoute(pathname: string): boolean {
  return PLATFORM_ONLY_ROUTES.has(pathname)
}

/**
 * Paths that require tenant InventoryEnabled (nav + deep-link guard).
 * Compras / proveedores / catálogo de ingredientes stay available when inventory is off
 * (purchases record invoices without stock side-effects).
 */
const INVENTORY_ROUTE_PREFIXES = [
  '/ingredient-movement-types',
  '/ingredient-movements',
  '/reports/ingredients',
]

const PRODUCT_UNITS_ROUTE_PREFIXES = ['/product-productions']

export function isInventoryRoute(pathname: string): boolean {
  if (pathname.startsWith('/products/') && pathname.endsWith('/recipe')) {
    return true
  }

  return INVENTORY_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export function isProductUnitsRoute(pathname: string): boolean {
  return PRODUCT_UNITS_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export function isTiqueterasRoute(pathname: string): boolean {
  return pathname === '/tiqueteras' || pathname.startsWith('/tiqueteras/')
}

/** Route path → required feature permission (must match AppLayout nav). */
export const ROUTE_PERMISSIONS: Record<string, FeatureCode> = {
  '/dashboard': FeatureCodes.dashboardView,
  '/service': FeatureCodes.serviceSalon,
  '/payments': FeatureCodes.paymentsCheckout,
  '/cashier-shift': FeatureCodes.cashierShifts,
  '/daily-closure': FeatureCodes.reportsDailyClosure,
  '/planillas': FeatureCodes.reportsDailyClosure,
  '/reservations': FeatureCodes.reservationsManage,
  '/customers': FeatureCodes.customersManage,
  '/tables': FeatureCodes.tablesManage,
  '/menu-qr': FeatureCodes.catalogPublicMenuQr,
  '/products': FeatureCodes.catalogProducts,
  '/tiqueteras': FeatureCodes.paymentsCheckout,
  '/product-types': FeatureCodes.catalogProductTypes,
  '/catalog-attributes': FeatureCodes.catalogProductTypes,
  '/product-models': FeatureCodes.catalogProducts,
  '/ingredient-categories': FeatureCodes.catalogIngredientCategories,
  '/ingredients': FeatureCodes.catalogIngredients,
  '/ingredient-movement-types': FeatureCodes.inventoryIngredientMovementTypes,
  '/ingredient-movements': FeatureCodes.inventoryIngredientMovements,
  '/product-productions': FeatureCodes.inventoryProductProductions,
  '/providers': FeatureCodes.procurementProviders,
  '/purchases': FeatureCodes.procurementPurchases,
  '/employees': FeatureCodes.organizationEmployees,
  '/team': FeatureCodes.organizationTeam,
  '/role-permissions': FeatureCodes.organizationRoles,
  '/settings': FeatureCodes.settingsTenant,
  '/settings/kitchen-printing': FeatureCodes.settingsTenant,
  '/settings/appearance': FeatureCodes.dashboardView,
  '/settings/dashboard': FeatureCodes.dashboardConfigure,
  '/strategic-report': FeatureCodes.reportsStrategicAi,
  '/strategic-analytics': FeatureCodes.reportsStrategicAi,
  '/reports/sales': FeatureCodes.reportsSales,
  '/reports/ingredients': FeatureCodes.reportsIngredients,
  '/reports/purchases': FeatureCodes.reportsPurchases,
  '/reports/egresos': FeatureCodes.reportsEgresos,
  '/reports/sales-by-date': FeatureCodes.reportsSalesByDate,
}

export function resolveRoutePermission(pathname: string): FeatureCode | null {
  if (pathname.startsWith('/service/tables/')) {
    return FeatureCodes.serviceSalon
  }

  if (pathname.startsWith('/strategic-analytics/')) {
    return FeatureCodes.reportsStrategicAi
  }

  if (pathname.startsWith('/products/') && pathname.endsWith('/recipe')) {
    return FeatureCodes.catalogProducts
  }

  if (pathname.startsWith('/product-models/')) {
    return FeatureCodes.catalogProducts
  }

  if (pathname === '/purchases/new' || /^\/purchases\/[^/]+$/.test(pathname)) {
    return FeatureCodes.procurementPurchases
  }

  return ROUTE_PERMISSIONS[pathname] ?? null
}
