import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

export type ReportExportMeta = {
  title: string
  tenantName?: string
  subtitleLines: string[]
  filenameBase: string
}

export type ExportColumn<T> = {
  header: string
  value: (row: T) => string | number
}

function buildMatrix<T>(columns: ExportColumn<T>[], rows: T[]) {
  const headers = columns.map((c) => c.header)
  const body = rows.map((row) => columns.map((c) => String(c.value(row))))
  return { headers, body }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function exportReportCsv<T>(
  meta: ReportExportMeta,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const { headers, body } = buildMatrix(columns, rows)
  const lines = [
    meta.title,
    ...meta.subtitleLines,
    '',
    headers.join(','),
    ...body.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
    ),
  ]
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, `${meta.filenameBase}.csv`)
}

export function exportReportExcel<T>(
  meta: ReportExportMeta,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const { headers, body } = buildMatrix(columns, rows)
  const headerRows: (string | number)[][] = []
  if (meta.tenantName?.trim()) {
    headerRows.push([`Local: ${meta.tenantName.trim()}`])
  }
  headerRows.push([meta.title])
  headerRows.push(...meta.subtitleLines.map((line) => [line]))
  headerRows.push([])

  const sheetData = [...headerRows, headers, ...body]
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Reporte')
  XLSX.writeFile(workbook, `${meta.filenameBase}.xlsx`)
}

export function exportReportPdf<T>(
  meta: ReportExportMeta,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const doc = new jsPDF({ orientation: rows.length > 20 ? 'landscape' : 'portrait', unit: 'pt' })
  const margin = 40
  let y = margin

  if (meta.tenantName?.trim()) {
    doc.setFontSize(11)
    doc.text(`Local: ${meta.tenantName.trim()}`, margin, y)
    y += 16
  }

  doc.setFontSize(14)
  doc.text(meta.title, margin, y)
  y += 18

  doc.setFontSize(9)
  for (const line of meta.subtitleLines) {
    doc.text(line, margin, y)
    y += 12
  }
  y += 6

  const { headers, body } = buildMatrix(columns, rows)

  autoTable(doc, {
    startY: y,
    head: [headers],
    body,
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [25, 118, 210] },
    margin: { left: margin, right: margin },
  })

  doc.save(`${meta.filenameBase}.pdf`)
}
