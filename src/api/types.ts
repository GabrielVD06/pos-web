export type AuthResponse = {
  accessToken: string
  userId: string
  tenantId: string
  tenantSlug: string
  email: string
  roles: string[]
  permissions: string[]
  isPlatformAdmin?: boolean
  brandTheme: BrandThemeId
  colorScheme: ColorSchemePreference
}

export type TenantInitialDataError = {
  sheet: string
  row?: number | null
  field?: string | null
  message: string
}

export type TenantInitialDataImportResult = {
  tenantId: string
  slug: string
  name: string
  usersCreated: string[]
  counts: {
    productTypes: number
    products: number
    ingredientCategories: number
    ingredients: number
    recipes: number
    diningTables: number
  }
}

export type LoginTenantOption = {
  slug: string
  name: string
}

export type MultipleTenantsLoginError = {
  code: 'multiple_tenants'
  message: string
  tenants: LoginTenantOption[]
}

export type UserPreferences = {
  brandTheme: BrandThemeId
  colorScheme: ColorSchemePreference
}

export type BrandThemeId = 'warm' | 'refined' | 'operations'
export type ColorSchemePreference = 'light' | 'dark' | 'auto'

export type PermissionFeature = {
  id: string
  code: string
  name: string
  module: string
  sortOrder: number
}

export type PermissionRole = {
  id: string
  name: string
  featureCodes: string[]
}

export type RolePermissionMatrix = {
  features: PermissionFeature[]
  roles: PermissionRole[]
}

export type ProductListItem = {
  id: string
  compositionType: number
  name: string
  description: string | null
  /** Optional sticker / EAN code for scan entry. */
  barcode?: string | null
  sku?: string | null
  brand?: string | null
  unitOfMeasure?: string
  size?: string | null
  color?: string | null
  minStockQuantity?: number
  taxPercent?: number
  imagePath: string | null
  imageUrl: string | null
  unitPrice: number
  costPrice: number
  productTypeId: string
  productTypeName: string
  isActive: boolean
  lunchTicketPackSize?: number | null
  isLunchTicketRedeemable?: boolean
  /** Finished-goods units when tenant uses ProductUnits stock mode. */
  stockQuantity?: number
  /** Set when the product is a variant of a model (e.g. Azul / M). */
  productModelId?: string | null
  variantLabel?: string | null
  usesModelPrice?: boolean
}

export type CatalogAttributeValue = {
  id: string
  value: string
  colorHex: string | null
  sortOrder: number
  isActive: boolean
}

export type CatalogAttribute = {
  id: string
  name: string
  sortOrder: number
  isActive: boolean
  values: CatalogAttributeValue[]
  productTypeNames: string[]
}

export type ProductTypeAttribute = {
  catalogAttributeId: string
  name: string
  isVariant: boolean
  sortOrder: number
  values: CatalogAttributeValue[]
}

export type ProductModelListItem = {
  id: string
  name: string
  brand: string | null
  productTypeId: string
  productTypeName: string
  basePrice: number
  taxPercent: number
  isActive: boolean
  variantCount: number
  outOfStockCount: number
  withoutBarcodeCount: number
  totalStock: number
}

export type ProductVariant = {
  productId: string
  name: string
  variantLabel: string | null
  barcode: string | null
  sku: string | null
  usesModelPrice: boolean
  unitPrice: number
  stockQuantity: number
  minStockQuantity: number
  isActive: boolean
  /** Variant attribute id → value id. */
  valueIds: Record<string, string>
}

export type ProductModelDetail = {
  id: string
  name: string
  description: string | null
  brand: string | null
  unitOfMeasure: string
  productTypeId: string
  productTypeName: string
  basePrice: number
  taxPercent: number
  isActive: boolean
  variantAttributes: ProductTypeAttribute[]
  variants: ProductVariant[]
}

export type GenerateVariantsResult = {
  created: number
  skipped: number
  model: ProductModelDetail
}

export type ProductSpecification = {
  catalogAttributeId: string
  name: string
  value: string | null
  suggestions: string[]
}

export type ProductSpecifications = {
  productId: string
  productModelId: string | null
  productModelName: string | null
  variantLabel: string | null
  specifications: ProductSpecification[]
}

export type ProductMenu = {
  products: ProductListItem[]
}

