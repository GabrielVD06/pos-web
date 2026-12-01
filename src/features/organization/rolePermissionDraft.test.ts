import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  dirtyRoles,
  rolesLosingPermissions,
  sameFeatureCodes,
} from './rolePermissionDraft.ts'

const mesero = {
  id: 'role-mesero',
  name: 'Waitress',
  featureCodes: ['service.salon', 'dashboard.view'],
}

const admin = {
  id: 'role-admin',
  name: 'Manager',
  featureCodes: ['service.salon', 'payments.checkout', 'dashboard.view'],
}

describe('sameFeatureCodes', () => {
  it('ignores order', () => {
    assert.equal(sameFeatureCodes(['a', 'b'], ['b', 'a']), true)
  })

  it('detects added or removed codes', () => {
    assert.equal(sameFeatureCodes(['a'], ['a', 'b']), false)
    assert.equal(sameFeatureCodes(['a', 'b'], ['a']), false)
  })
})

describe('dirtyRoles', () => {
  it('only returns roles whose draft differs from saved codes', () => {
    const draft = {
      [mesero.id]: new Set(['service.salon', 'dashboard.view', 'customers.manage']),
      [admin.id]: new Set(admin.featureCodes),
    }

    const dirty = dirtyRoles([mesero, admin], draft)
    assert.deepEqual(
      dirty.map((r) => r.id),
      [mesero.id],
    )
  })

  it('skips roles not present in the draft', () => {
    assert.deepEqual(dirtyRoles([mesero, admin], {}), [])
  })
})

describe('rolesLosingPermissions', () => {
  it('detects removed codes even when others were added', () => {
    const draft = {
      [mesero.id]: new Set(['dashboard.view', 'customers.manage']),
      [admin.id]: new Set([...admin.featureCodes, 'catalog.products']),
    }

    const losing = rolesLosingPermissions([mesero, admin], draft)
    assert.deepEqual(
      losing.map((r) => r.id),
      [mesero.id],
    )
  })
})
