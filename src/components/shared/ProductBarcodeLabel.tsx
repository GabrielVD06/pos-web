import { Alert, Box, Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDownload, IconPrinter, IconRefresh } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import {
  barcodeToDataUrl,
  downloadBarcodePng,
  generateProductBarcode,
  printBarcodeLabel,
} from '../../lib/productBarcode'
import { BarcodeCapture, type ProductCodeScanFormat } from './BarcodeCapture'

type Props = {
  productName: string
  barcode: string
  /** Last barcode stored on the server for this product (empty if never saved). */
  savedBarcode?: string | null
  onBarcodeChange: (next: string) => void
  disabled?: boolean
  /** From tenant settings: barcode (1D) or qr. */
  codeFormat?: ProductCodeScanFormat
}

export function ProductBarcodeLabel({
  productName,
  barcode,
  savedBarcode = null,
  onBarcodeChange,
  disabled = false,
  codeFormat = 'barcode',
}: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const code = barcode.trim()
  const persisted = (savedBarcode ?? '').trim()
  const needsSave = Boolean(code) && code !== persisted
  const isQr = codeFormat === 'qr'

  useEffect(() => {
    let cancelled = false
    if (!code) {
      setPreviewUrl(null)
      return
    }
    void barcodeToDataUrl(code)
      .then((url) => {
        if (!cancelled) setPreviewUrl(url)
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [code])

  const handleGenerate = () => {
    const next = generateProductBarcode(productName)
    onBarcodeChange(next)
    notifications.show({
      title: 'Código generado',
      message:
        'Use Generar solo si la mercancía no trae código de fábrica. Pulse Guardar y luego imprima la etiqueta.',
      color: 'teal',
      autoClose: 5000,
    })
  }

  const handleScanned = (raw: string) => {
    const next = raw.trim()
    if (!next) return
    onBarcodeChange(next)
    notifications.show({
      title: 'Código capturado',
      message: 'Pulse Guardar para asociarlo al producto.',
      color: 'teal',
      autoClose: 2500,
    })
  }

  const ensureSaved = () => {
    if (!needsSave) return true
    notifications.show({
      title: 'Guarde el producto primero',
      message: 'El código aún no está guardado. Pulse Guardar y después imprima o descargue la etiqueta.',
      color: 'orange',
    })
    return false
  }

  const handlePrint = async () => {
    if (!code || !ensureSaved()) return
    setBusy(true)
    try {
      const dataUrl = previewUrl ?? (await barcodeToDataUrl(code))
      printBarcodeLabel({ productName, code, dataUrl })
    } catch (err) {
      notifications.show({
        title: 'No se pudo imprimir',
        message: err instanceof Error ? err.message : 'Error al generar la etiqueta',
        color: 'red',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleDownload = async () => {
    if (!code || !ensureSaved()) return
    setBusy(true)
    try {
      const dataUrl = previewUrl ?? (await barcodeToDataUrl(code))
      downloadBarcodePng(dataUrl, productName || code)
    } catch (err) {
      notifications.show({
        title: 'No se pudo descargar',
        message: err instanceof Error ? err.message : 'Error al generar la imagen',
        color: 'red',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack gap="xs">
      <TextInput
        label={isQr ? 'Código QR / producto' : 'Código de barras'}
        description={
          isQr
            ? 'Escanee el QR de la etiqueta o use Generar si no trae código. Vacío al crear = el sistema asigna uno al guardar.'
            : 'Escanee el código de fábrica de la prenda (EAN). Use Generar solo si no trae etiqueta. Vacío al crear = automático al guardar.'
        }
        placeholder={
          isQr
            ? 'Escanee, escriba o deje vacío para automático'
            : 'Escanee el EAN de fábrica · o vacío = automático'
        }
        value={barcode}
        disabled={disabled}
        onChange={(e) => onBarcodeChange(e.currentTarget.value)}
      />
      <BarcodeCapture
        size="sm"
        codeFormat={codeFormat}
        closeOnSuccess
        disabled={disabled}
        onCode={handleScanned}
      />
      {needsSave ? (
        <Alert color="orange" variant="light" py="xs">
          Este código aún no está guardado. Pulse <strong>Guardar</strong> y luego imprima o descargue.
        </Alert>
      ) : null}
      <Group gap="xs">
        <Button
          type="button"
          size="xs"
          variant="light"
          leftSection={<IconRefresh size={14} />}
          disabled={disabled}
          onClick={handleGenerate}
        >
          Generar para imprimir
        </Button>
        <Button
          type="button"
          size="xs"
          variant="light"
          leftSection={<IconPrinter size={14} />}
          disabled={disabled || !code || busy || needsSave}
          loading={busy}
          onClick={() => void handlePrint()}
        >
          Imprimir etiqueta
        </Button>
        <Button
          type="button"
          size="xs"
          variant="default"
          leftSection={<IconDownload size={14} />}
          disabled={disabled || !code || busy || needsSave}
          loading={busy}
          onClick={() => void handleDownload()}
        >
          Descargar PNG
        </Button>
      </Group>
      {previewUrl ? (
        <Box
          p="sm"
          style={{
            border: '1px solid var(--mantine-color-default-border)',
            borderRadius: 8,
            background: 'var(--mantine-color-body)',
            width: 'fit-content',
            textAlign: 'center',
          }}
        >
          {productName.trim() ? (
            <Text size="sm" fw={600} mb={6} maw={220} lineClamp={2}>
              {productName.trim()}
            </Text>
          ) : null}
          <Box
            component="img"
            src={previewUrl}
            alt={`Código ${code}`}
            w={160}
            h={160}
            style={{ display: 'block', imageRendering: 'pixelated' }}
          />
          <Text size="xs" fw={700} mt={6} style={{ wordBreak: 'break-all' }}>
            {code}
          </Text>
        </Box>
      ) : (
        <Text size="xs" c="dimmed">
          Escanee el código de la mercancía, genérelo o escríbalo para ver la etiqueta.
        </Text>
      )}
    </Stack>
  )
}