export type ProductFavoriteList = {
  productIds: string[]
  maxCount: number
}

export type ProductType = {
  id: string
  name: string
  description: string | null
  isActive: boolean
}

export type IngredientCategory = {
  id: string
  name: string
  description: string | null
  isActive: boolean
}

export type IngredientMovementLine = {
  id: string
  ingredientId: string
  ingredientName: string
  quantity: number
  stockQuantitySnapshot: number | null
  unitCostSnapshot: number | null
}

export type IngredientMovementDocumentListItem = {
  id: string
  documentNumber: string
  ingredientMovementTypeId: string
  movementTypeName: string
  isInput: boolean
  lineCount: number
  notes: string | null
  createdByUserId: string
  createdByUserEmail: string
  occurredAtUtc: string
}

export type IngredientMovementDocument = IngredientMovementDocumentListItem & {
  lines: IngredientMovementLine[]
}

export type ProductProductionLine = {
  id: string
  productId: string
  productName: string
  quantity: number
  stockQuantitySnapshot: number
}

export type ProductProductionDocumentListItem = {
  id: string
  documentNumber: string
  lineCount: number
  notes: string | null
  createdByUserId: string
  createdByUserEmail: string
  occurredAtUtc: string
}

export type ProductProductionDocument = ProductProductionDocumentListItem & {
  lines: ProductProductionLine[]
}

export type IngredientMovementType = {
  id: string
  name: string
  description: string | null
  isInput: boolean
  isActive: boolean
}

export type Ingredient = {
  id: string
  ingredientCategoryId: string
  ingredientCategoryName: string
  name: string
  unit: number
  unitCost: number | null
  stockQuantity: number | null
  reorderLevel: number | null
  isActive: boolean
}

export type ProductRecipeLine = {
  id: string
  ingredientId: string
  ingredientName: string
  ingredientCategoryId: string
  ingredientCategoryName: string
  unit: number
  unitCost: number | null
  quantity: number
  lineCost: number
}

export type ProductRecipe = {
  productId: string
  compositionType: number
  productName: string
  unitPrice: number
  costPrice: number
  lines: ProductRecipeLine[]
}

export type SetProductRecipeLine = {
  ingredientId: string
  quantity: number
}

export type ProductBundleLine = {
  id: string
  componentProductId: string
  componentProductName: string
  componentCompositionType: number
  componentUnitPrice: number
  componentCostPrice: number
  quantity: number
  lineCost: number
  sortOrder: number
}

export type ProductBundle = {
  productId: string
  compositionType: number
  productName: string
  unitPrice: number
  costPrice: number
  lines: ProductBundleLine[]
}

export type SetProductBundleLine = {
  componentProductId: string
  quantity: number
  sortOrder?: number
}

export type Provider = {
  id: string
  name: string
  contactName: string | null
  address: string | null
  taxId: string | null
  email: string | null
  phone: string | null
  notes: string | null
  isActive: boolean
}

export type PurchaseListItem = {
  id: string
  providerId: string
  providerName: string
  billNumber: string
  purchasedAtUtc: string
  paymentDateUtc: string
  subtotal: number
  taxAmount: number
  total: number
  lineCount: number
}

export type PurchaseLine = {
  id: string
  ingredientId?: string | null
  ingredientName: string
  ingredientUnit: number
  productId?: string | null
  productName?: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
}

export type Purchase = {
  id: string
  providerId: string
  providerName: string
  billNumber: string
  purchasedAtUtc: string
  paymentDateUtc: string
  subtotal: number
  taxAmount: number
  total: number
  notes: string | null
  lines: PurchaseLine[]
}

export type Employee = {
  id: string
  tenantUserId: string | null
  fullName: string
  jobTitle: string | null
  hiredOn: string | null
  isActive: boolean
}

export type DiningTable = {
  id: string
  code: string
  capacity: number
  zone: string | null
  layoutX: number | null
  layoutY: number | null
  status: number
  isActive: boolean
}

export type Customer = {
  id: string
  name: string
  email: string | null
  phone: string | null
  taxId: string | null
  address: string | null
  birthMonth: number | null
  birthDay: number | null
  isActive: boolean
}

export type Reservation = {
  id: string
  customerId: string | null
  contactName: string
  contactEmail: string | null
  contactPhone: string | null
  partySize: number
  startAtUtc: string
  endAtUtc: string
  status: number
  notes: string | null
  diningTableIds: string[]
}

