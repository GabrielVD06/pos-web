import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applyDigitalZoom, clampZoom, stepZoom, ZOOM_MAX, ZOOM_MIN } from './digitalZoom.ts'

describe('digitalZoom', () => {
  it('clamps below 1x and above 3x', () => {
    assert.equal(clampZoom(0.2), ZOOM_MIN)
    assert.equal(clampZoom(9), ZOOM_MAX)
  })

  it('steps by a quarter without leaving the range', () => {
    assert.equal(stepZoom(1, 1), 1.25)
    assert.equal(stepZoom(1, -1), 1)
    assert.equal(stepZoom(3, 1), 3)
  })

  it('shrinks a crop toward the center', () => {
    const zoomed = applyDigitalZoom({ sx: 10, sy: 20, sw: 100, sh: 100 }, 2)
    assert.deepEqual(zoomed, { sx: 35, sy: 45, sw: 50, sh: 50 })
  })

  it('leaves the crop unchanged at 1x', () => {
    const rect = { sx: 10, sy: 20, sw: 100, sh: 80 }
    assert.deepEqual(applyDigitalZoom(rect, 1), rect)
  })
})
