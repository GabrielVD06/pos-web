import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { TenantSettings } from '../api/types'

/**
 * Tenant tiqueteras module flag.
 * `null` while settings are loading — callers should not assume ON or OFF.
 */
export function useTiqueterasEnabled(): {
  tiqueterasEnabled: boolean | null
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
    return { tiqueterasEnabled: null, isLoading: true }
  }

  if (settingsQuery.isError || settingsQuery.data == null) {
    return { tiqueterasEnabled: false, isLoading: false }
  }

  return {
    tiqueterasEnabled: settingsQuery.data.tiqueterasEnabled === true,
    isLoading: false,
  }
}