export type InvitedTenantUser = {
  userId: string
  tenantUserId: string
  email: string
  roles: string[]
}

export type TenantUserMember = {
  userId: string
  tenantUserId: string
  email: string
  displayName: string | null
  role: string
  isActive: boolean
}

export type TableServiceSummary = {
  tableId: string
  code: string
  zone: string | null
  status: number
  capacity: number
  layoutX: number | null
  layoutY: number | null
  openOrderId: string | null
  openOrderNumber: string | null
  openOrderTotal: number | null
  openOrderPendingKitchenLineCount: number
  isDeliverySlot?: boolean
  isDeliveryOrder?: boolean
  deliveryCustomerName?: string | null
  deliveryAddress?: string | null
}

export type SalesOrderLineExcluded = {
  ingredientId: string
  ingredientName: string
}

export type SalesOrderLine = {
  id: string
  productId: string
  productName: string
  compositionType: number
  quantity: number
  unitPrice: number
  lineTotal: number
  notes: string | null
  sentToKitchenAtUtc: string | null
  cancelledQuantity: number
  cancelledAtUtc: string | null
  cancelReason: string | null
  excludedIngredients: SalesOrderLineExcluded[]
}

export type SalesOrder = {
  id: string
  diningTableId: string | null
  diningTableCode: string | null
  customerId?: string | null
  isDelivery?: boolean
  deliveryCustomerName?: string | null
  deliveryPhone?: string | null
  deliveryAddress?: string | null
  number: string
  status: number
  openedAtUtc: string
  subtotal: number
  taxAmount: number
  total: number
  lines: SalesOrderLine[]
}

export type AddSalesOrderLinePayload = {
  productId: string
  quantity: number
  notes?: string | null
  excludedIngredientIds: string[]
}

export type ConfirmSalesOrderPayload = {
  lines: AddSalesOrderLinePayload[]
  printKitchen?: boolean | null
}

export type ConfirmSalesOrderResult = {
  order: SalesOrder
  kitchenTickets: KitchenTicketFile[]
}

export type CancelSalesOrderLineItem = {
  lineId: string
  quantity: number
}

export type CancelSalesOrderLinesPayload = {
  lines: CancelSalesOrderLineItem[]
  reason: string
  reasonDetail?: string | null
  voidOrderIfEmpty: boolean
  printKitchen?: boolean | null
}

export type VoidSalesOrderPayload = {
  reason: string
  reasonDetail?: string | null
  printKitchen?: boolean | null
}

export type CancelSalesOrderResult = {
  order: SalesOrder
  kitchenTickets: KitchenTicketFile[]
  orderVoided: boolean
  message: string | null
}

export type RelocateOrderPayload = {
  targetTableId: string
  mergeIfTargetBusy?: boolean | null
}

export type RelocateOrderResult = {
  action: 'transferred' | 'merged' | 'cancelled' | 'merge_required'
  order?: SalesOrder | null
  sourceTableId?: string | null
  targetTableId?: string | null
  targetTableCode?: string | null
  targetOrderId?: string | null
  message?: string | null
}

export type KitchenTicketFile = {
  printerStationCode: string
  printerStationName: string
  relativePath: string
}

export type PrinterStation = {
  id: string
  name: string
  code: string
  isActive: boolean
  sortOrder: number
  isSystemDefault: boolean
}

export type ProductTypePrinterRoutingItem = {
  productTypeId: string
  productTypeName: string
  productTypeIsActive: boolean
  printerStationId: string | null
  printerStationName: string | null
  printerStationCode: string | null
}

export type ProductTypePrinterRouting = {
  stations: PrinterStation[]
  items: ProductTypePrinterRoutingItem[]
}

