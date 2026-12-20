/**
 * The entry of the engine: `shape(name, fields)` (lot E1; spec/API.md, "Shape API").
 * A shape is plain data, read once. It is compiled here to the descriptors the engine reads (`RT`, unchanged), each
 * kind built from one literal with the same keys in the same order, so that the engine sees the same hidden classes
 * whatever declares the shape. The typed constructors (`str`, `model`, `list`, ...) live in `dsl.ts` on top of this file.
 */
import { CrafterError, resolve, RT } from './schema'

export const STR: number = 1
export const NUM: number = 2
export const BOOL: number = 3
export const JSON_SLOT: number = 4
export const LOCAL: number = 5
export const EXTERN: number = 6
export const REF: number = 7
export const NODE: number = 8
export const LIST: number = 9
export const MAP: number = 10
export const SET: number = 11
export const DATE: number = 12

export interface FieldSpec {
  /** One of the twelve slot kinds. */
  slot: number
  /** Any kind. */
  nullable?: boolean
  /** NODE: the child; REF: the target; LIST, MAP: the item when it is a node. */
  shape?: Shape
  /** LIST, MAP, SET of primitives: STR, NUM or BOOL. */
  item?: number
  /** MAP: the kind of the keys, STR (the default) or NUM. */
  key?: number
  /** REF: deleting the target sets the field to null (needs `nullable`). */
  nullify?: boolean
  /** JSON: net equality by content. */
  eqContent?: boolean
  /** JSON: value when the key is absent from the input. */
  init?: unknown
  /** LOCAL, EXTERN: the name written in the wire marker. */
  name?: string
  /** LOCAL, EXTERN: factory. */
  create?: () => unknown
  /** EXTERN: class checked on write. */
  cls?: new (...args: any[]) => object
}

/** A thunk is for recursion only: it is called once, by the seal. */
export type Field = FieldSpec | (() => FieldSpec)

export interface Shape { readonly name: string }

const PSTR: RT = { kind: 'str' }
const PNUM: RT = { kind: 'num' }
const PBOOL: RT = { kind: 'bool' }

const invalid = (message: string): RT => ({ kind: 'invalid', message })

const primOf = (slot: unknown): RT | undefined => (slot === STR ? PSTR : slot === NUM ? PNUM : slot === BOOL ? PBOOL : undefined)

const isShape = (s: unknown): s is RT => typeof s === 'object' && s !== null && (s as RT).kind === 'model' && (s as RT).$identified === true && Array.isArray((s as RT).keys) && typeof (s as RT).props === 'object' && (s as RT).props !== null

function baseOf(s: FieldSpec): RT {
  switch (s.slot) {
    case STR: return PSTR
    case NUM: return PNUM
    case BOOL: return PBOOL
    case JSON_SLOT: return { kind: 'frozen', initial: s.init, options: s.eqContent ? { compare: 'content' } : undefined }
    case LOCAL:
      if (typeof s.name !== 'string') return invalid('a local field needs a name string')
      if (s.create !== undefined && typeof s.create !== 'function') return invalid('create must be a function')
      return { kind: 'opaque', name: s.name, create: s.create }
    case EXTERN:
      if (typeof s.cls !== 'function') return invalid('an extern field needs cls, a class')
      if (typeof s.name !== 'string') return invalid('an extern field needs a name string')
      if (s.create !== undefined && typeof s.create !== 'function') return invalid('create must be a function')
      return { kind: 'custom', name: s.name, cls: s.cls, options: s.create ? { create: s.create } : undefined }
    case REF:
      if (!isShape(s.shape)) return invalid('a reference targets a shape')
      if (s.nullify && !s.nullable) return invalid('a nullify reference must be nullable')
      return { kind: 'reference', target: s.shape, options: s.nullify ? { onDelete: 'nullify' } : undefined }
    case NODE:
      return isShape(s.shape) ? s.shape : invalid('a node field needs a shape')
    case DATE: return { kind: 'date' }
    case LIST: case MAP: case SET: {
      if (s.slot === MAP && s.key !== undefined && s.key !== STR && s.key !== NUM) return invalid('the keys of a map are STR or NUM')
      const item = isShape(s.shape) ? s.shape : primOf(s.item) ?? invalid('collection items must be primitives or models')
      return { kind: s.slot === LIST ? 'list' : s.slot === MAP ? 'map' : 'set', item, num: s.slot === MAP && s.key === NUM }
    }
    default:
      return invalid(`unknown slot kind ${String(s.slot)}`)
  }
}

