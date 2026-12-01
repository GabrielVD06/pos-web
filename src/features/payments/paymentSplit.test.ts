import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  allocateByItemShares,
  allocateProportionalAmounts,
  splitEqualAmounts,
} from './paymentSplit'

describe('splitEqualAmounts', () => {
  it('rounds shares down to 100 and puts leftover on the last payer', () => {
    assert.deepEqual(splitEqualAmounts(10000, 3), [3300, 3300, 3400])
  })

  it('keeps an exact split when the total divides cleanly by 100', () => {
    assert.deepEqual(splitEqualAmounts(9000, 3), [3000, 3000, 3000])
  })

  it('still sums to the original total', () => {
    const parts = splitEqualAmounts(10000, 7)
    const sum = parts.reduce((s, n) => s + n, 0)
    assert.equal(parts.slice(0, -1).every((n) => n === 1400), true)
    assert.equal(parts[6], 1600)
    assert.equal(sum, 10000)
  })
})

describe('allocateByItemShares', () => {
  it('updates live amounts from full bill subtotal before everything is assigned', () => {
    // Bill subtotal 100, totalDue 110; only payer 1 has 80 so far
    const partial = allocateByItemShares([80, 0], 100, 110, false)
    assert.deepEqual(partial, [88, 0])
    assert.equal(partial.reduce((s, n) => s + n, 0), 88)
  })

  it('finalizes rounding so amounts sum to totalDue when complete', () => {
    const parts = allocateByItemShares([80, 20], 100, 110, true)
    assert.equal(parts.reduce((s, n) => s + n, 0), 110)
    assert.equal(parts[0], 88)
    assert.equal(parts[1], 22)
  })

  it('puts rounding residue on the last positive share when finalizing', () => {
    const parts = allocateByItemShares([10, 10, 10], 30, 100, true)
    assert.equal(parts.reduce((s, n) => s + n, 0), 100)
    assert.deepEqual(parts.slice(0, 2), [33.33, 33.33])
    assert.equal(parts[2], 33.34)
  })
})

describe('allocateProportionalAmounts', () => {
  it('delegates to finalize against the assigned share sum', () => {
    const parts = allocateProportionalAmounts([80, 20], 110)
    assert.equal(parts.reduce((s, n) => s + n, 0), 110)
    assert.equal(parts[0], 88)
    assert.equal(parts[1], 22)
  })

  it('returns zeros when shares are empty', () => {
    assert.deepEqual(allocateProportionalAmounts([0, 0], 50), [0, 0])
  })
})
