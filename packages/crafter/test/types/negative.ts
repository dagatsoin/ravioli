/**
 * Negative type tests. Every `@ts-expect-error` has a positive control of the same shape just above it:
 * when the core module is missing, `@ts-expect-error` would pass on a failing import, but the control (and
 * the import itself) fails, so the file cannot go green by emptiness.
 */
import { custom, frozen, list, reference, set, str, num, bool } from '../../src'
import { Address, Decimal, I, Plain, S, U } from './schema'

declare const u: U
declare const s: S

// ---- null into a non-nullable field; undefined anywhere -------------------------------------------------
u.name = 'ok' // control
u.home = null // control: a nullable field takes null
u.maybeBest = null // control: a nullify reference takes null
// @ts-expect-error null is not a string
u.name = null
// @ts-expect-error a plain reference is never null
u.best = null
// @ts-expect-error undefined is not a string
u.name = undefined
// @ts-expect-error undefined is not null: a nullable field is `T | null`, never undefined
u.home = undefined
// @ts-expect-error a number field does not take a string
u.age = 'x'

export const okSnapshotName: string = s.name // control
export const okSnapshotHome: S['home'] = null // control
// @ts-expect-error undefined in a Snapshot
export const badSnapshotName: S['name'] = undefined
// @ts-expect-error undefined in a nullable Snapshot
export const badSnapshotHome: S['home'] = undefined

export const okInput: I = { name: 'n', age: 1, active: true, address: { street: 's' }, price: { $custom: 'Decimal', etat: { value: '1' } }, best: { $ref: 'x' } } // control
// @ts-expect-error undefined in an Input (a required key)
export const badInputUndefined: I = { name: undefined, age: 1, active: true, address: { street: 's' }, price: { $custom: 'Decimal', etat: { value: '1' } }, best: { $ref: 'x' } }
// @ts-expect-error a required key is missing from the Input
export const badInputMissing: I = { age: 1, active: true, address: { street: 's' }, price: { $custom: 'Decimal', etat: { value: '1' } }, best: { $ref: 'x' } }
// @ts-expect-error an opaque field is not part of the Input
export const badInputOpaque: I = { ...okInput, sock: { fd: 1 } }

// ---- an object in a set ------------------------------------------------------------------------------
export const okSetStr = set(str) // control
export const okSetNum = set(num) // control
export const okSetBool = set(bool) // control
// @ts-expect-error a model is not a primitive
export const badSetModel = set(Address)
// @ts-expect-error a frozen JSON value is not a primitive either
export const badSetFrozen = set(frozen({ a: 1 }))
u.levels.add(1) // control
// @ts-expect-error a string in a Set<number>
u.levels.add('one')

// ---- a write into a frozen value ------------------------------------------------------------------------
export const okRead: string = u.cfg.theme // control: reading is fine
export const okReplace = (): void => { u.cfg = { theme: 'dark', sizes: [] } } // control: replacing is fine
// @ts-expect-error the content of a frozen value is readonly
u.cfg.theme = 'dark'
// @ts-expect-error nor can an array inside it be pushed to
u.cfg.sizes.push(3)

// ---- a reference to a non identified type --------------------------------------------------------------
export const okRef = reference(Address) // control
export const okRefNullify = reference(Address, { onDelete: 'nullify' }) // control
// @ts-expect-error a primitive is not identified
export const badRefPrimitive = reference(str)
// @ts-expect-error a list is not identified
export const badRefList = reference(list(Address))
// @ts-expect-error a frozen value is not identified
export const badRefFrozen = reference(frozen({ a: 1 }))

// ---- custom needs hydrate ------------------------------------------------------------------------------
export const okCustom = custom('Decimal', Decimal) // control
// @ts-expect-error a class without `hydrate` is not a custom class
export const badCustom = custom('Plain', Plain)

// ---- collection element types --------------------------------------------------------------------------
u.tags.push('a') // control
// @ts-expect-error a number in a list of strings
u.tags.push(1)
u.scores.set('k', 1) // control
// @ts-expect-error a string in a map of numbers
u.scores.set('k', 'x')