export type TenantSettings = {
  tenantId: string
  maxDiscountPercent: number
  operationalDayCutoffHour: number
  tradeName: string
  legalName: string
  /** Public URL of the tenant logo when uploaded. */
  logoUrl?: string | null
  taxRegime: string
  taxId: string
  legalRepresentative: string | null
  addressLine: string
  city: string
  country: string
  postalCode: string | null
  phone: string | null
  dianResolutionNumber: string | null
  dianResolutionFrom: number
  dianResolutionTo: number
  dianNextConsecutive: number
  invoiceNumberPrefix: string | null
  impoconsumoPercent: number
  /** When true, dashboard shows the operational sales detail panel. Default true. */
  showOperationalSalesPanel: boolean
  /** When true, products use ingredients for inventory/cost. Synced from stockControlMode. */
  inventoryEnabled: boolean
  /** 0 Ingredients, 1 None, 2 ProductUnits. */
  stockControlMode: number
  /** When true, blank purchase bill numbers are assigned COMPRA-yyyyMMdd-0001. Default false. */
  autoGeneratePurchaseBillNumbers: boolean
  /** 0 Always (default), 1 Never, 2 Ask before printing the kitchen ticket. */
  kitchenTicketPrintMode: number
  /** Thermal paper width in mm: 58 (narrow) or 80. */
  thermalPaperWidthMm?: number
  /** When true, cierre lists Vitrina Café apart from general ventas. */
  separateVitrinaCafeSales: boolean
  /** When true, a new-day cashier shift cannot open until prior days with activity are closed. */
  requirePriorDayCloseBeforeNewShift: boolean
  /** When true, tenant can sell/redeem lunch ticket packs (tiqueteras). */
  tiqueterasEnabled: boolean
  /** When true, barcode/QR capture and product labels are available. Default true. */
  barcodesEnabled?: boolean
  /** 0 Barcode (1D rectangle), 1 QR (square). Default 0. */
  productCodeFormat?: number
  /** Set after saving settings when missing product barcodes were auto-assigned. */
  productBarcodesAssigned?: number
  breBKey: string | null
  breBKeyType: number | null
}

export type PayableOrderLine = {
  lineId: string
  orderId: string
  orderNumber: string
  tableCode: string | null
  productId: string
  productName: string
  quantity: number
  unitPrice: number
  lineTotal: number
  notes: string | null
  /** Used for display grouping (same product + notes + exclusions). */
  excludedIngredientIds?: string[]
  isLunchTicketRedeemable?: boolean
  lunchTicketPackSize?: number | null
}

export type LunchTicketBookletSummary = {
  id: string
  packProductName: string
  totalTickets: number
  remainingTickets: number
  usedTickets: number
  purchasedAtUtc: string
}

export type LunchTicketBalance = {
  customerId: string
  customerName: string
  remainingTickets: number
  totalTicketsPurchased: number
  usedTickets: number
  booklets: LunchTicketBookletSummary[]
}

export type TiqueteraPack = {
  productId: string
  name: string
  productTypeId: string
  productTypeName: string
  unitPrice: number
  lunchTicketPackSize: number
  isActive: boolean
}

export type TiqueteraRedeemableProduct = {
  productId: string
  name: string
  unitPrice: number
}

export type TiqueteraConfig = {
  tiqueterasEnabled: boolean
  packs: TiqueteraPack[]
  redeemableProducts: TiqueteraRedeemableProduct[]
}

export type SellTiqueteraPackResult = {
  billId: string
  billNumber: string
  customerId: string
  customerName: string
  packProductName: string
  ticketsGranted: number
  remainingTickets: number
  totalPaid: number
  paymentMethod: number
}

export type PayableOrder = {
  orderId: string
  orderNumber: string
  total: number
  lines: PayableOrderLine[]
}

export type PayableTableGroup = {
  tableId: string
  tableCode: string
  zone: string | null
  isDelivery?: boolean
  customerId?: string | null
  customerName?: string | null
  deliveryAddress?: string | null
  orders: PayableOrder[]
}

export type CheckoutPreview = {
  salesOrderIds: string[]
  discountPercent?: number | null
  discountAmount?: number | null
  tipAmount: number
}

export type CheckoutCategoryTotal = {
  categoryName: string
  total: number
}

export type CheckoutTotals = {
  subtotal: number
  discountAmount: number
  discountPercent: number | null
  maxDiscountPercent: number
  tipAmount: number
  impoconsumoPercent: number
  impoconsumoBase: number
  impoconsumoAmount: number
  taxAmount: number
  totalDue: number
  lines: PayableOrderLine[]
  categoryTotals: CheckoutCategoryTotal[]
}

export type CheckoutPaymentLine = {
  amount: number
  method: number
  externalReference?: string | null
}

