/**
 * `create` and the input of `createContainer` report a value of the wrong runtime type as `INVALID_VALUE`
 * (spec/API.md section 9, the table of codes: "`INVALID_VALUE`: wrong runtime type, `undefined`, `null` in a
 * non-nullable field, ..."; "`SCHEMA_ERROR`: invalid declaration (...), missing default"). The reconciliation of an
 * entry already does so (reconcile.test.ts 41). Public API only.
 *
 * RED until `build.ts` (`buildSlot`) answers `INVALID_VALUE`, not `SCHEMA_ERROR`, to a primitive of the wrong type.
 * The missing required key stays `SCHEMA_ERROR` (pins, green from the start).
 */
import { createContainer, custom, idOf, date, list, map, model, nullable, num, reference, set, str } from '../../src'
import { expectCode } from './fixtures'

const Item = model('Item', { label: str, qty: num })
const Shop = model('Shop', { gold: num, name: str, owner: Item, items: list(Item), tags: list(str), stock: map(num) })

const good = (): any => ({
  gold: 1,
  name: 'shop',
  owner: { label: 'o', qty: 1 },
  items: [{ label: 'a', qty: 1 }],
  tags: ['t'],
  stock: { k: 1 },
})

const build = (input: any): unknown => createContainer(Shop, { input })

describe('create reports a wrong-typed value as INVALID_VALUE (API.md section 9)', () => {
  // 1
  it('the input of reference builds', () => {
    expect(() => build(good())).not.toThrow()
  })

  // 2
  it('a string given to a number field is INVALID_VALUE', () => {
    expectCode(() => build({ ...good(), gold: 'x' }), 'INVALID_VALUE')
  })

  // 3
  it('a number given to a text field is INVALID_VALUE', () => {
    expectCode(() => build({ ...good(), name: 5 }), 'INVALID_VALUE')
  })

  // 4
  it('a wrong-typed value in a nested model field is INVALID_VALUE', () => {
    expectCode(() => build({ ...good(), owner: { label: 'o', qty: 'many' } }), 'INVALID_VALUE')
    expectCode(() => build({ ...good(), owner: 'nobody' }), 'INVALID_VALUE')
  })

  // 5
  it('a wrong-typed list item is INVALID_VALUE: a primitive item and a field of a model item', () => {
    expectCode(() => build({ ...good(), tags: ['a', 2] }), 'INVALID_VALUE')
    expectCode(() => build({ ...good(), items: [{ label: 'a', qty: 'x' }] }), 'INVALID_VALUE')
  })

  // 6
  it('a wrong-typed map value is INVALID_VALUE', () => {
    expectCode(() => build({ ...good(), stock: { k: 'x' } }), 'INVALID_VALUE')
  })

  // 7
  it('c.create of a model inside a step: a wrong-typed value is INVALID_VALUE', () => {
    const c: any = createContainer(Shop, { input: good() })
    expectCode(() => c.transaction(() => { c.create(Item, { label: 'a', qty: 'x' }) }), 'INVALID_VALUE')
  })

  // 8
  it('a missing required key without default stays SCHEMA_ERROR (pin)', () => {
    const { gold, ...noGold } = good()
    expectCode(() => build(noGold), 'SCHEMA_ERROR')
    const { owner, ...noOwner } = good()
    expectCode(() => build(noOwner), 'SCHEMA_ERROR')
    expectCode(() => build({ ...good(), owner: { label: 'o' } }), 'SCHEMA_ERROR')
  })
})

// ---------------------------------------------------------------------------------------------------------------
// Collections, references, custom and date: INVALID_VALUE at create and at reconcile (kept node, new node)
// (spec/API.md section 5 "Errors" of the assignment of an entry, ~l.1403; section 9, table of codes; l.689, l.701).
// ---------------------------------------------------------------------------------------------------------------
class Store {
  state: any = { n: 0 }
  hydrate(s: any): void { this.state = JSON.parse(JSON.stringify(s)) }
  subscribe(): () => void { return () => undefined }
}

const Box = model('Box', { n: num, name: str, d: date, tags: list(str), stock: map(num), c: custom('Store', Store) })
const Cell = model('Cell', { who: reference(Item) })
const RefHolder = model('RefHolder', { items: list(Item), cell: nullable(Cell), cells: list(Cell) })

const goodBox = (): any => ({ n: 1, name: 'b', d: new Date(1000), tags: ['t'], stock: { k: 1 }, c: { $custom: 'Store', state: { n: 0 } } })

const BoxHolder = model('BoxHolder', { box: Box, boxes: list(Box) })
const boxRig = (): any => createContainer(BoxHolder, { input: { box: goodBox(), boxes: [] } as any })

/** `field: value` in a Box given at `create`, as an entry to a kept node, and as an entry to a new node. */
function expectBoxEverywhere(field: string, value: any, code: string): void {
  const bad = { ...goodBox(), [field]: value }
  expectCode(() => createContainer(BoxHolder, { input: { box: bad, boxes: [] } as any }), code)
  const kept = boxRig()
  expectCode(() => kept.transaction(() => { kept.root.box = bad }), code)
  const fresh = boxRig()
  expectCode(() => fresh.transaction(() => { fresh.root.boxes = [bad] }), code)
  const inStep = boxRig()
  expectCode(() => inStep.transaction(() => { inStep.create(Box, bad) }), code)
}

