import { formatColombiaDateInput, formatColombiaDateTime } from './colombiaTime'

export function formatDateInput(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function defaultReportDateRange(): { start: string; end: string } {
  const end = parseReportDate(formatColombiaDateInput())
  const start = parseReportDate(formatColombiaDateInput())
  start.setDate(start.getDate() - 30)
  return { start: formatDateInput(start), end: formatDateInput(end) }
}

export function formatReportDateRange(start: string, end: string): string {
  return `${start} — ${end}`
}

export function formatReportDateTime(iso: string): string {
  return formatColombiaDateTime(iso)
}

export function parseReportDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function eachDateInclusive(start: string, end: string): string[] {
  const dates: string[] = []
  const cursor = parseReportDate(start)
  const last = parseReportDate(end)
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(last.getTime()) || last < cursor) {
    return dates
  }

  while (cursor <= last) {
    dates.push(formatDateInput(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }

  return dates
}

export function formatReportDate(isoDate: string): string {
  return parseReportDate(isoDate).toLocaleDateString('es-CO', { dateStyle: 'medium' })
}
