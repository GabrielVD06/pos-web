/**
 * Maps a rectangle in a CSS object-fit:cover element onto source video pixels.
 */
export type PixelRect = {
  sx: number
  sy: number
  sw: number
  sh: number
}

export type Box = {
  left: number
  top: number
  width: number
  height: number
}

export function coverMappedRect(
  videoWidth: number,
  videoHeight: number,
  elementWidth: number,
  elementHeight: number,
  crop: Box,
): PixelRect | null {
  if (videoWidth < 2 || videoHeight < 2 || elementWidth < 2 || elementHeight < 2) {
    return null
  }
  if (crop.width < 2 || crop.height < 2) return null

  const scale = Math.max(elementWidth / videoWidth, elementHeight / videoHeight)
  const drawnWidth = videoWidth * scale
  const drawnHeight = videoHeight * scale
  const offsetX = (elementWidth - drawnWidth) / 2
  const offsetY = (elementHeight - drawnHeight) / 2

  const sx = (crop.left - offsetX) / scale
  const sy = (crop.top - offsetY) / scale
  const sw = crop.width / scale
  const sh = crop.height / scale

  const left = clamp(sx, 0, videoWidth)
  const top = clamp(sy, 0, videoHeight)
  const right = clamp(sx + sw, 0, videoWidth)
  const bottom = clamp(sy + sh, 0, videoHeight)
  const width = right - left
  const height = bottom - top
  if (width < 2 || height < 2) return null

  return { sx: left, sy: top, sw: width, sh: height }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function overlayBoxInElement(video: DOMRect, overlay: DOMRect): Box {
  return {
    left: overlay.left - video.left,
    top: overlay.top - video.top,
    width: overlay.width,
    height: overlay.height,
  }
}
