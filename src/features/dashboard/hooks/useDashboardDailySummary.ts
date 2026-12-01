import { useQuery } from '@tanstack/react-query'
import { api } from '../../../api/client'
import type { BusinessDayContext, DailySummaryReport } from '../../../api/types'
import { FeatureCodes } from '../../../lib/permissions'
import { formatColombiaDateInput } from '../../../lib/colombiaTime'
import { useAuthStore } from '../../../stores/authStore'
import { dateRangeForDays } from '../dashboardCatalog'

export function useDashboardDailySummary(days: number) {
  const canView = useAuthStore((s) => s.hasPermission(FeatureCodes.reportsSalesByDate))
  const canReadBusinessDay = useAuthStore(
    (s) =>
      s.hasPermission(FeatureCodes.cashierShifts) ||
      s.hasPermission(FeatureCodes.paymentsCheckout) ||
      s.hasPermission(FeatureCodes.reportsDailyClosure),
  )

  const contextQuery = useQuery({
    queryKey: ['cashierContext'],
    queryFn: async () => {
      const { data } = await api.get<BusinessDayContext>('/api/cashier-shifts/context')
      return data
    },
    enabled: canView && canReadBusinessDay,
    staleTime: 0,
  })

  const endDate = contextQuery.data?.businessDate ?? formatColombiaDateInput()
  const range = dateRangeForDays(days, endDate)
  const contextReady = !canReadBusinessDay || contextQuery.isFetched || contextQuery.isError

  const reportQuery = useQuery({
    queryKey: ['dashboard', 'daily-summary', range.start, range.end],
    queryFn: async () => {
      const { data } = await api.get<DailySummaryReport>('/api/reports/sales-by-date', {
        params: { startDate: range.start, endDate: range.end },
      })
      return data
    },
    enabled: canView && contextReady,
    staleTime: 0,
  })

  return { canView, range, reportQuery }
}
