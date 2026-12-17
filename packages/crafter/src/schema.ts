/** Schema constructors: runtime descriptors typed by construction (see types.ts). */
import {
  AnyType, CustomObject, DeepReadonly, IdentifiedType, Json, List, ModelType, PrimitiveType, Props, StateOf, Type,
} from './types'

export type ErrorCode =
  | 'WRITE_OUTSIDE_STEP' | 'DEAD_INSTANCE' | 'INVALID_VALUE' | 'ALREADY_IN_LIST' | 'CYCLE' | 'CROSS_CONTAINER_MOVE'
  | 'REQUIRED_SLOT_VACATED' | 'DANGLING_REFERENCE' | 'STEP_DOOMED' | 'BATCH_GAP' | 'BAD_PATCH' | 'REPLICA_READ_ONLY'
  | 'SCHEMA_ERROR' | 'CUSTOM_ALREADY_ATTACHED' | 'DUPLICATE_ID'

export class CrafterError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode, message: string) {
    super(message)
    this.code = code
    Object.setPrototypeOf(this, CrafterError.prototype)
  }
}

/** Runtime descriptor behind every Type. */
export interface RT {
  kind: string
  [k: string]: any
}

const rt = <T>(d: RT): T => d as unknown as T

export const str = rt<Type<string, string, string>>({ kind: 'str' })
export const num = rt<Type<number, number, number>>({ kind: 'num' })
export const bool = rt<Type<boolean, boolean, boolean>>({ kind: 'bool' })

export function resolve(t: any): RT {
  while (t.kind === 'late') t = t.fn()
  return t
}

export function model<N extends string, P extends Props>(name: N, props: P): ModelType<N, P> {
  for (const k of Object.keys(props)) {
    if (k.startsWith('$')) throw new CrafterError('SCHEMA_ERROR', `prop name "${k}" is reserved ($ prefix)`)
  }
  return rt<ModelType<N, P>>({ kind: 'model', name, props, keys: Object.keys(props), $identified: true })
}

export function list<T extends AnyType>(item: T): Type<List<T['$value']>, T['$snapshot'][], T['$input'][], true> {
  return rt({ kind: 'list', item })
}

export function map<T extends AnyType>(
  item: T,
): Type<Map<string, T['$value']>, Record<string, T['$snapshot']>, Record<string, T['$input']>, true> {
  return rt({ kind: 'map', item })
}

export function set<P extends PrimitiveType>(item: P): Type<Set<P['$value']>, P['$value'][], P['$value'][], true> {
  const r = resolve(item)
  if (r.kind !== 'str' && r.kind !== 'num' && r.kind !== 'bool') {
    throw new CrafterError('SCHEMA_ERROR', 'a set only holds str, num or bool')
  }
  return rt({ kind: 'set', item })
}

export function nullable<T extends AnyType>(
  t: T,
): Type<T['$value'] | null, T['$snapshot'] | null, [T['$input']] extends [never] ? never : T['$input'] | null, true> {
  return rt({ kind: 'nullable', inner: t })
}

export function late<T extends AnyType>(fn: () => T): T {
  return rt<T>({ kind: 'late', fn })
}

export function frozen<T extends Json>(
  initial: T,
  options?: { compare?: 'reference' | 'content' },
): Type<DeepReadonly<T>, T, T, true> {
  return rt({ kind: 'frozen', initial, options })
}

export function opaque<N extends string, T>(
  name: N,
  create?: () => T,
): Type<T, null extends T ? { $opaque: N } | null : { $opaque: N }, never, true> {
  return rt({ kind: 'opaque', name, create })
}

export function custom<N extends string, C extends CustomObject<StateOf<C>>>(
  name: N,
  cls: new (...args: any[]) => C,
  options?: { create?: () => C },
): Type<C, { $custom: N; etat: StateOf<C> }, { $custom: N; etat: StateOf<C> }> {
  return rt({ kind: 'custom', name, cls, options })
}

export function reference<T extends IdentifiedType<any, any, any>>(
  target: T,
): Type<T['$value'], { $ref: string }, { $ref: string }>
export function reference<T extends IdentifiedType<any, any, any>>(
  target: T,
  options: { onDelete: 'nullify' },
): Type<T['$value'] | null, { $ref: string } | null, { $ref: string } | null, true>
export function reference(target: any, options?: any): any {
  return rt({ kind: 'reference', target, options })
}
