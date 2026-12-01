import type { PixelRect } from './coverMappedRect'

export const ZOOM_MIN = 1
export const ZOOM_MAX = 3
export const ZOOM_STEP = 0.25

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return ZOOM_MIN
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value))
}

export function stepZoom(current: number, direction: 1 | -1): number {
  return clampZoom(current + direction * ZOOM_STEP)
}

/** Shrinks a mapped viewfinder rect toward its center (digital zoom). */
export function applyDigitalZoom(rect: PixelRect, zoom: number): PixelRect {
  const z = clampZoom(zoom)
  if (z <= 1) return rect
  const sw = rect.sw / z
  const sh = rect.sh / z
  return {
    sx: rect.sx + (rect.sw - sw) / 2,
    sy: rect.sy + (rect.sh - sh) / 2,
    sw,
    sh,
  }
}

export function attachPinchZoom(
  element: HTMLElement,
  getZoom: () => number,
  setZoom: (zoom: number) => void,
): () => void {
  let startDistance = 0
  let startZoom = ZOOM_MIN

  const distance = (a: Touch, b: Touch) => {
    const dx = a.clientX - b.clientX
    const dy = a.clientY - b.clientY
    return Math.hypot(dx, dy)
  }

  const onStart = (event: TouchEvent) => {
    if (event.touches.length !== 2) return
    startDistance = distance(event.touches[0], event.touches[1])
    startZoom = getZoom()
  }

  const onMove = (event: TouchEvent) => {
    if (event.touches.length !== 2 || startDistance < 8) return
    event.preventDefault()
    const scale = distance(event.touches[0], event.touches[1]) / startDistance
    setZoom(clampZoom(startZoom * scale))
  }

  element.addEventListener('touchstart', onStart, { passive: true })
  element.addEventListener('touchmove', onMove, { passive: false })
  return () => {
    element.removeEventListener('touchstart', onStart)
    element.removeEventListener('touchmove', onMove)
  }
}
