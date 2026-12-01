import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { TenantSettings } from '../api/types'

/** 0 Ingredients, 1 None, 2 ProductUnits — matches API StockControlMode. */
export type StockControlMode = 0 | 1 | 2

export const StockControlModes = {
  Ingredients: 0 as StockControlMode,
  None: 1 as StockControlMode,
  ProductUnits: 2 as StockControlMode,
}

function resolveMode(settings: TenantSettings | undefined): StockControlMode | null {
  if (settings == null) return null
  if (settings.stockControlMode === 0 || settings.stockControlMode === 1 || settings.stockControlMode === 2) {
    return settings.stockControlMode
  }
  // Legacy fallback when API only sent inventoryEnabled.
  return settings.inventoryEnabled !== false
    ? StockControlModes.Ingredients
    : StockControlModes.None
}

/**
 * Tenant stock strategy. `null` while settings are loading.
 */
export function useStockControlMode(): {
  stockControlMode: StockControlMode | null
  inventoryEnabled: boolean | null
  productUnitsEnabled: boolean | null
  isLoading: boolean
} {
  const settingsQuery = useQuery({
    queryKey: ['tenantSettings'],
    queryFn: async () => {
      const { data } = await api.get<TenantSettings>('/api/tenant/settings')
      return data
    },
    staleTime: 60_000,
  })

  if (settingsQuery.isLoading || settingsQuery.isPending) {
    return {
      stockControlMode: null,
      inventoryEnabled: null,
      productUnitsEnabled: null,
      isLoading: true,
    }
  }

  if (settingsQuery.isError || settingsQuery.data == null) {
    return {
      stockControlMode: StockControlModes.None,
      inventoryEnabled: false,
      productUnitsEnabled: false,
      isLoading: false,
    }
  }

  const mode = resolveMode(settingsQuery.data)!
  return {
    stockControlMode: mode,
    inventoryEnabled: mode === StockControlModes.Ingredients,
    productUnitsEnabled: mode === StockControlModes.ProductUnits,
    isLoading: false,
  }
}
