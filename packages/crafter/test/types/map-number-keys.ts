/**
 * Type tests of the maps with number keys (spec/API.md choice 56, section 2 "Types"). Red until `map` takes the option.
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { InputOf, Instance, map, model, SnapshotOf, str } from '../../src'
import { Equal, Expect } from './helpers'

const Todo = model('Todo', { title: str })
const N = model('N', {
  m: map(str, { key: 'number' }),
  byId: map(Todo, { key: 'number' }),
  t: map(str),
  s: map(str, { key: 'string' }),
})

export type NumberKeyTyping = [
  // Value
  Expect<Equal<Instance<typeof N>['m'], Map<number, string>>>,
  Expect<Equal<Instance<typeof N>['byId'], Map<number, Instance<typeof Todo>>>>,
  // Snapshot
  Expect<Equal<SnapshotOf<typeof N>['m'], Record<number, string>>>,
  Expect<Equal<SnapshotOf<typeof N>['byId'], Record<number, SnapshotOf<typeof Todo>>>>,
  // Input
  Expect<Equal<NonNullable<InputOf<typeof N>['m']>, Record<number, string>>>,
  Expect<Equal<NonNullable<InputOf<typeof N>['byId']>, Record<number, InputOf<typeof Todo>>>>,
  // the default and the explicit 'string' stay texts
  Expect<Equal<Instance<typeof N>['t'], Map<string, string>>>,
  Expect<Equal<Instance<typeof N>['s'], Map<string, string>>>,
  Expect<Equal<SnapshotOf<typeof N>['s'], Record<string, string>>>,
]

declare const n: Instance<typeof N>
n.m.set(1, 'a') // control
n.t.set('a', 'b') // control
export const got: string | undefined = n.m.get(1)
// @ts-expect-error a number map takes number keys
n.m.set('a', 'v')
// @ts-expect-error a text map takes text keys
n.t.set(1, 'v')

export const okKeyString = map(str, { key: 'string' }) // control
export const okKeyNumber = map(str, { key: 'number' }) // control
// @ts-expect-error the key of a map is 'string' or 'number'
export const badKey = map(str, { key: 'boolean' })
