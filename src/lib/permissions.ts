/** Must match API FeatureCodes. */
export const FeatureCodes = {
  dashboardView: 'dashboard.view',
  dashboardConfigure: 'dashboard.configure',
  serviceSalon: 'service.salon',
  serviceRelocateTable: 'service.relocate_table',
  serviceCancelOrder: 'service.cancel_order',
  paymentsCheckout: 'payments.checkout',
  reservationsManage: 'reservations.manage',
  customersManage: 'customers.manage',
  tablesManage: 'tables.manage',
  catalogProducts: 'catalog.products',
  catalogProductTypes: 'catalog.product-types',
  catalogIngredientCategories: 'catalog.ingredient-categories',
  catalogIngredients: 'catalog.ingredients',
  inventoryIngredientMovementTypes: 'inventory.ingredient-movement-types',
  inventoryIngredientMovements: 'inventory.ingredient-movements',
  inventoryProductProductions: 'inventory.product-productions',
  catalogPublicMenuQr: 'catalog.public_menu_qr',
  settingsTenant: 'settings.tenant',
  procurementPurchases: 'procurement.purchases',
  procurementProviders: 'procurement.providers',
  organizationEmployees: 'organization.employees',
  organizationTeam: 'organization.team',
  organizationRoles: 'organization.roles',
  cashierShifts: 'cashier.shifts',
  reportsDailyClosure: 'reports.daily_closure',
  reportsStrategicAi: 'reports.strategic_ai',
  reportsSales: 'reports.sales',
  reportsIngredients: 'reports.ingredients',
  reportsPurchases: 'reports.purchases',
  reportsEgresos: 'reports.egresos',
  reportsSalesByDate: 'reports.sales_by_date',
} as const

export type FeatureCode = (typeof FeatureCodes)[keyof typeof FeatureCodes]

export const ROLE_LABELS: Record<string, string> = {
  Administrator: 'Administrator Gral.',
  Owner: 'Administrator Gral.',
  Manager: 'Administrator',
  Waitress: 'Vendedor',
  Staff: 'Vendedor',
  Cashier: 'Cajero',
}

export function hasPermission(permissions: string[], code: string) {
  return permissions.includes(code)
}

/** Tenant Administrator (and legacy Owner). Not Manager / Waitress / Cashier. */
export function isTenantAdministrator(roles: string[] | null | undefined): boolean {
  if (!roles?.length) return false
  return roles.some(
    (role) => role === 'Administrator' || role === 'Owner',
  )
}
