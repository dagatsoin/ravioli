/**
 * Type tests of the Shape API (lot E1). Red until `shape` and the twelve constants (the eleven of lot E1 and `DATE`,
 * choice 56) are exported by `src`.
 * Every `@ts-expect-error` has a positive control of the same form just above it.
 */
import { BOOL, DATE, EXTERN, FieldSpec, JSON as JSON_SLOT, LIST, LOCAL, MAP, NODE, NUM, REF, SET, Shape, STR, shape } from '../../src'
import { Equal, Expect } from './helpers'

// ---- shape() returns a Shape -------------------------------------------------------------------------------
const Leaf = shape('Leaf', { name: { slot: STR } })
export type ReturnsShape = Expect<Equal<typeof Leaf, Shape>>
export type NameIsString = Expect<Equal<typeof Leaf.name, string>>

// ---- the twelve constants are numbers -------------------------------------------------------------------------
export type StrIsNumber = Expect<Equal<typeof STR, number>>
export type NumIsNumber = Expect<Equal<typeof NUM, number>>
export type BoolIsNumber = Expect<Equal<typeof BOOL, number>>
export type JsonIsNumber = Expect<Equal<typeof JSON_SLOT, number>>
export type LocalIsNumber = Expect<Equal<typeof LOCAL, number>>
export type ExternIsNumber = Expect<Equal<typeof EXTERN, number>>
export type RefIsNumber = Expect<Equal<typeof REF, number>>
export type NodeIsNumber = Expect<Equal<typeof NODE, number>>
export type ListIsNumber = Expect<Equal<typeof LIST, number>>
export type MapIsNumber = Expect<Equal<typeof MAP, number>>
export type SetIsNumber = Expect<Equal<typeof SET, number>>
export type DateIsNumber = Expect<Equal<typeof DATE, number>>

// ---- choice 56: `key` is an optional number of FieldSpec; DATE needs nothing else ------------------------------
export type KeyIsOptionalNumber = Expect<Equal<FieldSpec['key'], number | undefined>>
export const okNumberKeys: FieldSpec = { slot: MAP, item: STR, key: NUM } // control
export const okDateSpec: FieldSpec = { slot: DATE, nullable: true } // control
// @ts-expect-error: `key` is a slot number, not a text
export const badKeyText: FieldSpec = { slot: MAP, item: STR, key: 'number' }

// ---- a FieldSpec is closed: an unknown key is an error --------------------------------------------------------
export const okSpec: FieldSpec = { slot: STR, nullable: true } // control
export const okList: FieldSpec = { slot: LIST, shape: Leaf } // control
// @ts-expect-error: `colour` is not a key of FieldSpec
export const badSpec: FieldSpec = { slot: STR, colour: 'red' }
// @ts-expect-error: the same through shape()
shape('Bad', { x: { slot: STR, colour: 'red' } })
shape('Fine', { x: { slot: STR, nullable: true } }) // control

// ---- a Field is a FieldSpec or a thunk giving one -------------------------------------------------------------
shape('Thunked', { x: () => ({ slot: LIST, shape: Leaf }) }) // control
// @ts-expect-error: a thunk gives a FieldSpec, not a number
shape('BadThunk', { x: () => 3 })
// @ts-expect-error: `slot` is required
shape('NoSlot', { x: { nullable: true } })
