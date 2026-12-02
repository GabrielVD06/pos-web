import { ActionIcon, Button, FileButton, Group, Modal, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCamera, IconMinus, IconPhoto, IconPlus } from '@tabler/icons-react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { useEffect, useRef, useState } from 'react'
import { startCroppedLiveScan } from '../../lib/barcodeLiveScan'
import { attachPinchZoom, stepZoom, ZOOM_MAX, ZOOM_MIN } from '../../lib/digitalZoom'
import './barcode-viewfinder.css'

export type ProductCodeScanFormat = 'barcode' | 'qr'

type Props = {
  /** Called with a normalized barcode read by the camera or from a photo. */
  onCode: (code: string) => void
  disabled?: boolean
  /** Compact strip for order/production screens. */
  size?: 'sm' | 'md'
  /**
   * When true, close the camera after the first successful live/photo read.
   * Leave false to keep the camera open for the next codes.
   */
  closeOnSuccess?: boolean
  /**
   * Preferred symbology from tenant settings.
   * barcode → wide rectangle + 1D formats; qr → square + QR.
   */
  codeFormat?: ProductCodeScanFormat
}

const BARCODE_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
]

const QR_FORMATS = [BarcodeFormat.QR_CODE]

function createCodeReader(codeFormat: ProductCodeScanFormat) {
  const hints = new Map<DecodeHintType, unknown>()
  hints.set(
    DecodeHintType.POSSIBLE_FORMATS,
    codeFormat === 'qr' ? QR_FORMATS : BARCODE_FORMATS,
  )
  hints.set(DecodeHintType.TRY_HARDER, true)
  return new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: 120,
    delayBetweenScanSuccess: 800,
  })
}

async function openCameraStream(): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: { ideal: 'environment' } } },
    { audio: false, video: { facingMode: 'user' } },
    { audio: false, video: true },
  ]

  let lastError: unknown
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints)
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error('No se pudo abrir la cámara')
}

