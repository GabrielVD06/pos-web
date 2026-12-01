import { FeatureCodes } from '../../lib/permissions'
import { formatColombiaDateInput } from '../../lib/colombiaTime'
import { formatDateInput, parseReportDate } from '../../lib/reportDates'

export type DashboardWidgetMeta = {
  widgetType: string
  name: string
  description: string
  category: string
  requiredPermission: string
  defaultWidth: number
  defaultHeight: number
  minWidth: number
  minHeight: number
}

/** Client-side catalog mirror; server validates on save. */
export const DASHBOARD_WIDGET_CATALOG: DashboardWidgetMeta[] = [
  {
    widgetType: 'quick_links',
    name: 'Accesos rápidos',
    description: 'Enlaces a las áreas más usadas del sistema.',
    category: 'General',
    requiredPermission: FeatureCodes.dashboardView,
    defaultWidth: 12,
    defaultHeight: 3,
    minWidth: 4,
    minHeight: 2,
  },
  {
    widgetType: 'sales_kpis',
    name: 'Ventas del período',
    description: 'Totales de ventas (cobros de caja), compras, egresos y resultado neto por día operativo.',
    category: 'Reportes',
    requiredPermission: FeatureCodes.reportsSalesByDate,
    defaultWidth: 4,
    defaultHeight: 3,
    minWidth: 3,
    minHeight: 2,
  },
  {
    widgetType: 'sales_trend',
    name: 'Tendencia de ventas',
    description: 'Gráfico de ventas, compras y egresos por día operativo.',
    category: 'Reportes',
    requiredPermission: FeatureCodes.reportsSalesByDate,
    defaultWidth: 8,
    defaultHeight: 4,
    minWidth: 4,
    minHeight: 3,
  },
  {
    widgetType: 'ingredients_low_stock',
    name: 'Stock bajo',
    description: 'Ingredientes por debajo del nivel de reorden.',
    category: 'Inventario',
    requiredPermission: FeatureCodes.reportsIngredients,
    defaultWidth: 4,
    defaultHeight: 4,
    minWidth: 3,
    minHeight: 3,
  },
  {
    widgetType: 'cashier_status',
    name: 'Día operativo y caja',
    description: 'Fecha operativa, cierre diario y turnos abiertos.',
    category: 'Servicio',
    requiredPermission: FeatureCodes.cashierShifts,
    defaultWidth: 4,
    defaultHeight: 2,
    minWidth: 3,
    minHeight: 2,
  },
  {
    widgetType: 'salon_tables',
    name: 'Estado de pedidos',
    description: 'Mesas ocupadas y pedidos activos.',
    category: 'Servicio',
    requiredPermission: FeatureCodes.serviceSalon,
    defaultWidth: 4,
    defaultHeight: 2,
    minWidth: 3,
    minHeight: 2,
  },
  {
    widgetType: 'operational_sales_detail',
    name: 'Ventas del día / turno',
    description: 'Detalle de facturas del día operativo o del turno actual.',
    category: 'Servicio',
    requiredPermission: FeatureCodes.cashierShifts,
    defaultWidth: 6,
    defaultHeight: 4,
    minWidth: 4,
    minHeight: 3,
  },
]

export const OPERATIONAL_SALES_DETAIL_WIDGET = 'operational_sales_detail'

export const DASHBOARD_WIDGET_BY_TYPE = Object.fromEntries(
  DASHBOARD_WIDGET_CATALOG.map((w) => [w.widgetType, w]),
) as Record<string, DashboardWidgetMeta>

export const DASHBOARD_GRID_COLS = 12
export const DASHBOARD_ROW_HEIGHT = 72

export function getWidgetMeta(widgetType: string): DashboardWidgetMeta | undefined {
  return DASHBOARD_WIDGET_BY_TYPE[widgetType]
}

export function getPanelIntConfig(
  config: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
): number {
  const value = config?.[key]
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

export function dateRangeForDays(
  days: number,
  endDate = formatColombiaDateInput(),
): { start: string; end: string } {
  const end = parseReportDate(endDate)
  const start = parseReportDate(endDate)
  start.setDate(start.getDate() - Math.max(1, days) + 1)
  return { start: formatDateInput(start), end: formatDateInput(end) }
}

export function createPanelId(): string {
  return `panel-${crypto.randomUUID().slice(0, 8)}`
}

export function sortPanels<T extends { y: number; x: number }>(panels: T[]): T[] {
  return [...panels].sort((a, b) => a.y - b.y || a.x - b.x)
}
