import { COLOMBIA_TIME_ZONE } from './colombiaTime'

/** datetime-local value is the business wall clock (America/Bogota, UTC−5, no DST). */
export function localInputToUtcIso(localValue: string): string {
  if (!localValue) return new Date().toISOString()
  const withSeconds = localValue.length === 16 ? `${localValue}:00` : localValue
  return new Date(`${withSeconds}-05:00`).toISOString()
}

/** API UTC ISO → datetime-local value in America/Bogota. */
export function utcIsoToLocalInput(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: COLOMBIA_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
