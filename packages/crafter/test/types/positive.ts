/** Positive type tests: Value, Snapshot and Input of every type (checked by `tsc --noEmit`). */
import { bool, Computed, Container, frozen, Instance, InputOf, List, num, Ref, SnapshotOf, str } from '../../src'
import { Equal, Expect } from './helpers'
import { A, AI, Address, AS, Decimal, I, S, Socket, U, User } from './schema'

// ---- Value -----------------------------------------------------------------------------------------
export type ValuePrimitives = [
  Expect<Equal<Instance<typeof str>, string>>,
  Expect<Equal<Instance<typeof num>, number>>,
  Expect<Equal<Instance<typeof bool>, boolean>>,
  Expect<Equal<U['name'], string>>,
  Expect<Equal<U['age'], number>>,
  Expect<Equal<U['active'], boolean>>,
]

export type ValueNested = [
  Expect<Equal<U['address'], Instance<typeof Address>>>,
  Expect<Equal<U['address']['street'], string>>,
  Expect<Equal<U['address']['zip'], string | null>>,
  Expect<Equal<U['home'], Instance<typeof Address> | null>>,
  // spelled out: a nested model is its props, nothing more
  Expect<Equal<A, { street: string; zip: string | null }>>,
]

export type ValueCollections = [
  Expect<Equal<U['tags'], List<string>>>,
  Expect<Equal<U['addrs'], List<A>>>,
  Expect<Equal<U['scores'], Map<string, number>>>,
  Expect<Equal<U['byName'], Map<string, A>>>,
  Expect<Equal<U['flags'], Set<string>>>,
  Expect<Equal<U['levels'], Set<number>>>,
]

export type ValueSpecial = [
  Expect<Equal<U['cfg']['theme'], string>>,
  Expect<Equal<U['cfg']['sizes'], readonly number[]>>,
  Expect<Equal<U['sock'], Socket>>,
  Expect<Equal<U['price'], Decimal>>,
  // a reference value carries the Ref mark of its target
  Expect<Equal<U['best'], Ref<A>>>,
  // the Ref mark, nullable with onDelete 'nullify'
  Expect<Equal<U['maybeBest'], Ref<A> | null>>,
  // the Ref mark is optional: a plain target stays assignable
  Expect<Equal<A extends U['best'] ? true : false, true>>,
]

// ---- Snapshot --------------------------------------------------------------------------------------
export type SnapshotPrimitives = [
  Expect<Equal<S['name'], string>>,
  Expect<Equal<S['age'], number>>,
  Expect<Equal<S['active'], boolean>>,
  Expect<Equal<SnapshotOf<typeof str>, string>>,
]

export type SnapshotNested = [
  Expect<Equal<S['address'], { street: string; zip: string | null }>>,
  Expect<Equal<AS, { street: string; zip: string | null }>>,
  Expect<Equal<S['home'], { street: string; zip: string | null } | null>>,
  Expect<Equal<S['address']['street'], string>>,
]

export type SnapshotCollections = [
  Expect<Equal<S['tags'], string[]>>,
  Expect<Equal<S['addrs'], AS[]>>,
  Expect<Equal<S['scores'], Record<string, number>>>,
  Expect<Equal<S['byName'], Record<string, AS>>>,
  Expect<Equal<S['flags'], string[]>>,
  Expect<Equal<S['levels'], number[]>>,
]

export type SnapshotSpecial = [
  Expect<Equal<S['cfg'], { theme: string; sizes: number[] }>>,
  // the opaque name is a literal type
  Expect<Equal<S['sock']['$opaque'], 'Socket'>>,
  Expect<Equal<S['sock'], { $opaque: 'Socket' }>>,
  // the custom state is inferred from `hydrate`
  Expect<Equal<S['price']['$custom'], 'Decimal'>>,
  Expect<Equal<S['price']['state'], { value: string }>>,
  // references
  Expect<Equal<S['best'], { $ref: string }>>,
  Expect<Equal<S['maybeBest'], { $ref: string } | null>>,
]

// ---- Input -----------------------------------------------------------------------------------------
// required keys only
export const minimalInput: I = {
  name: 'n',
  age: 1,
  active: true,
  address: { street: 's' },
  price: { $custom: 'Decimal', state: { value: '1' } },
  best: { $ref: 'some-id' },
}

// every optional key given
export const fullInput: I = {
  ...minimalInput,
  home: { street: 'h', zip: null },
  tags: ['a'],
  addrs: [{ street: 'x', zip: 'z' }],
  scores: { math: 1 },
  byName: { k: { street: 'y' } },
  flags: ['f'],
  levels: [1, 2],
  cfg: { theme: 'dark', sizes: [3] },
  maybeBest: null,
}

export const addressInputs: AI[] = [{ street: 'a' }, { street: 'a', zip: null }, { street: 'a', zip: 'z' }]

export type InputShape = [
  // an opaque field is built by its factory: it is not in the Input
  Expect<Equal<'sock' extends keyof I ? true : false, false>>,
  Expect<Equal<'name' extends keyof I ? true : false, true>>,
  Expect<Equal<NonNullable<I['tags']>, string[]>>,
  Expect<Equal<NonNullable<I['scores']>, Record<string, number>>>,
  Expect<Equal<I['price'], { $custom: 'Decimal'; state: { value: string } }>>,
  Expect<Equal<I['best'], { $ref: string }>>,
  Expect<Equal<InputOf<typeof User>['address'], AI>>,
  // the optional keys are really optional (and the required ones are not): `undefined` is not a value, absence is
  Expect<Equal<undefined extends I['tags'] ? true : false, true>>, // optional: the key may be absent
  Expect<Equal<undefined extends I['name'] ? true : false, false>>, // required
  Expect<Equal<undefined extends I['best'] ? true : false, false>>, // a plain reference is required
]

// ---- the container and the computed values are typed by the schema ------------------------------------------
declare const container: Container<typeof User>
export const rootName: string = container.root.name
export const containerSnapshot: S = container.getSnapshot()
export const nameLength = container.computed(() => container.root.name.length)
export const tagsLabel = container.computed(() => container.root.tags.toArray().join(','))
export type ComputedTyping = [
  Expect<Equal<typeof nameLength, Computed<number>>>,
  Expect<Equal<typeof tagsLabel, Computed<string>>>,
  Expect<Equal<ReturnType<typeof nameLength.get>, number>>,
  Expect<Equal<Container<typeof User>['root'], U>>,
]

// ---- the list API is typed by the item Value ---------------------------------------------------------
declare const u: U
export const firstAddress: A | undefined = u.addrs.at(0)
export const tagCount: number = u.tags.push('a', 'b')
export const popped: string | undefined = u.tags.pop()
export const firstTitle: string | undefined = u.addrs.at(0)?.street
u.addrs.insert(0, u.address)
u.scores.set('k', 1)
u.flags.add('x')
u.levels.add(3)
u.home = null
u.home = u.address
u.maybeBest = null
u.maybeBest = u.address
u.best = u.address

// ---- the frozen helper infers T from the initial value ------------------------------------------------
export const frozenInferred = frozen({ a: 1, b: ['x'] })
export type FrozenInferred = [
  // (a literal or a widened number would both satisfy this: only the inference itself is checked)
  Expect<Equal<Instance<typeof frozenInferred>['a'] extends number ? true : false, true>>,
  Expect<Equal<Instance<typeof frozenInferred>['b'] extends readonly string[] ? true : false, true>>,
]