export function BarcodeCapture({
  onCode,
  disabled = false,
  size = 'sm',
  closeOnSuccess = false,
  codeFormat = 'barcode',
}: Props) {
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [lastRead, setLastRead] = useState<string | null>(null)
  const [zoom, setZoom] = useState(ZOOM_MIN)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const viewfinderRef = useRef<HTMLDivElement | null>(null)
  const zoomRef = useRef(ZOOM_MIN)
  const stopScanRef = useRef<(() => void) | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const lastCodeRef = useRef<{ code: string; at: number } | null>(null)
  const onCodeRef = useRef(onCode)
  onCodeRef.current = onCode
  const disabledRef = useRef(disabled)
  disabledRef.current = disabled
  const closeOnSuccessRef = useRef(closeOnSuccess)
  closeOnSuccessRef.current = closeOnSuccess
  const codeFormatRef = useRef(codeFormat)
  codeFormatRef.current = codeFormat
  const isQr = codeFormat === 'qr'

  const changeZoom = (next: number) => {
    zoomRef.current = next
    setZoom(next)
  }

  const emitCode = (raw: string, source: 'camera' | 'photo') => {
    const code = raw.trim()
    if (!code || disabledRef.current) return false
    const now = Date.now()
    const last = lastCodeRef.current
    if (last && last.code === code && now - last.at < 1500) return false
    lastCodeRef.current = { code, at: now }
    setLastRead(code)
    onCodeRef.current(code)
    const keepOpen = source === 'camera' && !closeOnSuccessRef.current
    notifications.show({
      title: 'Código leído',
      message: keepOpen ? `${code} · siga escaneando o cierre` : code,
      color: 'teal',
      autoClose: 1500,
    })
    if (closeOnSuccessRef.current) {
      setCameraOpen(false)
    }
    return true
  }

  const readFromImageFile = async (file: File | null) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      const reader = createCodeReader(codeFormatRef.current)
      const result = await reader.decodeFromImageUrl(url)
      emitCode(result.getText(), 'photo')
    } catch {
      notifications.show({
        title: 'No se leyó el código',
        message:
          codeFormatRef.current === 'qr'
            ? 'Pruebe con la etiqueta QR a buena luz y sin recortar el código.'
            : 'Pruebe con la etiqueta de barras a buena luz y sin recortar el código.',
        color: 'orange',
      })
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  useEffect(() => {
    if (!cameraOpen) return

    let cancelled = false
    setCameraError(null)
    setCameraReady(false)
    setLastRead(null)
    zoomRef.current = ZOOM_MIN
    setZoom(ZOOM_MIN)

    const stop = () => {
      try {
        stopScanRef.current?.()
      } catch {
        /* ignore */
      }
      stopScanRef.current = null
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      const video = videoRef.current
      if (video) video.srcObject = null
    }

    const start = async () => {
      const insecure =
        typeof window.isSecureContext === 'boolean'
          ? !window.isSecureContext
          : location.protocol !== 'https:' &&
            location.hostname !== 'localhost' &&
            location.hostname !== '127.0.0.1'

      if (insecure || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          insecure
            ? 'La cámara en iPhone/Safari solo funciona con HTTPS. Abra POS con https://… (no http://).'
            : 'No hay API de cámara en este navegador. Busque el producto por nombre, o pulse «Leer foto del código».',
        )
        return
      }

      // Let the modal mount the <video> node.
      await new Promise((r) => setTimeout(r, 50))
      if (cancelled) return
      const video = videoRef.current
      const overlay = overlayRef.current
      const frame = viewfinderRef.current
      if (!video || !overlay || !frame) {
        setCameraError('No se pudo iniciar la vista de cámara. Cierre e intente de nuevo.')
        return
      }

      try {
        const stream = await openCameraStream()
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        video.srcObject = stream
        video.setAttribute('playsinline', 'true')
        video.muted = true
        await video.play()

        // Wait until frames are actually available (critical on iOS).
        if (video.readyState < 2) {
          await new Promise<void>((resolve) => {
            const onReady = () => {
              video.removeEventListener('loadeddata', onReady)
              resolve()
            }
            video.addEventListener('loadeddata', onReady)
          })
        }
        if (cancelled) return

        const reader = createCodeReader(codeFormatRef.current)
        stopScanRef.current = startCroppedLiveScan({
          video,
          overlay,
          frame,
          reader,
          onCode: (text) => emitCode(text, 'camera'),
          isCancelled: () => cancelled,
          getZoom: () => zoomRef.current,
        })
        if (cancelled) {
          stop()
          return
        }
        setCameraReady(true)
      } catch (err) {
        const name = err instanceof DOMException ? err.name : ''
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Permiso de cámara denegado. En Ajustes del sitio / Safari, permita la cámara para POS.',
          )
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('No se encontró una cámara en este dispositivo.')
        } else {
          setCameraError(
            'No se pudo abrir la cámara. Revise permisos, use HTTPS, o pruebe «Leer foto del código».',
          )
        }
      }
    }

    void start()
    return () => {
      cancelled = true
      stop()
    }
  }, [cameraOpen, codeFormat])

  useEffect(() => {
    if (!cameraOpen || cameraError) return
    const node = viewfinderRef.current
    if (!node) return
    return attachPinchZoom(node, () => zoomRef.current, changeZoom)
  }, [cameraOpen, cameraError])

  return (
    <>
      <Button
        type="button"
        size={size}
        variant="light"
        disabled={disabled}
        leftSection={<IconCamera size={16} stroke={1.75} />}
        onClick={() => setCameraOpen(true)}
        aria-label="Escanear con la cámara"
        style={{ alignSelf: 'flex-start' }}
      >
        Cámara
      </Button>

      <Modal
        opened={cameraOpen}
        onClose={() => setCameraOpen(false)}
        title={isQr ? 'Escanear código QR' : 'Escanear código de barras'}
        centered
        size="md"
      >
        <Stack gap="sm">
          <Text size="sm" c="dimmed">
            {isQr
              ? closeOnSuccess
                ? 'Centre el QR en el cuadrado. Pellizque o use + / − para acercar. Al leerlo se añade y se cierra la cámara.'
                : 'Centre el QR en el cuadrado. Pellizque o use + / − para acercar. Al leerlo se añade solo; puede seguir escaneando o cerrar.'
              : closeOnSuccess
                ? 'Centre el código de barras en el rectángulo. Pellizque o use + / − para acercar. Al leerlo se añade y se cierra la cámara.'
                : 'Centre el código de barras en el rectángulo. Pellizque o use + / − para acercar. Al leerlo se añade solo; puede seguir escaneando o cerrar.'}
          </Text>
          {cameraError ? (
            <Text size="sm" c="orange">
              {cameraError}
            </Text>
          ) : (
            <>
              <div
                ref={viewfinderRef}
                className="barcode-viewfinder"
                style={{ ['--barcode-zoom' as string]: String(zoom) }}
              >
                <video
                  ref={videoRef}
                  className="barcode-viewfinder__video"
                  muted
                  playsInline
                  autoPlay
                />
                <div
                  ref={overlayRef}
                  className={`barcode-viewfinder__frame${isQr ? '' : ' barcode-viewfinder__frame--barcode'}`}
                  aria-hidden
                >
                  <span className="barcode-viewfinder__corner barcode-viewfinder__corner--tl" />
                  <span className="barcode-viewfinder__corner barcode-viewfinder__corner--tr" />
                  <span className="barcode-viewfinder__corner barcode-viewfinder__corner--bl" />
                  <span className="barcode-viewfinder__corner barcode-viewfinder__corner--br" />
                </div>
                <div className="barcode-viewfinder__zoom">
                  <ActionIcon
                    type="button"
                    variant="transparent"
                    color="white"
                    size="sm"
                    aria-label="Alejar"
                    disabled={zoom <= ZOOM_MIN}
                    onClick={() => changeZoom(stepZoom(zoom, -1))}
                  >
                    <IconMinus size={16} />
                  </ActionIcon>
                  <Text size="xs" fw={600} w={36} ta="center">
                    {Number(zoom.toFixed(2))}x
                  </Text>
                  <ActionIcon
                    type="button"
                    variant="transparent"
                    color="white"
                    size="sm"
                    aria-label="Acercar"
                    disabled={zoom >= ZOOM_MAX}
                    onClick={() => changeZoom(stepZoom(zoom, 1))}
                  >
                    <IconPlus size={16} />
                  </ActionIcon>
                </div>
              </div>
              <Text size="xs" c={lastRead ? 'teal' : 'dimmed'} fw={lastRead ? 600 : undefined}>
                {lastRead
                  ? `Añadido: ${lastRead}${closeOnSuccess ? '' : ' · siga escaneando'}`
                  : cameraReady
                    ? 'Buscando código…'
                    : 'Abriendo cámara…'}
              </Text>
            </>
          )}
          <Group gap="xs" justify="space-between">
            <FileButton onChange={(file) => void readFromImageFile(file)} accept="image/*">
              {(props) => (
                <Button
                  {...props}
                  type="button"
                  variant="light"
                  leftSection={<IconPhoto size={16} />}
                  disabled={disabled}
                >
                  Leer foto del código
                </Button>
              )}
            </FileButton>
            <Button type="button" variant="default" onClick={() => setCameraOpen(false)}>
              Cerrar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  )
}