describe('wrong-typed values: the same code at create and at reconcile (Daniel, 2026-12-20)', () => {
  // 9
  it('null in a non-nullable primitive is INVALID_VALUE', () => {
    for (const f of ['n', 'name']) expectBoxEverywhere(f, null, 'INVALID_VALUE')
  })

  // 10
  it('an explicit undefined for a required key is an absent key: SCHEMA_ERROR', () => {
    for (const f of ['n', 'name']) expectBoxEverywhere(f, undefined, 'SCHEMA_ERROR')
  })

  // 11
  it('NaN, Infinity and -Infinity in a number are INVALID_VALUE', () => {
    for (const v of [NaN, Infinity, -Infinity]) expectBoxEverywhere('n', v, 'INVALID_VALUE')
  })

  // 12
  it('list(str) given 5 is INVALID_VALUE (a CrafterError, not a TypeError) and dooms the step', () => {
    expectBoxEverywhere('tags', 5, 'INVALID_VALUE')
    const c = boxRig()
    expectCode(() => c.transaction(() => {
      try { c.root.box = { ...goodBox(), tags: 5 } } catch { /* caught, the step is doomed all the same */ }
    }), 'TRANSACTION_DOOMED')
    expectCode(() => c.transaction(() => {
      try { c.create(Box, { ...goodBox(), tags: 5 }) } catch { /* caught */ }
    }), 'TRANSACTION_DOOMED')
  })

  // 13
  it('list(str) given the string "ab" is INVALID_VALUE, not [a, b]', () => {
    expectBoxEverywhere('tags', 'ab', 'INVALID_VALUE')
  })

  // 14
  it('map(num) given 5 is INVALID_VALUE, not an empty map', () => {
    expectBoxEverywhere('stock', 5, 'INVALID_VALUE')
  })

  // 15
  it('a custom field given 5 is INVALID_VALUE', () => {
    expectBoxEverywhere('c', 5, 'INVALID_VALUE')
  })

  // 16
  it('a non-nullable date given null is INVALID_VALUE', () => {
    expectBoxEverywhere('d', null, 'INVALID_VALUE')
  })

  // 17
  it('a non-nullable reference set to null is INVALID_VALUE at create, on a new node and on a kept node', () => {
    const input = (cell: any): any => ({ items: [{ label: 'i', qty: 1 }], cell, cells: [] })
    const rig = (): any => {
      const c: any = createContainer(RefHolder, { input: input(null) })
      c.transaction(() => { c.root.cell = { who: { $ref: idOf(c.root.items.at(0)) } } })
      return c
    }
    expect(() => rig()).not.toThrow()
    expectCode(() => createContainer(RefHolder, { input: input({ who: null }) }), 'INVALID_VALUE')
    const kept = rig()
    expectCode(() => kept.transaction(() => { kept.root.cell = { who: null } }), 'INVALID_VALUE')
    const fresh = rig()
    expectCode(() => fresh.transaction(() => { fresh.root.cells = [{ who: null }] }), 'INVALID_VALUE')
    const inStep = rig()
    expectCode(() => inStep.transaction(() => { inStep.create(Cell, { who: null }) }), 'INVALID_VALUE')
  })

  // 19
  it('null given to a custom field is INVALID_VALUE', () => {
    expectBoxEverywhere('c', null, 'INVALID_VALUE')
  })

  // 20
  it('a native Map or an array given to a map is INVALID_VALUE', () => {
    expectBoxEverywhere('stock', new Map([['k', 1]]), 'INVALID_VALUE')
    expectBoxEverywhere('stock', [1], 'INVALID_VALUE')
  })

  // 21
  it('a typed array given to a list is INVALID_VALUE', () => {
    expectBoxEverywhere('tags', new Uint8Array(2), 'INVALID_VALUE')
  })

  // 22
  it('a native Set given to a set field is INVALID_VALUE', () => {
    const SetBox = model('SetBox', { labels: set(str) })
    const SetHolder = model('SetHolder', { box: SetBox, boxes: list(SetBox) })
    const mk = (): any => createContainer(SetHolder, { input: { box: { labels: ['a'] }, boxes: [] } as any })
    expect(() => mk()).not.toThrow()
    const bad = { labels: new Set(['a']) }
    expectCode(() => createContainer(SetHolder, { input: { box: bad, boxes: [] } as any }), 'INVALID_VALUE')
    const kept = mk()
    expectCode(() => kept.transaction(() => { kept.root.box = bad }), 'INVALID_VALUE')
    const fresh = mk()
    expectCode(() => fresh.transaction(() => { fresh.root.boxes = [bad] }), 'INVALID_VALUE')
  })

  // 18
  it('nullable(date) still takes null, at create and by assignment (pin)', () => {
    const Crate = model('Crate', { when: nullable(date) })
    const c: any = createContainer(Crate, { input: { when: null } as any })
    expect(c.root.when).toBe(null)
    c.transaction(() => { c.root.when = new Date(5) })
    c.transaction(() => { c.root.when = null })
    expect(c.root.when).toBe(null)
  })
})