/** Compiles one FieldSpec (already copied) to the descriptor of the engine. */
function toRT(s: FieldSpec): RT {
  const base = baseOf(s)
  if (!s.nullable || base.kind === 'invalid') return base
  if (s.slot === REF && s.nullify) return base // a nullify reference is nullable by itself
  return { kind: 'nullable', inner: base }
}

/** What `shape()` keeps of a field: a copy of the spec (read once), or a thunk memoised to a `late` descriptor. */
function fieldRT(f: Field): RT {
  if (typeof f === 'function') {
    let r: RT | undefined
    return { kind: 'late', fn: () => r ?? (r = toRT({ ...f() })) }
  }
  return toRT({ ...f })
}

/** `fields` and `props` are plain objects (prototype `Object.prototype` or `null`): anything else loses fields in silence. */
export function assertPlain(o: unknown, what: string): void {
  let p: unknown
  try {
    p = typeof o === 'object' && o !== null ? Object.getPrototypeOf(o) : undefined
  } catch {
    throw new CrafterError('SCHEMA_ERROR', `${what} must be a plain object (a Proxy that cannot give its prototype is refused)`)
  }
  if (p !== Object.prototype && p !== null) {
    throw new CrafterError('SCHEMA_ERROR', `${what} must be a plain object (a literal "__proto__" key, a class instance, an array... lose fields)`)
  }
}

export function shape(name: string, fields: Record<string, Field>): Shape {
  assertPlain(fields, 'the fields of a shape')
  const keys = Object.keys(fields)
  const props: Record<string, RT> = {}
  for (const k of keys) {
    if (k.startsWith('$')) throw new CrafterError('SCHEMA_ERROR', `prop name "${k}" is reserved ($ prefix)`)
    if (k === '__proto__') throw new CrafterError('SCHEMA_ERROR', 'prop name "__proto__" is reserved')
  }
  for (const k of keys) props[k] = fieldRT(fields[k])
  return { kind: 'model', name, props, keys, $identified: true, $sealed: false } as unknown as Shape
}

/**
 * The seal: engine invariants of a shape and of every shape it reaches, checked at the first container or `create`
 * that meets it. Thunks are called here (once: they are memoised). Nothing is marked sealed when an error is raised.
 */
export function seal(t: RT): void {
  if (!isShape(t)) throw new CrafterError('SCHEMA_ERROR', 'a container or a create takes a shape (a model), nothing else')
  if (t.$sealed === true) return
  const seen = new Set<RT>()
  check(t, seen)
  for (const m of seen) if (m.kind === 'model') m.$sealed = true
}

function check(t: RT, seen: Set<RT>): void {
  t = resolve(t)
  if (t.$sealed === true || seen.has(t)) return
  seen.add(t)
  switch (t.kind) {
    case 'invalid':
      throw new CrafterError('SCHEMA_ERROR', t.message)
    case 'model':
      for (const k of t.keys as string[]) {
        const f = resolve(t.props[k])
        if (f.kind === 'custom' && f.cls.length > 0 && !f.options?.create) {
          throw new CrafterError('SCHEMA_ERROR', `custom "${k}": its class needs constructor arguments, give \`create\` or make it nullable`)
        }
        check(t.props[k], seen)
      }
      break
    case 'nullable':
      check(t.inner, seen)
      break
    case 'reference':
      if (resolve(t.target).kind !== 'model') throw new CrafterError('SCHEMA_ERROR', 'a reference targets a model')
      break
    case 'set': {
      const item = resolve(t.item)
      if (item.kind !== 'str' && item.kind !== 'num' && item.kind !== 'bool') {
        throw new CrafterError('SCHEMA_ERROR', 'a set only holds str, num or bool')
      }
      break
    }
    case 'list': case 'map': {
      const item = resolve(t.item)
      if (item.kind !== 'str' && item.kind !== 'num' && item.kind !== 'bool' && item.kind !== 'model') {
        throw new CrafterError('SCHEMA_ERROR', 'collection items must be primitives or models')
      }
      check(item, seen)
      break
    }
    case 'opaque': case 'custom': case 'frozen': case 'date':
      break
  }
}
