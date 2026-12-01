import { useStockControlMode } from './useStockControlMode'

/**
 * Tenant ingredient-inventory flag (StockControlMode.Ingredients).
 * `null` while settings are loading — callers should not assume ON or OFF.
 */
export function useInventoryEnabled(): {
  inventoryEnabled: boolean | null
  isLoading: boolean
} {
  const { inventoryEnabled, isLoading } = useStockControlMode()
  return { inventoryEnabled, isLoading }
}
