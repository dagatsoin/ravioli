/**
 * Schema constructors: typed by construction (see types.ts), compiled to `shape()` fields (see shape.ts).
 * This file is a layer above the engine: it reads and writes no descriptor, only `Field`s.
 * A model type IS the shape; any other type is an object holding its `Field` in `$f` (a thunk when it is lazy).
 */
import { CrafterError } from './schema'
import { CrafterDate } from './date'
import { assertPlain, BOOL, DATE, EXTERN, Field, FieldSpec, JSON_SLOT, LIST, LOCAL, MAP, NODE, NUM, REF, SET, shape, STR } from './shape'
import {
  AnyType, CustomObject, DeepReadonly, IdentifiedType, Json, List, ModelType, PrimitiveType, Props, Ref, StateOf, Type,
} from './types'

const typed = <T>(f: Field): T => ({ $f: f }) as unknown as T

/** The field of a type: its own, or a NODE of it when it is a model. */
const fieldOf = (t: any): Field => (t.$f !== undefined ? t.$f : { slot: NODE, shape: t })

/** A field transformed over its spec, staying lazy when it is lazy. */
const lift = (t: any, fn: (s: FieldSpec) => FieldSpec): Field => {
  const f = fieldOf(t)
  return typeof f === 'function' ? () => fn(f()) : fn(f)
}

/** How a collection holds an item whose spec is `s`: a node, or the slot kind (the seal refuses what is not primitive). */
const itemOf = (s: FieldSpec): Pick<FieldSpec, 'shape' | 'item'> =>
  s.slot === NODE && !s.nullable ? { shape: s.shape } : { item: s.nullable ? 0 : s.slot }

export const str = typed<Type<string, string, string>>({ slot: STR })
export const num = typed<Type<number, number, number>>({ slot: NUM })
export const bool = typed<Type<boolean, boolean, boolean>>({ slot: BOOL })

export function model<N extends string, P extends Props>(name: N, props: P): ModelType<N, P> {
  assertPlain(props, 'the props of a model')
  const fields: Record<string, Field> = {}
  for (const k of Object.keys(props)) {
    // defined, not assigned: `fields.__proto__ = x` would set a prototype, and shape() would never see the name
    Object.defineProperty(fields, k, { value: fieldOf(props[k]), enumerable: true, configurable: true, writable: true })
  }
  return shape(name, fields) as unknown as ModelType<N, P>
}

export function list<T extends AnyType>(item: T): Type<List<T['$value']>, T['$snapshot'][], T['$input'][], true> {
  return typed(lift(item, s => ({ slot: LIST, ...itemOf(s) })))
}

/** A date: immutable, compared by its time, replaced and never modified (choice 56). A leaf of a model field. */
export const date = typed<Type<CrafterDate, { $custom: 'Date'; state: number }, Date | CrafterDate | { $custom: 'Date'; state: number }>>({ slot: DATE })

export function map<T extends AnyType>(
  item: T,
  options?: { key?: 'string' },
): Type<Map<string, T['$value']>, Record<string, T['$snapshot']>, Record<string, T['$input']>, true>
export function map<T extends AnyType>(
  item: T,
  options: { key: 'number' },
): Type<Map<number, T['$value']>, Record<number, T['$snapshot']>, Record<number, T['$input']>, true>
export function map(item: any, options?: { key?: string }): any {
  // any kind of key but the two known ones is kept as an invalid number: the seal refuses it (SCHEMA_ERROR)
  const k = options?.key
  const key = k === undefined || k === 'string' ? STR : k === 'number' ? NUM : 0
  return typed(lift(item, s => ({ slot: MAP, ...itemOf(s), key })))
}

export function set<P extends PrimitiveType>(item: P): Type<Set<P['$value']>, P['$value'][], P['$value'][], true> {
  const f = fieldOf(item)
  const s = typeof f === 'function' ? f() : f
  if ((s.slot !== STR && s.slot !== NUM && s.slot !== BOOL) || s.nullable) {
    throw new CrafterError('SCHEMA_ERROR', 'a set only holds str, num or bool')
  }
  return typed({ slot: SET, item: s.slot })
}

export function nullable<T extends AnyType>(
  t: T,
): Type<T['$value'] | null, T['$snapshot'] | null, [T['$input']] extends [never] ? never : T['$input'] | null, true> {
  return typed(lift(t, s => ({ ...s, nullable: true })))
}

export function lazy<T extends AnyType>(fn: () => T): T {
  return typed<T>(() => {
    const f = fieldOf(fn())
    return typeof f === 'function' ? f() : f
  })
}

export function frozen<T extends Json>(
  initial: T,
  options?: { compare?: 'reference' | 'content' },
): Type<DeepReadonly<T>, T, T, true> {
  return typed({ slot: JSON_SLOT, init: initial, eqContent: options?.compare === 'content' })
}

export function opaque<N extends string, T>(
  name: N,
  create?: () => T,
): Type<T, null extends T ? { $opaque: N } | null : { $opaque: N }, never, true> {
  return typed({ slot: LOCAL, name, create })
}

export function custom<N extends string, C extends CustomObject<StateOf<C>>>(
  name: N,
  cls: new (...args: any[]) => C,
  options?: { create?: () => C },
): Type<C, { $custom: N; state: StateOf<C> }, { $custom: N; state: StateOf<C> }> {
  return typed({ slot: EXTERN, name, cls, create: options?.create })
}

export function reference<T extends IdentifiedType<any, any, any>>(
  target: T,
): Type<Ref<T['$value']>, { $ref: string }, { $ref: string }>
export function reference<T extends IdentifiedType<any, any, any>>(
  target: T,
  options: { onDelete: 'nullify' },
): Type<Ref<T['$value']> | null, { $ref: string } | null, { $ref: string } | null, true>
export function reference(target: any, options?: any): any {
  const nullify = options?.onDelete === 'nullify'
  return typed(lift(target, s => ({ slot: REF, shape: s.shape, nullable: nullify, nullify })))
}
