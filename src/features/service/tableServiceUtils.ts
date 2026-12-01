import { ETableStatus } from '../../lib/enums'

export function tableServiceStatusColor(status: number) {
  if (status === ETableStatus.Available) return 'teal'
  if (status === ETableStatus.Busy) return 'orange'
  return 'violet'
}

export function clampLayoutPercent(value: number) {
  return Math.max(2, Math.min(92, Math.round(value * 100) / 100))
}

export function groupTablesByZone<T extends { zone: string | null }>(tables: T[]) {
  const zoneKeys = [...new Set(tables.map((t) => t.zone ?? ''))]
  const sorted = zoneKeys.sort((a, b) => a.localeCompare(b, 'es'))
  return sorted.map((zone) => ({
    zone: zone || null,
    label: zone || 'Sin zona',
    tables: tables.filter((t) => (t.zone ?? '') === zone),
  }))
}

export function defaultLayoutPosition(index: number) {
  const col = index % 4
  const row = Math.floor(index / 4)
  return { x: 8 + col * 22, y: 10 + row * 24 }
}
