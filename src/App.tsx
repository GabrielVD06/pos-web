import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './app/layouts/AppLayout'
import { FeatureRoute } from './components/FeatureRoute'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage } from './features/auth/pages/LoginPage'
import { RegisterPage } from './features/auth/pages/RegisterPage'
import { ProductTypesPage } from './features/catalog/pages/ProductTypesPage'
import { ProductRecipePage } from './features/catalog/pages/ProductRecipePage'
import { ProductsPage } from './features/catalog/pages/ProductsPage'
import { CatalogAttributesPage } from './features/catalog/pages/CatalogAttributesPage'
import { ProductModelsPage } from './features/catalog/pages/ProductModelsPage'
import { ProductModelDetailPage } from './features/catalog/pages/ProductModelDetailPage'
import { CustomersPage } from './features/crm/pages/CustomersPage'
import { DashboardPage } from './features/dashboard/pages/DashboardPage'
import { DashboardSettingsPage } from './features/dashboard/pages/DashboardSettingsPage'
import { EmployeesPage } from './features/organization/pages/EmployeesPage'
import { RolePermissionsPage } from './features/organization/pages/RolePermissionsPage'
import { TeamInvitePage } from './features/organization/pages/TeamInvitePage'
import { PurchaseCreatePage } from './features/procurement/pages/PurchaseCreatePage'
import { PurchaseDetailPage } from './features/procurement/pages/PurchaseDetailPage'
import { PurchasesPage } from './features/procurement/pages/PurchasesPage'
import { ProvidersPage } from './features/procurement/pages/ProvidersPage'
import { CounterSalePage } from './features/sales/pages/CounterSalePage'
import { CashierShiftPage } from './features/cashier/pages/CashierShiftPage'
import { DailyClosurePage } from './features/cashier/pages/DailyClosurePage'
import { PlanillasPage } from './features/reports/pages/PlanillasPage'
import { TenantSettingsPage } from './features/settings/pages/TenantSettingsPage'
import { AppearanceSettingsPage } from './features/settings/pages/AppearanceSettingsPage'
import { PurchasesReportPage } from './features/reports/pages/PurchasesReportPage'
import { EgresosReportPage } from './features/reports/pages/EgresosReportPage'
import { SalesByDateReportPage } from './features/reports/pages/SalesByDateReportPage'
import { SalesReportPage } from './features/reports/pages/SalesReportPage'
import { TenantInitialDataPage } from './features/platform/pages/TenantInitialDataPage'
import { UserPreferencesBootstrap } from './components/theme/UserPreferencesBootstrap'
import { useAuthStore } from './stores/authStore'

function DefaultRedirect() {
  const token = useAuthStore((s) => s.token)
  return <Navigate to={token ? '/dashboard' : '/login'} replace />
}

export default function App() {
  return (
    <>
      <UserPreferencesBootstrap />
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<FeatureRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/settings/dashboard" element={<DashboardSettingsPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/sale" element={<CounterSalePage />} />
            <Route path="/cashier-shift" element={<CashierShiftPage />} />
            <Route path="/daily-closure" element={<DailyClosurePage />} />
            <Route path="/planillas" element={<PlanillasPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:productId/recipe" element={<ProductRecipePage />} />
            <Route path="/product-types" element={<ProductTypesPage />} />
            <Route path="/catalog-attributes" element={<CatalogAttributesPage />} />
            <Route path="/product-models" element={<ProductModelsPage />} />
            <Route path="/product-models/:modelId" element={<ProductModelDetailPage />} />
            <Route path="/providers" element={<ProvidersPage />} />
            <Route path="/purchases" element={<PurchasesPage />} />
            <Route path="/purchases/new" element={<PurchaseCreatePage />} />
            <Route path="/purchases/:purchaseId" element={<PurchaseDetailPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/team" element={<TeamInvitePage />} />
            <Route path="/role-permissions" element={<RolePermissionsPage />} />
            <Route path="/platform/tenant-initial-data" element={<TenantInitialDataPage />} />
            <Route path="/settings" element={<TenantSettingsPage />} />
            <Route path="/settings/appearance" element={<AppearanceSettingsPage />} />
            <Route path="/reports/sales" element={<SalesReportPage />} />
            <Route path="/reports/sales-by-date" element={<SalesByDateReportPage />} />
            <Route path="/reports/purchases" element={<PurchasesReportPage />} />
            <Route path="/reports/egresos" element={<EgresosReportPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<DefaultRedirect />} />
    </Routes>
    </>
  )
}
