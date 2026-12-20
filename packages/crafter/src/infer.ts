/**
 * Layout of `observable()` (choice 57): the descriptor (RT) of a value is deduced from the value, one canonical model
 * descriptor per signature for the whole process (so one node class per signature, shared by every container), and the
 * value is copied once into a normalised input that the engine builds from. The same descriptors are deduced from a
 * wire form (hydration, `add` of a top-level object of a replica).
 */
import { CrafterError, RT } from './schema'
import { CrafterDate, dateOf } from './date'
import { ModelNode } from './nodes'

const PSTR: RT = { kind: 'str' }
const PNUM: RT = { kind: 'num' }
const PBOOL: RT = { kind: 'bool' }
const PDATE: RT = { kind: 'date' }

/** The item type of the list of top-level objects: any layout (the node class is the one of the object). */
export const DYN: RT = { kind: 'model', name: '$any', props: {}, keys: [], $identified: true, $sealed: true, dyn: true }
/** The type of the hidden root model: one field, the list of the top-level objects. */
export const ROOT_PROP = 'objs'
export const ROOT_T: RT = {
  kind: 'model', name: '$root', props: { [ROOT_PROP]: { kind: 'list', item: DYN, num: false } }, keys: [ROOT_PROP], $identified: true, $sealed: true,
}

const SIGS = new Map<string, RT>()
const sigs = new WeakMap<RT, string>()

const invalid = (m: string): never => {
  throw new CrafterError('INVALID_VALUE', m)
}
const badWire = (m: string): never => {
  throw new CrafterError('BAD_PATCH', m)
}

export function sigOf(r: RT): string {
  switch (r.kind) {
    case 'str': return 's'
    case 'num': return 'n'
    case 'bool': return 'b'
    case 'date': return 'd'
    case 'model': return r.name
    case 'list': return '[' + sigOf(r.item) + ']'
    case 'map': return (r.num ? 'M#{' : 'M{') + sigOf(r.item) + '}'
    case 'set': return 'S' + sigOf(r.item)
    default: return invalid('unsupported layout')
  }
}

function modelOf(names: string[], props: Record<string, RT>): RT {
  const parts: string[] = []
  for (const k of names) parts.push(JSON.stringify(k) + ':' + sigOf(props[k]))
  const sig = '{' + parts.join(',') + '}'
  let rt = SIGS.get(sig)
  if (!rt) {
    rt = { kind: 'model', name: sig, props, keys: names, $identified: true, $sealed: true }
    SIGS.set(sig, rt)
  }
  return rt
}

const isPlain = (o: object): boolean => {
  const p = Object.getPrototypeOf(o)
  return p === Object.prototype || p === null
}

export interface Norm { rt: RT; v: any }

const primOf = (x: unknown): RT | null =>
  typeof x === 'string' ? PSTR : typeof x === 'number' && Number.isFinite(x) ? PNUM : typeof x === 'boolean' ? PBOOL : null

/** The value of a plain object, copied once (a getter is read once), with its layout. `mine`: the container of the objects it may hold. */
export function normObject(o: any, mine: unknown): Norm {
  const names: string[] = []
  const props: Record<string, RT> = {}
  const copy: any = {}
  for (const k of Object.keys(o)) {
    if (k[0] === '$' || k === '__proto__') invalid(`"${k}" is not a valid key`)
    const x = o[k]
    if (x === undefined) continue
    const f = normField(x, mine)
    names.push(k)
    props[k] = f.rt
    copy[k] = f.v
  }
  return { rt: modelOf(names, props), v: copy }
}

function normItem(x: unknown, mine: unknown): Norm {
  if (x === null || x === undefined || x instanceof Date || x instanceof CrafterDate || x instanceof ModelNode) return invalid('invalid collection item')
  const p = primOf(x)
  if (p !== null) return { rt: p, v: x }
  if (typeof x === 'object' && !Array.isArray(x) && isPlain(x as object)) return normObject(x, mine)
  return invalid('invalid collection item')
}

