import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { coverMappedRect } from './coverMappedRect.ts'

describe('coverMappedRect', () => {
  it('maps a centered square on a matching 1:1 video to itself', () => {
    const mapped = coverMappedRect(400, 400, 400, 400, {
      left: 50,
      top: 50,
      width: 300,
      height: 300,
    })
    assert.deepEqual(mapped, { sx: 50, sy: 50, sw: 300, sh: 300 })
  })

  it('stays inside the video when the element uses object-fit cover', () => {
    const mapped = coverMappedRect(1920, 1080, 400, 400, {
      left: 50,
      top: 50,
      width: 300,
      height: 300,
    })
    assert.ok(mapped)
    assert.ok(mapped.sw > 0)
    assert.ok(mapped.sh > 0)
    assert.ok(mapped.sx + mapped.sw <= 1920)
    assert.ok(mapped.sy + mapped.sh <= 1080)
  })

  it('returns null when the video has no frames yet', () => {
    assert.equal(
      coverMappedRect(0, 0, 400, 400, { left: 0, top: 0, width: 100, height: 100 }),
      null,
    )
  })
})

