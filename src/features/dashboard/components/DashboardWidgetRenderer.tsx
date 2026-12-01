import type { DashboardPanel } from '../../../api/types'
import { CashierStatusWidget } from '../widgets/CashierStatusWidget'
import { IngredientsLowStockWidget } from '../widgets/IngredientsLowStockWidget'
import { QuickLinksWidget } from '../widgets/QuickLinksWidget'
import { SalesKpisWidget } from '../widgets/SalesKpisWidget'
import { SalesTrendWidget } from '../widgets/SalesTrendWidget'
import { SalonTablesWidget } from '../widgets/SalonTablesWidget'
import { OperationalSalesDetailWidget } from '../widgets/OperationalSalesDetailWidget'

type DashboardWidgetRendererProps = {
  panel: DashboardPanel
}

export function DashboardWidgetRenderer({ panel }: DashboardWidgetRendererProps) {
  switch (panel.widgetType) {
    case 'quick_links':
      return <QuickLinksWidget />
    case 'sales_kpis':
      return <SalesKpisWidget config={panel.config} />
    case 'sales_trend':
      return <SalesTrendWidget config={panel.config} />
    case 'ingredients_low_stock':
      return <IngredientsLowStockWidget config={panel.config} />
    case 'cashier_status':
      return <CashierStatusWidget />
    case 'salon_tables':
      return <SalonTablesWidget />
    case 'operational_sales_detail':
      return <OperationalSalesDetailWidget />
    default:
      return null
  }
}
