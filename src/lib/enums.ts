export const KitchenTicketPrintMode = {
  Always: 0,
  Never: 1,
  Ask: 2,
} as const

/** Thermal roll width for comandas and receipts. */
export const ThermalPaperWidthMm = {
  Mm58: 58,
  Mm80: 80,
} as const

export function normalizeThermalPaperWidthMm(raw: number | null | undefined): 58 | 80 {
  return raw === ThermalPaperWidthMm.Mm80 ? 80 : 58
}

export const EProductType = {
  Prepared: 0,
  Resale: 1,
  Bundle: 2,
} as const

export const E_PRODUCT_TYPES = [
  { value: '0', label: 'Preparado' },
  { value: '1', label: 'Reventa' },
  { value: '2', label: 'Combo / Promoción' },
] as const

export const E_PRODUCT_TYPE_LABEL: Record<number, string> = {
  0: 'Preparado',
  1: 'Reventa',
  2: 'Combo / Promoción',
}

/** Unidades permitidas al crear ingredientes (gramos, mililitros o unidad). */
export const INGREDIENT_UNITS = [
  { value: '0', label: 'Unidad' },
  { value: '2', label: 'Gramo' },
  { value: '4', label: 'Mililitro' },
] as const

export const INGREDIENT_UNIT_LABEL: Record<number, string> = {
  0: 'und',
  1: 'kg',
  2: 'g',
  3: 'L',
  4: 'ml',
}

export const RESERVATION_STATUSES = [
  { value: '0', label: 'Pendiente' },
  { value: '1', label: 'Confirmada' },
  { value: '2', label: 'En mesa' },
  { value: '3', label: 'Completada' },
  { value: '4', label: 'Cancelada' },
  { value: '5', label: 'No asistió' },
] as const

export const ESalesOrderStatus = {
  Draft: 0,
  Open: 1,
  Paid: 2,
  Voided: 3,
} as const

export const ETableStatus = {
  Available: 0,
  Busy: 1,
  Reserved: 2,
} as const

export const E_TABLE_STATUSES = [
  { value: '0', label: 'Disponible' },
  { value: '1', label: 'Ocupada' },
  { value: '2', label: 'Reservada' },
] as const

export const E_TABLE_STATUS_LABEL: Record<number, string> = {
  0: 'Disponible',
  1: 'Ocupada',
  2: 'Reservada',
}

export const RESERVATION_STATUS_LABEL: Record<number, string> = {
  0: 'Pendiente',
  1: 'Confirmada',
  2: 'En mesa',
  3: 'Completada',
  4: 'Cancelada',
  5: 'No asistió',
}

export const EPaymentMethod = {
  Cash: 0,
  Card: 1,
  Transfer: 2,
  Other: 3,
  Tiquetera: 4,
} as const

export const PAYMENT_METHODS = [
  { value: '0', label: 'Efectivo' },
  { value: '1', label: 'Tarjeta' },
  { value: '2', label: 'Transferencia' },
  { value: '3', label: 'Otro' },
  { value: '4', label: 'Tiquetera' },
] as const

export const TEAM_ROLES = [
  { value: 'Manager', label: 'Administrator' },
  { value: 'Waitress', label: 'Vendedor' },
  { value: 'Cashier', label: 'Cajero' },
] as const

export const ECashierShiftStatus = { Open: 0, Closed: 1 } as const
export const EDailyClosureStatus = { Open: 0, Closed: 1 } as const

export const CASHIER_SHIFT_STATUS_LABEL: Record<number, string> = {
  0: 'Abierto',
  1: 'Cerrado',
}

export const DAILY_CLOSURE_STATUS_LABEL: Record<number, string> = {
  0: 'Abierto',
  1: 'Cerrado',
}

export const ECashMovementType = {
  ProviderPayment: 0,
  PettyCash: 1,
  Refund: 2,
  OtherOutflow: 3,
  AdjustmentIn: 4,
  AdjustmentOut: 5,
} as const

export const CASH_MOVEMENT_TYPES = [
  { value: '0', label: 'Pago a proveedor' },
  { value: '1', label: 'Caja menor' },
  { value: '2', label: 'Devolución' },
  { value: '3', label: 'Otro egreso' },
] as const

export const EGRESO_REPORT_TYPES = [
  ...CASH_MOVEMENT_TYPES,
  { value: '5', label: 'Ajuste salida' },
] as const

export const CASH_MOVEMENT_TYPE_LABEL: Record<number, string> = {
  0: 'Pago a proveedor',
  1: 'Caja menor',
  2: 'Devolución',
  3: 'Otro egreso',
  4: 'Ajuste entrada',
  5: 'Ajuste salida',
}
