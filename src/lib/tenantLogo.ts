import { api } from '../api/client'
import type { TenantSettings } from '../api/types'
import { getApiBaseUrl } from './apiBaseUrl'

const API_BASE = getApiBaseUrl()

/** Resolve a tenant logo URL from the API (relative /media path or absolute). */
export function resolveTenantLogoUrl(logoUrl: string | null | undefined): string | null {
  if (!logoUrl?.trim()) return null
  if (logoUrl.startsWith('http://') || logoUrl.startsWith('https://')) return logoUrl
  const path = logoUrl.startsWith('/') ? logoUrl : `/${logoUrl}`
  return `${API_BASE}${path}`
}

export async function uploadTenantLogo(file: File): Promise<TenantSettings> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.put<TenantSettings>('/api/tenant/settings/logo', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function removeTenantLogo(): Promise<TenantSettings> {
  const { data } = await api.delete<TenantSettings>('/api/tenant/settings/logo')
  return data
}
