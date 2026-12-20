/**
 * Values the model refuses (spec/API.md choice 56, point 1; section 5 "Values the model refuses"). Daniel's decision
 * confirms the core as it is: `undefined` and `NaN` are never in the model, the infinities go with `NaN`, and the
 * empty value is `null` where the type allows it. Nothing changes in the code: these four tests PIN it and are
 * expected green from the start. Public API only.
 */
import { createContainer, CrafterError, frozen, list, map, model, nullable, num, set, str } from '../../src'
import { expectCode, rigOf } from './fixtures'

const M = model('M', { n: num, t: nullable(str), xs: list(num), m: map(num), s: set(num), cfg: frozen({ a: 1 }) })

const rig = (): any => rigOf(M, { n: 1, t: 'x', xs: [1, 2], m: { k: 1 }, s: [1] }, { inverse: true })

/** Runs `write` in a step: INVALID_VALUE, the state unchanged, no batch. */
function expectRefused(write: (root: any) => void): void {
  const { c, root, batches } = rig()
  const before = JSON.stringify(c.getSnapshot())
  const hydrationBefore = JSON.stringify(c.getHydration())
  expectCode(() => c.transaction(() => write(root)), 'INVALID_VALUE')
  expect(JSON.stringify(c.getSnapshot())).toBe(before)
  expect(JSON.stringify(c.getHydration())).toBe(hydrationBefore)
  expect(batches).toHaveLength(0)
}

describe('values the model refuses (choice 56, point 1)', () => {
  it('undefined is never a value: a field, a list item, a map value, a set member', () => {
    expectRefused(root => { root.n = undefined })
    expectRefused(root => { root.xs.push(undefined) })
    expectRefused(root => { root.xs.set(0, undefined) })
    expectRefused(root => { root.m.set('k', undefined) })
    expectRefused(root => { root.s.add(undefined) })
  })

  it('NaN and the infinities are refused wherever a number goes', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expectRefused(root => { root.n = bad })
      expectRefused(root => { root.xs.push(bad) })
      expectRefused(root => { root.m.set('k', bad) })
      expectRefused(root => { root.s.add(bad) })
    }
    expectRefused(root => { root.cfg = { a: NaN } })
  })

  it('in an input, a key given as undefined is an absent key; NaN is refused', () => {
    const { root } = rigOf(M, { n: 1, t: undefined })
    expect(root.t).toBeNull()
    expect(() => createContainer(M, { input: { n: undefined } as any })).toThrow(CrafterError)
    expect(() => createContainer(M, { input: { n: NaN } as any })).toThrow(CrafterError)
    expectCode(() => createContainer(M, { input: { n: 1, xs: [NaN] } as any }), 'INVALID_VALUE')
  })

  it('null is the empty value, where the type allows it', () => {
    const { c, root, batches } = rig()
    expect(root.t).toBe('x')
    c.transaction(() => { root.t = null })
    expect(root.t).toBeNull()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/t', value: null }])
    expectCode(() => c.transaction(() => { root.n = null }), 'INVALID_VALUE')
    expect(batches).toHaveLength(1)
    expect(root.n).toBe(1)
  })
})