export type FinalizeCheckout = CheckoutPreview & {
  customerId?: string | null
  payments: CheckoutPaymentLine[]
}

export type IngredientShortage = {
  ingredientId: string
  ingredientName: string
  required: number
  available: number
  missing: number
}

export type StockAvailabilityResult = {
  isAvailable: boolean
  shortages: IngredientShortage[]
}

export type StockCheckLine = {
  productId: string
  quantity: number
  excludedIngredientIds: string[]
}

export type Bill = {
  id: string
  number: string
  status: number
  customerId: string
  customerName: string
  subtotal: number
  discountAmount: number
  discountPercent: number | null
  tipAmount: number
  impoconsumoPercent: number
  impoconsumoAmount: number
  taxAmount: number
  total: number
  paidAtUtc: string
  invoiceId: string
  invoiceNumber: string
  dianConsecutiveNumber: number
  receiptPdfRelativePath: string | null
  receiptXmlRelativePath: string | null
  salesOrderIds: string[]
}

export type CashierShiftSummary = {
  id: string
  cashierUserId: string
  cashierEmail: string
  status: number
  businessDate: string
  openedAtUtc: string
  closedAtUtc: string | null
  openingFloat: number
  expectedCash: number | null
  countedCash: number | null
  cashOverShort: number | null
  hasClosurePdf: boolean
}

export type ShiftPaymentLine = {
  paymentId: string
  billId: string
  billNumber: string
  tableCodes: string | null
  amount: number
  method: number
  externalReference: string | null
  paidAtUtc: string
}

export type ShiftTotalsByMethod = {
  method: number
  total: number
  count: number
}

export type CashMovement = {
  id: string
  movementType: number
  amount: number
  method: number | null
  description: string
  purchaseId: string | null
  providerId: string | null
  providerName: string | null
  /** False = listed on reports only; true (default) counts toward cash totals. */
  isCashDrawerPayment: boolean
  occurredAtUtc: string
  isVoided?: boolean
  voidedAtUtc?: string | null
  voidReason?: string | null
}

export type CashierProviderOption = {
  id: string
  name: string
}

export type CashierShiftReport = {
  shift: CashierShiftSummary
  totalSales: number
  vitrinaCafeSales: number
  separateVitrinaCafeSales: boolean
  billCount: number
  totalsByMethod: ShiftTotalsByMethod[]
  payments: ShiftPaymentLine[]
  cashOutflows: CashMovement[]
  cashOutflowTotal: number
  cashInflows?: CashMovement[]
  cashInflowTotal?: number
}

export type PendingPriorOpenShift = {
  id: string
  cashierUserId: string
  cashierEmail: string
  openedAtUtc: string
  openingFloat: number
}

export type BusinessDayContext = {
  businessDate: string
  clockBusinessDate: string
  isAdvancedBeyondClock: boolean
  operationalDayCutoffHour: number
  dailyClosureStatus: number
  openShiftsCount: number
  myOpenShift: CashierShiftSummary | null
  requirePriorDayCloseBeforeNewShift?: boolean
  pendingPriorBusinessDate?: string | null
  pendingPriorOpenShifts?: PendingPriorOpenShift[]
}

export type PlanillaListItem = {
  businessDate: string
  totalSales: number
  totalEgresos: number
  overShort: number | null
  hasPdf: boolean
}

export type DailyClosureSummary = {
  businessDate: string
  status: number
  closedAtUtc: string | null
  closedByEmail: string | null
}

export type DailyShiftRollup = {
  shiftId: string
  cashierEmail: string
  openedAtUtc: string
  closedAtUtc: string | null
  status: number
  totalSales: number
  vitrinaCafeSales: number
  cashSales: number
  cardSales: number
  transferSales: number
  countedCash: number | null
  cashOverShort: number | null
}

export type DailyClosureReport = {
  nextOperationalBusinessDate?: string | null
  closure: DailyClosureSummary
  totalSales: number
  vitrinaCafeSales: number
  separateVitrinaCafeSales: boolean
  billCount: number
  totalCashIn: number
  totalCard: number
  totalTransfer: number
  totalOther: number
  totalCashOutflows: number
  totalCashInflows?: number
  netCash: number
  shifts: DailyShiftRollup[]
  cashOutflows: CashMovement[]
  cashInflows?: CashMovement[]
  payments: ShiftPaymentLine[]
}

