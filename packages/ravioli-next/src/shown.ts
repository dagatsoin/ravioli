/**
 * The type of what `instance.representation` is for the result of a transformation (spec/VIEWS.md, VW12, AM13): as
 * Crafter's `Free`, and a chain at a key of the root shows its rows or its number. A chain anywhere else, and a list
 * whose row holds a reference, have an error type. Types only.
 */
import type { Free, List } from '@warfog/crafter'
import type { ViewMark } from '@warfog/projections'

/** How deep a type is looked into: a result, or a row, of a recursive model ends here. */
type Below8 = [never, 0, 1, 2, 3, 4, 5, 6, 7]
type Leaf = string | number | boolean | null | undefined | Date | ((...args: any[]) => any)

/** VW1, M7: the type of a chain that is not at a key of the root. */
export interface ViewBelowTheRoot { readonly 'a view stands at a key of the root of the representation': never }
/** VW12, M1: the type of a list whose rows hold a reference. */
export interface ViewRowHoldsAReference { readonly 'add a map: a row of a view cannot hold a reference': never }

type HasChain<T, D extends number> =
  [D] extends [never] ? false
  : 0 extends 1 & T ? false
  : T extends ViewMark<any, any> ? true
  : T extends Leaf ? false
  : T extends ReadonlyArray<infer U> ? HasChain<U, Below8[D]>
  : T extends ReadonlyMap<any, infer U> ? HasChain<U, Below8[D]>
  : T extends ReadonlySet<any> ? false
  : T extends object ? (true extends { [K in keyof T]-?: HasChain<T[K], Below8[D]> }[keyof T] ? true : false)
  : false

/** Does a row hold `{ $ref }`? */
type HoldsRef<T, D extends number> =
  [D] extends [never] ? false
  : 0 extends 1 & T ? false
  : T extends Leaf ? false
  : T extends { readonly $ref: string } ? true
  : T extends ReadonlyArray<infer U> ? HoldsRef<U, Below8[D]>
  : T extends object ? (true extends { [K in keyof T]-?: HoldsRef<T[K], Below8[D]> }[keyof T] ? true : false)
  : false

/** A date of the copy of an item is `{ $custom: 'Date', state }`: the representation holds it as a date. */
type Dated<T, D extends number> =
  [D] extends [never] ? T
  : 0 extends 1 & T ? T
  : T extends Leaf ? T
  : T extends { readonly $custom: 'Date'; readonly state: number } ? Date
  : T extends ReadonlyArray<infer U> ? ReadonlyArray<Dated<U, Below8[D]>>
  : T extends object ? { [K in keyof T]: Dated<T[K], Below8[D]> }
  : T

type Below<T> =
  T extends ViewMark<any, any> ? ViewBelowTheRoot
  : true extends HasChain<T, 8> ? (
    T extends ReadonlyArray<infer U> ? List<Below<U>>
    : T extends Map<infer K, infer U> ? Map<K, Below<U>>
    : { readonly [K in keyof T as K extends `$${string}` ? never : K]: Below<T[K]> }
  )
  : Free<T>

type AtKey<V> =
  V extends ViewMark<infer Row, infer End> ? (
    End extends 'number' ? number
    : true extends HoldsRef<Row, 8> ? ViewRowHoldsAReference
    : List<Free<Dated<Row, 8>>>
  )
  : Below<V>

type AtRoot<R> = R extends object ? { readonly [K in keyof R as K extends `$${string}` ? never : K]: AtKey<R[K]> } : never

/** A result that holds no chain is typed as before the views, by `Free`. */
export type Shown<R> = true extends HasChain<R, 8> ? AtRoot<R> : Free<R>
