/** Public types of the schema family (typing by construction): Value, Snapshot, Input. */

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T

/** Base type: three phantom types and a flag telling whether the key is optional in a model Input. */
export interface Type<V, S, I, O extends boolean = false> {
  readonly $value: V
  readonly $snapshot: S
  readonly $input: I
  readonly $optional: O
}

export type AnyType = Type<any, any, any, any>

/** Type level only, never emitted. Not named `REF`: `shape.ts` exports a runtime `REF`, and the bundled ravioli-next .d.ts holds both. */
declare const REF_TARGET: unique symbol

/** The type-level mark of a reference. The function type makes it invariant in the target (under strictFunctionTypes). */
export interface RefMark<V> {
  readonly [REF_TARGET]?: (v: V) => V
}

/** The value type of a reference field: the target itself, marked. A plain target stays assignable to it. */
export type Ref<V> = V & RefMark<V>

/** A type whose instances have an identifier: what `model` returns. */
export interface IdentifiedType<V, S, I> extends Type<V, S, I, false> {
  readonly $identified: true
}

export type Instance<T extends AnyType> = T['$value']
export type SnapshotOf<T extends AnyType> = T['$snapshot']
export type InputOf<T extends AnyType> = T['$input']

export type PrimitiveType = Type<string, string, string, false> | Type<number, number, number, false> | Type<boolean, boolean, boolean, false>

export interface List<T> extends Iterable<T> {
  readonly length: number
  at(index: number): T | undefined
  indexOf(item: T): number
  toArray(): T[]
  push(...items: T[]): number
  pop(): T | undefined
  shift(): T | undefined
  unshift(...items: T[]): number
  insert(index: number, ...items: T[]): void
  splice(start: number, deleteCount?: number, ...items: T[]): T[]
  set(index: number, item: T): void
  replaceAt(index: number, item: T): T
  getById(id: string): T | undefined
  move(from: number, to: number): void
  swap(i: number, j: number): void
  reverse(): void
  sort(compare: (a: T, b: T) => number): void
  clear(): void
}

export interface CustomObject<S> {
  hydrate(state: S): void
  subscribe(listener: (state: S) => void): () => void
}

export type StateOf<C extends CustomObject<any>> = Parameters<C['hydrate']>[0]

type Flatten<T> = { [K in keyof T]: T[K] }

type OptionalKeys<P> = { [K in keyof P]: P[K] extends { $optional: true } ? K : never }[keyof P]
type InputKeys<P> = { [K in keyof P]: P[K] extends { $input: infer I } ? ([I] extends [never] ? never : K) : never }[keyof P]
type RequiredInputKeys<P> = Exclude<InputKeys<P>, OptionalKeys<P>>
type OptionalInputKeys<P> = Extract<InputKeys<P>, OptionalKeys<P>>

export type Props = { [name: string]: AnyType }

export type ModelValue<P extends Props> = { [K in keyof P]: P[K]['$value'] }
export type ModelSnapshot<P extends Props> = { [K in keyof P]: P[K]['$snapshot'] }
export type ModelInput<P extends Props> = Flatten<
  { [K in RequiredInputKeys<P>]: P[K]['$input'] } & { [K in OptionalInputKeys<P>]?: P[K]['$input'] }
>

export interface ModelType<N extends string, P extends Props>
  extends IdentifiedType<ModelValue<P>, ModelSnapshot<P>, ModelInput<P>> {
  readonly $name: N
  readonly $props: P
}
