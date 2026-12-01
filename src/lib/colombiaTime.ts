export const COLOMBIA_TIME_ZONE = 'America/Bogota'

const dateTimeOpts: Intl.DateTimeFormatOptions = {
  timeZone: COLOMBIA_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
}

const timeOpts: Intl.DateTimeFormatOptions = {
  timeZone: COLOMBIA_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
}

function parseIso(iso: string): Date | null {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatColombiaDateTime(iso: string, dateStyle: 'short' | 'medium' = 'short'): string {
  const d = parseIso(iso)
  if (!d) return '—'
  return d.toLocaleString('es-CO', { ...dateTimeOpts, dateStyle })
}

export function formatColombiaTime(iso: string): string {
  const d = parseIso(iso)
  if (!d) return '—'
  return d.toLocaleTimeString('es-CO', timeOpts)
}

/** Calendar date in Bogotá, `YYYY-MM-DD`. */
export function formatColombiaDateInput(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: COLOMBIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
