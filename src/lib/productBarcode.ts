import QRCode from 'qrcode'

/** Build a unique-enough internal sticker code for a product. */
export function generateProductBarcode(productName?: string): string {
  const slug = (productName ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 8)
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  const time = Date.now().toString(36).toUpperCase().slice(-4)
  const prefix = slug || 'PROD'
  return `${prefix}-${time}${rand}`.slice(0, 32)
}

export async function barcodeToDataUrl(code: string): Promise<string> {
  const value = code.trim()
  if (!value) throw new Error('Código vacío')
  return QRCode.toDataURL(value, {
    // Higher ECC + margin helps phone cameras read labels from screen/print.
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 480,
    color: { dark: '#111111', light: '#ffffff' },
  })
}

export function downloadBarcodePng(dataUrl: string, fileBase: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = `${sanitizeFileBase(fileBase)}-codigo.png`
  a.click()
}

export function printBarcodeLabel(opts: {
  productName: string
  code: string
  dataUrl: string
}) {
  const title = opts.productName.trim() || 'Producto'
  const w = window.open('', '_blank', 'noopener,noreferrer,width=420,height=560')
  if (!w) throw new Error('El navegador bloqueó la ventana de impresión')

  w.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiqueta · ${escapeHtml(title)}</title>
  <style>
    @page { margin: 8mm; }
    body { font-family: system-ui, sans-serif; margin: 0; padding: 16px; color: #111; }
    .label { width: 70mm; max-width: 100%; margin: 0 auto; text-align: center; }
    h1 { font-size: 14px; margin: 0 0 10px; line-height: 1.25; }
    img { width: 48mm; height: auto; image-rendering: pixelated; }
    .code { font-size: 12px; font-weight: 700; letter-spacing: 0.04em; margin-top: 8px; word-break: break-all; }
    .hint { font-size: 10px; color: #666; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="label">
    <h1>${escapeHtml(title)}</h1>
    <img src="${opts.dataUrl}" alt="Código ${escapeHtml(opts.code)}" />
    <div class="code">${escapeHtml(opts.code)}</div>
    <div class="hint">Escanear en POS · venta / producción</div>
  </div>
  <script>window.onload = function () { window.focus(); window.print(); }</script>
</body>
</html>`)
  w.document.close()
}

function sanitizeFileBase(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'producto'
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
