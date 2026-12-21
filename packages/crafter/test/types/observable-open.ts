/**
 * Type tests of observable() (Q1, Q5, Q6 of Daniel): the TypeScript type is inferred from the value; an added key must
 * be declared optional in the type parameter (`observable<{ a: number; k?: string }>(...)`), as with MobX.
 * Public API assumed: `observable, update, autorun, reaction, computed, untracked, keys` from `../../src`.
 * Red until they exist. Every `@ts-expect-error` has a positive control of the same form just above it.
 */
import {
  autorun, computed, CrafterDate, createObservableContainer, destroy, keys, observable, ObservableContainer, Observed,
  reaction, remove, resetShared, sharedContainer, tracker, Tracker, untracked, update,
} from '../../src'
import { Equal, Expect } from './helpers'

// ---- inference from the value ---------------------------------------------------------------------------------
const o = observable({ n: 1, s: 'a', b: true, child: { x: 1, deep: { y: 'z' } }, xs: [1, 2], names: ['a'], m: new Map([['a', 1]]), set: new Set(['x']) })
export type NIsNumber = Expect<Equal<typeof o.n, number>>
export type SIsString = Expect<Equal<typeof o.s, string>>
export type BIsBoolean = Expect<Equal<typeof o.b, boolean>>
export type ChildX = Expect<Equal<typeof o.child.x, number>>
export type DeepY = Expect<Equal<typeof o.child.deep.y, string>>
export type ListLength = Expect<Equal<typeof o.xs.length, number>>
export type ListAt = Expect<Equal<ReturnType<typeof o.xs.at>, number | undefined>>
export type ListToArray = Expect<Equal<ReturnType<typeof o.xs.toArray>, number[]>>
export type MapGet = Expect<Equal<ReturnType<typeof o.m.get>, number | undefined>>
export type SetHas = Expect<Equal<ReturnType<typeof o.set.has>, boolean>>

update(() => { o.n = 2 }) // control
update(() => { o.child.x = 2 }) // control
update(() => { o.xs.push(3) }) // control
update(() => { o.m.set('b', 2) }) // control
update(() => { o.set.add('y') }) // control
// @ts-expect-error: a number field takes no string
update(() => { o.n = 'x' })
// @ts-expect-error: a nested number field takes no string
update(() => { o.child.x = 'x' })
// @ts-expect-error: a list of numbers takes no string
update(() => { o.xs.push('x') })
// @ts-expect-error: a Map of numbers takes no string
update(() => { o.m.set('b', 'x') })
// @ts-expect-error: a Set of strings takes no number
update(() => { o.set.add(1) })

// ---- a key absent from the inferred type does not compile ------------------------------------------------------
void o.n // control
// @ts-expect-error: `nope` is not a key of the inferred type
void o.nope
// @ts-expect-error: a key cannot be added to the inferred type
update(() => { o.nope = 1 })

// ---- the optional declaration admits an added key ----------------------------------------------------------------
const d = observable<{ a: number; k?: string }>({ a: 1 })
export type AIsNumber = Expect<Equal<typeof d.a, number>>
export type KIsOptionalString = Expect<Equal<typeof d.k, string | undefined>>
update(() => { d.k = 'x' }) // control
update(() => { remove(d, 'k') }) // control
// @ts-expect-error: the declared type of k is string
update(() => { d.k = 1 })
// @ts-expect-error: a key not in the declared type
update(() => { d.other = 'x' })
// @ts-expect-error: a required key is not removable
update(() => { remove(d, 'a') })

// ---- the declared form of a pending field -------------------------------------------------------------------------
const p = observable<{ v: number | null; xs: number[]; m: Map<string, string> }>({ v: null, xs: [], m: new Map() })
export type PendingNullable = Expect<Equal<typeof p.v, number | null>>
export type PendingListItem = Expect<Equal<ReturnType<typeof p.xs.toArray>, number[]>>
update(() => { p.v = 5; p.v = null; p.xs.push(1); p.m.set('a', 'x') }) // control
// @ts-expect-error: v is number | null, not a string
update(() => { p.v = 'x' })
// @ts-expect-error: the declared items are numbers
update(() => { p.xs.push('x') })
// @ts-expect-error: the declared values are strings
update(() => { p.m.set('a', 1) })

