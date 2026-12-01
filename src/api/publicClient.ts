import axios from 'axios'
import { getApiBaseUrl } from '../lib/apiBaseUrl'

const baseURL = getApiBaseUrl()

/** Axios client for public endpoints — no auth headers. */
export const publicApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

export function resolveApiAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  const base = baseURL.replace(/\/$/, '')
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}
