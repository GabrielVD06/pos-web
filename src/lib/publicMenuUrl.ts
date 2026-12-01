/** Public menu page URL for a tenant (QR / sharing). */
export function getPublicMenuUrl(tenantSlug: string): string {
  const base = (
    import.meta.env.VITE_PUBLIC_APP_URL?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  ).replace(/\/$/, '')

  return `${base}/menu/${encodeURIComponent(tenantSlug)}`
}
