import { api } from './client'
import type { TenantInitialDataError, TenantInitialDataImportResult } from './types'

export async function downloadTenantInitialDataTemplate(): Promise<void> {
  const { data } = await api.get<Blob>('/api/platform/tenants/initial-data-template', {
    responseType: 'blob',
  })
  const url = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'tenant-initial-data-template.xlsx'
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function uploadTenantInitialData(file: File): Promise<TenantInitialDataImportResult> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<TenantInitialDataImportResult>(
    '/api/platform/tenants/load-initial-data',
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return data
}

export function getTenantInitialDataErrors(err: unknown): TenantInitialDataError[] {
  if (typeof err !== 'object' || err === null || !('response' in err)) return []
  const data = (err as { response?: { data?: { errors?: TenantInitialDataError[] } } }).response?.data
  return Array.isArray(data?.errors) ? data.errors : []
}
