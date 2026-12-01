import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { SalesOrderLine } from '../../api/types'
import {
  groupSentKitchenLines,
  isDefaultPendingLineSaving,
  lineGroupKey,
  mergeOptimisticDefaultAdds,
  splitOrderLines,
  sumActiveLineTotals,
  sumLineQuantities,
} from './salesOrderLineUtils'

function line(partial: Partial<SalesOrderLine> & Pick<SalesOrderLine, 'id' | 'productId'>): SalesOrderLine {
  return {
    productName: 'Producto',
    compositionType: 0,
    quantity: 1,
    unitPrice: 1000,
    lineTotal: 1000,
    notes: null,
    sentToKitchenAtUtc: null,
    cancelledQuantity: 0,
    cancelledAtUtc: null,
    cancelReason: null,
    excludedIngredients: [],
    ...partial,
  }
}

describe('salesOrderLineUtils grouping', () => {
  it('lineGroupKey keeps notes and exclusions distinct', () => {
    const a = line({ id: '1', productId: 'p1', notes: 'fria' })
    const b = line({ id: '2', productId: 'p1', notes: 'fria' })
    const c = line({
      id: '3',
      productId: 'p1',
      notes: 'fria',
      excludedIngredients: [{ ingredientId: 'i1', ingredientName: 'Hielo' }],
    })
    assert.equal(lineGroupKey(a), lineGroupKey(b))
    assert.notEqual(lineGroupKey(a), lineGroupKey(c))
  })

  it('splitOrderLines separates pending vs sent', () => {
    const { pendingKitchen, sentToKitchen } = splitOrderLines([
      line({ id: 'a', productId: 'p1', sentToKitchenAtUtc: null }),
      line({ id: 'b', productId: 'p1', sentToKitchenAtUtc: '2026-10-16T12:00:00Z', quantity: 2 }),
    ])
    assert.equal(pendingKitchen.length, 1)
    assert.equal(sentToKitchen.length, 1)
    assert.equal(sentToKitchen[0]!.quantity, 2)
  })

  it('groupSentKitchenLines sums identical sent products and leaves different notes apart', () => {
    const grouped = groupSentKitchenLines([
      line({
        id: '1',
        productId: 'ipa',
        productName: 'IPA',
        quantity: 1,
        lineTotal: 10000,
        sentToKitchenAtUtc: '2026-10-16T12:00:00Z',
      }),
      line({
        id: '2',
        productId: 'ipa',
        productName: 'IPA',
        quantity: 2,
        lineTotal: 20000,
        sentToKitchenAtUtc: '2026-10-16T12:05:00Z',
      }),
      line({
        id: '3',
        productId: 'ipa',
        productName: 'IPA',
        notes: 'sin espuma',
        quantity: 1,
        lineTotal: 10000,
        sentToKitchenAtUtc: '2026-10-16T12:10:00Z',
      }),
    ])
    assert.equal(grouped.length, 2)
    const plain = grouped.find((g) => !g.notes)
    const noted = grouped.find((g) => g.notes === 'sin espuma')
    assert.ok(plain)
    assert.ok(noted)
    assert.equal(plain!.quantity, 3)
    assert.equal(plain!.lineTotal, 30000)
    assert.equal(plain!.sourceLineIds.length, 2)
    assert.equal(noted!.quantity, 1)
  })

  it('sumLineQuantities totals units for badges', () => {
    assert.equal(sumLineQuantities([{ quantity: 1 }, { quantity: 2 }, { quantity: 1.5 }]), 4.5)
  })
})

describe('optimistic tap-add overlay', () => {
  it('merges default pending qty and does not touch customized lines', () => {
    const merged = mergeOptimisticDefaultAdds(
      [
        line({ id: 's1', productId: 'p1', quantity: 1, lineTotal: 1000 }),
        line({ id: 's2', productId: 'p1', notes: 'sin cebolla', quantity: 1, lineTotal: 1000 }),
      ],
      [{ productId: 'p1', productName: 'Burger', unitPrice: 1000, compositionType: 1, quantity: 2 }],
    )
    assert.equal(merged.length, 2)
    assert.equal(merged[0]!.quantity, 3)
    assert.equal(merged[0]!.lineTotal, 3000)
    assert.equal(merged[1]!.quantity, 1)
    assert.equal(sumActiveLineTotals(merged), 4000)
  })

  it('adds a temporary line when there is no default pending match', () => {
    const merged = mergeOptimisticDefaultAdds(
      [line({ id: 's1', productId: 'p1', notes: 'sin cebolla' })],
      [{ productId: 'p1', productName: 'Burger', unitPrice: 1000, compositionType: 1, quantity: 1 }],
    )
    assert.equal(merged.length, 2)
    assert.equal(merged[1]!.id.startsWith('opt:'), true)
    assert.equal(merged[1]!.quantity, 1)
    assert.equal(isDefaultPendingLineSaving(merged[1]!, [
      { productId: 'p1', productName: 'Burger', unitPrice: 1000, compositionType: 1, quantity: 1 },
    ]), true)
    assert.equal(isDefaultPendingLineSaving(merged[0]!, [
      { productId: 'p1', productName: 'Burger', unitPrice: 1000, compositionType: 1, quantity: 1 },
    ]), false)
  })
})
