/**
 * `create` and the input of `createContainer` report a value of the wrong runtime type as `INVALID_VALUE`
 * (spec/API.md section 9, the table of codes: "`INVALID_VALUE`: wrong runtime type, `undefined`, `null` in a
 * non-nullable field, ..."; "`SCHEMA_ERROR`: invalid declaration (...), missing default"). The reconciliation of an
 * entry already does so (reconcile.test.ts 41). Public API only.
 *
 * RED until `build.ts` (`buildSlot`) answers `INVALID_VALUE`, not `SCHEMA_ERROR`, to a primitive of the wrong type.
 * The missing required key stays `SCHEMA_ERROR` (pins, green from the start).
 */
import { createContainer, list, map, model, num, str } from '../../src'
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
