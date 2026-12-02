import { BrowserMultiFormatReader } from '@zxing/browser'
import { NotFoundException } from '@zxing/library'
import { coverMappedRect, overlayBoxInElement } from './coverMappedRect'
import { applyDigitalZoom } from './digitalZoom'

const SCAN_INTERVAL_MS = 120
const CANVAS_SIZE = 480

type LiveScanOptions = {
  video: HTMLVideoElement
  overlay: HTMLElement
  /** Layout box of the preview (untransformed). */
  frame: HTMLElement
  reader: BrowserMultiFormatReader
  onCode: (text: string) => void
  isCancelled: () => boolean
  getZoom: () => number
}

/**
 * Decodes only the viewfinder square (object-fit:cover mapped to video pixels).
 */
export function startCroppedLiveScan(options: LiveScanOptions): () => void {
  const { video, overlay, frame, reader, onCode, isCancelled, getZoom } = options
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = false

  const stop = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  const tick = async () => {
    if (isCancelled() || !context) return
    if (running) {
      timer = setTimeout(() => void tick(), SCAN_INTERVAL_MS)
      return
    }
    running = true
    try {
      const mapped = coverMappedRect(
        video.videoWidth,
        video.videoHeight,
        frame.clientWidth,
        frame.clientHeight,
        overlayBoxInElement(frame.getBoundingClientRect(), overlay.getBoundingClientRect()),
      )
      const crop = mapped ? applyDigitalZoom(mapped, getZoom()) : null
      if (crop) {
        const aspect = crop.sw / Math.max(crop.sh, 1)
        if (aspect >= 1) {
          canvas.width = CANVAS_SIZE
          canvas.height = Math.max(120, Math.round(CANVAS_SIZE / aspect))
        } else {
          canvas.height = CANVAS_SIZE
          canvas.width = Math.max(120, Math.round(CANVAS_SIZE * aspect))
        }
        context.drawImage(
          video,
          crop.sx,
          crop.sy,
          crop.sw,
          crop.sh,
          0,
          0,
          canvas.width,
          canvas.height,
        )
        const result = reader.decodeFromCanvas(canvas)
        if (!isCancelled()) onCode(result.getText())
      }
    } catch (error) {
      if (!(error instanceof NotFoundException) && !isCancelled()) {
        /* keep scanning; other errors are usually empty frames */
      }
    } finally {
      running = false
      if (!isCancelled()) {
        timer = setTimeout(() => void tick(), SCAN_INTERVAL_MS)
      }
    }
  }

  timer = setTimeout(() => void tick(), SCAN_INTERVAL_MS)
  return stop
}