// ---- the inferred type of a value that inference cannot see stays what the value says ----------------------------
const q = observable({ v: null })
export type NullFieldIsNull = Expect<Equal<typeof q.v, null>>
// @ts-expect-error: without a declaration, a field created as null is typed null (declare `number | null`)
update(() => { q.v = 5 })

// ---- keys(obj) --------------------------------------------------------------------------------------------------
export const ks: string[] = keys(o) // control
export type KeysAreStrings = Expect<Equal<ReturnType<typeof keys>, string[]>>
// @ts-expect-error: keys() takes an observable, not a number
keys(3)

// ---- the MobX names ----------------------------------------------------------------------------------------------
const add = update((k: number, label: string) => k + label.length)
export type ActionKeepsSignature = Expect<Equal<typeof add, (k: number, label: string) => number>>
// @ts-expect-error: the wrapped function keeps its parameter types
add('x', 'y')
const cc = computed(() => o.n * 2)
export type ComputedGet = Expect<Equal<ReturnType<typeof cc.get>, number>>
export type AutorunDisposer = Expect<Equal<ReturnType<typeof autorun>, () => void>>
export const u: string = untracked(() => 'a') // control
// @ts-expect-error: untracked gives back what its function gives, a string is not a number
export const u2: number = untracked(() => 'a')
export type ReactionDisposer = Expect<Equal<ReturnType<typeof reaction>, () => void>>
reaction(() => o.s, v => { const s: string = v; void s }) // control: the effect gets the expression's type
// @ts-expect-error: the effect gets a string, not a number
reaction(() => o.s, (v: number) => { void v })
reaction(() => o.s, (v, previous) => { const s: string = v; const t: string = previous; void s; void t }) // control: (value, previous)
// @ts-expect-error: the previous value is a string too, not a number
reaction(() => o.s, (v: string, previous: number) => { void v; void previous })

// ---- choice 57: dates, tracker, remove, destroy, containers -------------------------------------------------------
const dated = observable({ d: new Date(0) })
export type DateFieldIsCrafterDate = Expect<Equal<typeof dated.d, CrafterDate>>
export type ObservedDate = Expect<Equal<Observed<{ d: Date }>['d'], CrafterDate>>

const trk = tracker(() => {}) // control
export type TrackerType = Expect<Equal<typeof trk, Tracker>>
export type TrackerMembers = Expect<Equal<keyof Tracker, 'track' | 'dispose'>>
const tracked = trk.track(() => 1)
export type TrackReturnsFn = Expect<Equal<typeof tracked, number>>
const trackedText = trk.track(() => 'a')
export type TrackReturnsText = Expect<Equal<typeof trackedText, string>>
export type DisposeReturnsVoid = Expect<Equal<ReturnType<Tracker['dispose']>, void>>
// @ts-expect-error: onInvalidate takes no argument
tracker((x: number) => { void x })
// @ts-expect-error: a tracker needs its onInvalidate
tracker()

export type RemoveReturnsBoolean = Expect<Equal<ReturnType<typeof remove>, boolean>>
update(() => { remove(d, 'k') }) // control: an optional key
// @ts-expect-error: remove takes the optional keys only (a is required)
update(() => { remove(d, 'a') })
// @ts-expect-error: remove takes a key the type declares (nope is not one)
update(() => { remove(d, 'nope') })

export type DestroyReturnsVoid = Expect<Equal<ReturnType<typeof destroy>, void>>
update(() => { destroy(o) }) // control
// @ts-expect-error: destroy takes an object
update(() => { destroy(5) })

export type SharedIsObservableContainer = Expect<Equal<ReturnType<typeof sharedContainer>, ObservableContainer>>
export type ResetReturnsContainer = Expect<Equal<ReturnType<typeof resetShared>, ObservableContainer>>
export type CreateReturnsContainer = Expect<Equal<ReturnType<typeof createObservableContainer>, ObservableContainer>>
export type RootAtIsObjectOrUndefined = Expect<Equal<ReturnType<ObservableContainer['root']['at']>, object | undefined>>
resetShared({ origin: 'x', inverse: true }) // control
// @ts-expect-error: the options of a container made by observable() take no input
resetShared({ input: {} })
observable({ n: 1 }) // control
// @ts-expect-error: observable() takes an object, not a number
observable(5)