export type SalesReportRow = {
  productName: string
  unitPrice: number
  quantity: number
  soldAtUtc: string
  operationalDate: string
}

export type SalesReport = {
  tenantName: string
  startDate: string
  endDate: string
  productName: string | null
  totalCount: number
  isTruncated: boolean
  rows: SalesReportRow[]
}

export type IngredientsReportRow = {
  ingredientName: string
  unitCost: number | null
  unit: string
  stockQuantity: number | null
  reorderLevel: number | null
}

export type IngredientsReport = {
  tenantName: string
  nameFilter: string | null
  totalCount: number
  isTruncated: boolean
  rows: IngredientsReportRow[]
}

export type PurchasesReportRow = {
  purchasedAtUtc: string
  billNumber: string
  providerName: string
  ingredientName: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export type PurchasesReport = {
  tenantName: string
  startDate: string
  endDate: string
  ingredientName: string | null
  providerName: string | null
  totalCount: number
  isTruncated: boolean
  rows: PurchasesReportRow[]
}

export type CashOutflowsReportRow = {
  id: string
  businessDate: string
  occurredAtUtc: string
  movementType: number
  amount: number
  description: string
  providerName: string | null
  isCashDrawerPayment: boolean
  isVoided?: boolean
  cashierEmail: string
}

export type CashOutflowsReport = {
  tenantName: string
  startDate: string
  endDate: string
  movementTypeName: string | null
  providerName: string | null
  isCashDrawerPayment: boolean | null
  totalCount: number
  isTruncated: boolean
  totalAmount: number
  totalCashDrawerAmount: number
  rows: CashOutflowsReportRow[]
}

export type DailySummaryReportRow = {
  date: string
  totalSales: number
  totalPurchases: number
  totalCashOutflows: number
  totalCashInflows?: number
  netResult: number
  salesOrderCount: number
  purchaseCount: number
  cashOutflowCount: number
  cashInflowCount?: number
  itemsSold: number
}

export type DailySummaryReport = {
  tenantName: string
  startDate: string
  endDate: string
  grandTotalSales: number
  grandTotalPurchases: number
  grandTotalCashOutflows: number
  grandTotalCashInflows?: number
  grandNetResult: number
  rows: DailySummaryReportRow[]
}

export type DashboardPanel = {
  id: string
  widgetType: string
  x: number
  y: number
  w: number
  h: number
  config?: Record<string, unknown>
}

export type DashboardLayout = {
  version: number
  panels: DashboardPanel[]
}

export type DashboardWidgetDefinition = {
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

export type StrategicJsonKpi = {
  id: string
  label: string
  value: string
  hint?: string | null
  tone: string
}

export type StrategicJsonTableColumn = {
  key: string
  label: string
  align?: string | null
  format?: string | null
}

export type StrategicJsonChartPoint = {
  category: string
  value: number
  detail?: string | null
  seriesKey?: string | null
}

export type StrategicJsonChartSeries = {
  key: string
  label: string
  color: string
}

export type StrategicJsonMatrixItem = {
  label: string
  quadrant: string
  x: number
  y: number
  detail?: string | null
}

export type StrategicJsonReportSection = {
  type: string
  title: string
  content?: string | null
  columns?: StrategicJsonTableColumn[] | null
  rows?: Record<string, unknown>[] | null
  chartType?: string | null
  valueLabel?: string | null
  categoryLabel?: string | null
  points?: StrategicJsonChartPoint[] | null
  series?: StrategicJsonChartSeries[] | null
  xAxisLabel?: string | null
  yAxisLabel?: string | null
  xThreshold?: number | null
  yThreshold?: number | null
  items?: StrategicJsonMatrixItem[] | null
  alertTone?: string | null
}

export type StrategicJsonReportMeta = {
  reportType: string
  title: string
  description?: string | null
  startDate: string
  endDate: string
  generatedAtUtc: string
  fromCache: boolean
  forecastDays?: number | null
}

export type StrategicJsonReportDocument = {
  meta: StrategicJsonReportMeta
  summary: {
    kpis: StrategicJsonKpi[]
    insights: string[]
    recommendations: string[]
  }
  sections: StrategicJsonReportSection[]
}

export type StrategicReportTypeInfo = {
  id: string
  title: string
  description: string
  supportsForecastDays: boolean
}
