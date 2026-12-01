import jsPDF from 'jspdf'
import { barcodeToDataUrl } from './productBarcode'

export type BarcodeSheetItem = {
  name: string
  barcode: string
}

/** A4 sheet: 6 columns × 4 rows = 24 labels, with gutters for cutting. */
const COLS = 6
const ROWS = 4
const PER_PAGE = COLS * ROWS

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 8
const GUTTER = 3.5

export async function downloadProductBarcodeSheetPdf(
  items: BarcodeSheetItem[],
  opts?: { filenameBase?: string },
) {
  const labels = items
    .map((item) => ({
      name: item.name.trim() || 'Producto',
      barcode: item.barcode.trim(),
    }))
    .filter((item) => item.barcode)
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))

  if (labels.length === 0) {
    throw new Error('No hay productos activos con código para imprimir.')
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const usableW = PAGE_W - MARGIN * 2
  const usableH = PAGE_H - MARGIN * 2
  const cellW = (usableW - GUTTER * (COLS - 1)) / COLS
  const cellH = (usableH - GUTTER * (ROWS - 1)) / ROWS
  const qrSize = Math.min(cellW - 4, cellH - 18, 24)

  for (let index = 0; index < labels.length; index++) {
    const pageIndex = Math.floor(index / PER_PAGE)
    const slot = index % PER_PAGE
    if (index > 0 && slot === 0) doc.addPage()

    const col = slot % COLS
    const row = Math.floor(slot / COLS)
    const x = MARGIN + col * (cellW + GUTTER)
    const y = MARGIN + row * (cellH + GUTTER)

    // Light dashed cut guides (outer box only — easy to trim).
    doc.setDrawColor(180)
    doc.setLineDashPattern([1, 1.2], 0)
    doc.setLineWidth(0.2)
    doc.rect(x, y, cellW, cellH)
    doc.setLineDashPattern([], 0)

    const item = labels[index]!
    const dataUrl = await barcodeToDataUrl(item.barcode)

    // Name (top)
    doc.setTextColor(17)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    const nameLines = doc.splitTextToSize(item.name, cellW - 3) as string[]
    const nameShow = nameLines.slice(0, 2)
    doc.text(nameShow, x + cellW / 2, y + 4.2, { align: 'center', baseline: 'top' })

    // QR centered
    const qrX = x + (cellW - qrSize) / 2
    const qrY = y + 12
    doc.addImage(dataUrl, 'PNG', qrX, qrY, qrSize, qrSize)

    // Code under QR
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5.5)
    const codeLines = doc.splitTextToSize(item.barcode, cellW - 2) as string[]
    doc.text(codeLines.slice(0, 2), x + cellW / 2, qrY + qrSize + 2.2, {
      align: 'center',
      baseline: 'top',
    })

    // Tiny page hint on first cell of each page
    if (slot === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6)
      doc.setTextColor(120)
      doc.text(
        `Etiquetas POS · ${labels.length} · pág. ${pageIndex + 1}`,
        PAGE_W / 2,
        PAGE_H - 4,
        { align: 'center' },
      )
      doc.setTextColor(17)
    }
  }

  const day = new Date().toISOString().slice(0, 10)
  const base = (opts?.filenameBase ?? 'etiquetas-productos').trim() || 'etiquetas-productos'
  doc.save(`${base}-${day}.pdf`)
}