function normField(x: any, mine: unknown): Norm {
  const p = primOf(x)
  if (p !== null) return { rt: p, v: x }
  if (x === null || typeof x !== 'object') return invalid('a value that an observable cannot hold')
  if (x instanceof ModelNode) {
    if (x.$c !== mine) throw new CrafterError('CROSS_CONTAINER_MOVE', 'an object of another container')
    x.$check()
    return { rt: x.$t, v: x }
  }
  if (x instanceof Date || x instanceof CrafterDate) {
    const d = dateOf(x)
    if (d === null) return invalid('an invalid date')
    return { rt: PDATE, v: d }
  }
  if (Array.isArray(x)) {
    if (x.length === 0) return invalid('an empty collection has no type yet')
    const out: any[] = []
    let item: RT | null = null
    for (const e of x) {
      const n = normItem(e, mine)
      if (item === null) item = n.rt
      else if (item !== n.rt && sigOf(item) !== sigOf(n.rt)) invalid('the items of a list are of one kind')
      out.push(n.v)
    }
    return { rt: { kind: 'list', item: item!, num: false }, v: out }
  }
  if (x instanceof Map) {
    if (x.size === 0) return invalid('an empty collection has no type yet')
    const rec: any = Object.create(null)
    let item: RT | null = null
    let num: boolean | null = null
    for (const [k, e] of x) {
      const isNum = typeof k === 'number' && Number.isFinite(k)
      if (!isNum && typeof k !== 'string') invalid('the keys of a map are strings or numbers')
      if (num === null) num = isNum
      else if (num !== isNum) invalid('the keys of a map are of one kind')
      const n = normItem(e, mine)
      if (item === null) item = n.rt
      else if (item !== n.rt && sigOf(item) !== sigOf(n.rt)) invalid('the values of a map are of one kind')
      rec[String(k)] = n.v
    }
    return { rt: { kind: 'map', item: item!, num: num === true }, v: rec }
  }
  if (x instanceof Set) {
    if (x.size === 0) return invalid('an empty collection has no type yet')
    const out: any[] = []
    let item: RT | null = null
    for (const e of x) {
      const q = primOf(e)
      if (q === null) invalid('a set holds primitives')
      if (item === null) item = q
      else if (item !== q) invalid('the members of a set are of one kind')
      out.push(e)
    }
    return { rt: { kind: 'set', item: item!, num: false }, v: out }
  }
  if (isPlain(x)) return normObject(x, mine)
  return invalid('a value that an observable cannot hold')
}

/** The entry of `observable(value)`: `value` is a plain object. */
export function normalize(value: unknown, mine: unknown): Norm {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || !isPlain(value)) invalid('observable() takes a plain object')
  return normObject(value, mine)
}

// ---- from a wire form --------------------------------------------------------------------------------

function itemOfWire(x: any): RT {
  const p = primOf(x)
  if (p !== null) return p
  if (x !== null && typeof x === 'object' && typeof x.$id === 'string') return rtOfWire(x)
  return badWire('invalid collection item')
}

function fieldOfWire(x: any): RT {
  const p = primOf(x)
  if (p !== null) return p
  if (x === null || typeof x !== 'object') return badWire('a value an observable cannot hold')
  if (x.$custom === 'Date') return PDATE
  if (typeof x.$id === 'string') return rtOfWire(x)
  if (Array.isArray(x.$list)) {
    if (x.$list.length === 0) return badWire('an empty collection has no type yet')
    return { kind: 'list', item: itemOfWire(x.$list[0]?.value), num: false }
  }
  if (Array.isArray(x.$map)) {
    if (x.$map.length === 0) return badWire('an empty collection has no type yet')
    return { kind: 'map', item: itemOfWire(x.$map[0]?.value), num: x.$keys === 'number' }
  }
  if (Array.isArray(x.$set)) {
    if (x.$set.length === 0) return badWire('an empty collection has no type yet')
    return { kind: 'set', item: itemOfWire(x.$set[0]), num: false }
  }
  return badWire('a wire form an observable cannot read')
}

export function rtOfWire(w: any): RT {
  if (w === null || typeof w !== 'object' || typeof w.$id !== 'string') badWire('a model needs a string $id')
  const names: string[] = []
  const props: Record<string, RT> = {}
  for (const k of Object.keys(w)) {
    if (k[0] === '$') continue
    names.push(k)
    props[k] = fieldOfWire(w[k])
  }
  return modelOf(names, props)
}
