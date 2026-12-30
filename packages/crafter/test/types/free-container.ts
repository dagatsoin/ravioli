/**
 * Type test 62 of choice 68 (lot C68b; RC11, RC12, RC28): `createFreeContainer<T>()` returns `FreeOwner<T>`; `container.root`
 * is `Free<T>`: a field has its type, an array is a `List`, a `Date` a `CrafterDate`, `$id` is not a key, a name `T` lacks
 * does not compile, a key is read-only; `reconcile` takes `T` and returns `void`; `FreeContainer` has none of the members of
 * test 26; `Free`, `FreeOwner`, `FreeContainer` and `FreeContainerOptions` are exported. Checked by
 * `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control above it. Red until the lot exists.
 */
import {
  Batch, CrafterDate, createFreeContainer, Free, FreeContainer, FreeContainerOptions, FreeOwner, Hydration, List,
  ReadonlyBatch,
} from '../../src'
import { Equal, Expect } from './helpers'

interface Doc {
  n: number
  s: string
  b: boolean
  nul: null
  opt?: string
  d: Date
  tags: string[]
  rows: Array<{ v: number }>
  m: Map<string, number>
  st: Set<string>
  child: { k: number; $id?: string }
  $id?: string
}

const owner = createFreeContainer<Doc>()
export type OwnerType = Expect<Equal<typeof owner, FreeOwner<Doc>>>
export type ContainerType = Expect<Equal<typeof owner.container, FreeContainer<Doc>>>
const root = owner.container.root
export type RootType = Expect<Equal<typeof root, Free<Doc>>>

// a field has its type
export type NIsNumber = Expect<Equal<typeof root.n, number>>
export type SIsString = Expect<Equal<typeof root.s, string>>
export type BIsBoolean = Expect<Equal<typeof root.b, boolean>>
export type NulIsNull = Expect<Equal<typeof root.nul, null>>
export type ChildK = Expect<Equal<typeof root.child.k, number>>
// an optional key reads `| undefined`
export type OptIsMaybe = Expect<Equal<typeof root.opt, string | undefined>>
// an array is a List, a Date a CrafterDate, a Map a Map, a Set a Set
export type TagsIsList = Expect<Equal<typeof root.tags, List<string>>>
export type RowsIsList = Expect<Equal<typeof root.rows, List<Free<{ v: number }>>>>
export type DateIsCrafterDate = Expect<Equal<typeof root.d, CrafterDate>>
export type MapOfNumbers = Expect<Equal<typeof root.m, Map<string, number>>>
export type SetOfStrings = Expect<Equal<typeof root.st, Set<string>>>
// `$id` is not a key of Free<T>
export type NoDollarKey = Expect<Equal<keyof Free<{ $id: string; a: number }>, 'a'>>
export type NoDollarKeyInDoc = Expect<Equal<keyof typeof root.child, 'k'>>
// @ts-expect-error `$id` is not a key of Free<T>
root.$id
// a name T lacks does not compile, read
export const control: number = root.n
// @ts-expect-error a name that T lacks
root.nope
// @ts-expect-error a name that T lacks, in a nested object
root.child.nope
// every key is read-only
// @ts-expect-error a key is read-only
root.n = 2
// @ts-expect-error a key is read-only, nested
root.child.k = 2
// a List of a free object is typed as any List: its mutators compile (and throw at run time, RC12)
root.tags.push('x')
export const rowV: number | undefined = root.rows.at(0)?.v

// reconcile takes T and returns void
export const returned: void = owner.reconcile({
  n: 1, s: 's', b: true, nul: null, d: new Date(), tags: [], rows: [], m: new Map(), st: new Set(), child: { k: 1 },
})
// @ts-expect-error a name that T lacks
owner.reconcile({ n: 1, s: 's', b: true, nul: null, d: new Date(), tags: [], rows: [], m: new Map(), st: new Set(), child: { k: 1 }, nope: 1 })
// @ts-expect-error a required key is missing
owner.reconcile({ n: 1 })
// @ts-expect-error a key of the wrong type
owner.reconcile({ n: 'x', s: 's', b: true, nul: null, d: new Date(), tags: [], rows: [], m: new Map(), st: new Set(), child: { k: 1 } })
// @ts-expect-error the entry is required
owner.reconcile()

// the default T
const loose = createFreeContainer()
export type DefaultOwner = Expect<Equal<typeof loose, FreeOwner<Record<string, unknown>>>>
loose.reconcile({ anything: 1, goes: [1, 2] })

// the owner: container, reconcile, applyBatch, writeStep, and nothing else
export type OwnerKeys = Expect<Equal<keyof FreeOwner<Doc>, 'container' | 'reconcile' | 'applyBatch' | 'writeStep'>>
export const applied: void = owner.applyBatch({ id: 1, origin: 'o', patches: [] } as Batch)
// @ts-expect-error the container of an owner is read-only
owner.container = owner.container

// FreeContainer: reads, observers, no write
export type ContainerKeys = Expect<Equal<
  keyof FreeContainer<Doc>,
  'root' | 'batchId' | 'lastBatch' | 'getSnapshot' | 'getHydration' | 'subscribe' | 'autorun' | 'computed' | 'untracked' | 'tracker' | 'epoch' | 'activity'
>>
const c = owner.container
export const batchId: number = c.batchId
export const lastBatch: ReadonlyBatch | undefined = c.lastBatch
export const hydration: Hydration = c.getHydration()
export const stop: () => void = c.subscribe(b => { void b.patches })
export const stopAutorun: () => void = c.autorun(() => { void c.root.n })
export const comp: number = c.computed(() => c.root.n).get()
export const seen: number = c.untracked(() => c.root.n)
// @ts-expect-error batchId is read-only
c.batchId = 1
// @ts-expect-error root is read-only
c.root = c.root
// @ts-expect-error no transaction
c.transaction(() => 1)
// @ts-expect-error no hold
c.hold(() => 1)
// @ts-expect-error no held
c.held
// @ts-expect-error no create
c.create
// @ts-expect-error no applyBatch on the container
c.applyBatch
// @ts-expect-error no update
c.update
// @ts-expect-error no observable
c.observable
// @ts-expect-error no reconcile on the container
c.reconcile
// @ts-expect-error no hasNetChange
c.hasNetChange
// @ts-expect-error no createAtom
c.createAtom

// options
const options: FreeContainerOptions<Doc> = { origin: 'o', inverse: true, alwaysEmit: true, onError: (e: unknown) => { void e } }
export const withOptions: FreeOwner<Doc> = createFreeContainer<Doc>(options)
export const withHydration: FreeOwner<Doc> = createFreeContainer<Doc>({ hydration: { batch: 0, state: {} } })
// @ts-expect-error an option that does not exist
createFreeContainer<Doc>({ nope: true })
// @ts-expect-error an input of another shape than T
createFreeContainer<Doc>({ input: { n: 'x' } })
