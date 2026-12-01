import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { PayableOrderLine } from '../../api/types'
import {
  expandGroupedLinesToUnits,
  groupPayableCheckoutLines,
  payableLineGroupKey,
} from './payableLineUtils'

function line(
  partial: Partial<PayableOrderLine> & Pick<PayableOrderLine, 'lineId' | 'orderId' | 'productId'>,
): PayableOrderLine {
  return {
    orderNumber: 'ORD-1',
    tableCode: 'M1',
    productName: 'IPA',
    quantity: 1,
    unitPrice: 10000,
    lineTotal: 10000,
    notes: null,
    excludedIngredientIds: [],
    ...partial,
  }
}

describe('payableLineUtils grouping', () => {
  it('payableLineGroupKey keeps order, notes and exclusions distinct', () => {
    const a = line({ lineId: '1', orderId: 'o1', productId: 'p1', notes: 'fria' })
    const b = line({ lineId: '2', orderId: 'o1', productId: 'p1', notes: 'fria' })
    const otherOrder = line({ lineId: '3', orderId: 'o2', productId: 'p1', notes: 'fria' })
    const excluded = line({
      lineId: '4',
      orderId: 'o1',
      productId: 'p1',
      notes: 'fria',
      excludedIngredientIds: ['i1'],
    })
    assert.equal(payableLineGroupKey(a), payableLineGroupKey(b))
    assert.notEqual(payableLineGroupKey(a), payableLineGroupKey(otherOrder))
    assert.notEqual(payableLineGroupKey(a), payableLineGroupKey(excluded))
  })

  it('groupPayableCheckoutLines sums identical lines and leaves notes apart', () => {
    const grouped = groupPayableCheckoutLines([
      line({
        lineId: '1',
        orderId: 'o1',
        productId: 'ipa',
        quantity: 1,
        lineTotal: 10000,
      }),
      line({
        lineId: '2',
        orderId: 'o1',
        productId: 'ipa',
        quantity: 2,
        lineTotal: 20000,
      }),
      line({
        lineId: '3',
        orderId: 'o1',
        productId: 'ipa',
        notes: 'sin espuma',
        quantity: 1,
        lineTotal: 10000,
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

  it('expandGroupedLinesToUnits splits whole quantities into unit rows', () => {
    const grouped = groupPayableCheckoutLines([
      line({
        lineId: '1',
        orderId: 'o1',
        productId: 'pizza',
        productName: 'Pizza margarita',
        quantity: 2,
        unitPrice: 32000,
        lineTotal: 64000,
      }),
      line({
        lineId: '2',
        orderId: 'o1',
        productId: 'ensalada',
        productName: 'Ensalada César',
        quantity: 1,
        unitPrice: 24000,
        lineTotal: 24000,
      }),
    ])
    const units = expandGroupedLinesToUnits(grouped)
    assert.equal(units.length, 3)
    const pizzas = units.filter((u) => u.productName === 'Pizza margarita')
    assert.equal(pizzas.length, 2)
    assert.ok(pizzas.every((p) => p.quantity === 1))
    assert.equal(
      pizzas.reduce((s, p) => s + p.lineTotal, 0),
      64000,
    )
    assert.notEqual(pizzas[0]!.key, pizzas[1]!.key)
    assert.equal(units.filter((u) => u.productName === 'Ensalada César').length, 1)
  })

  it('expandGroupedLinesToUnits leaves fractional quantity as one row', () => {
    const grouped = groupPayableCheckoutLines([
      line({
        lineId: '1',
        orderId: 'o1',
        productId: 'peso',
        quantity: 1.5,
        lineTotal: 15000,
      }),
    ])
    const units = expandGroupedLinesToUnits(grouped)
    assert.equal(units.length, 1)
    assert.equal(units[0]!.quantity, 1.5)
  })
})
