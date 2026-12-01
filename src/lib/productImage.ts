import type { SyntheticEvent } from 'react'
import { api } from '../api/client'
import { getApiBaseUrl } from './apiBaseUrl'

const API_BASE = getApiBaseUrl()

/** Served from apps/pos-web/public */
export const PRODUCT_PLACEHOLDER_URL = '/imageNotFound.jpeg'

export function resolveProductImageUrl(imageUrl: string | null | undefined): string {
  if (!imageUrl?.trim()) return PRODUCT_PLACEHOLDER_URL
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl
  const path = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`
  return `${API_BASE}${path}`
}

/** Swap broken/missing network images to the local not-found asset. */
export function onProductImageError(event: SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget
  try {
    const current = new URL(img.currentSrc || img.src, window.location.origin)
    if (current.pathname === PRODUCT_PLACEHOLDER_URL) return
  } catch {
    if (img.src.includes(PRODUCT_PLACEHOLDER_URL)) return
  }
  img.onerror = null
  img.src = PRODUCT_PLACEHOLDER_URL
}

export async function uploadProductImage(productId: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  await api.put(`/api/Products/${productId}/image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export async function removeProductImage(productId: string): Promise<void> {
  await api.delete(`/api/Products/${productId}/image`)
}
