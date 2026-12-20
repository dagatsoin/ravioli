/**
 * Layout of `observable()` (choice 57): the descriptor (RT) of a value is deduced from the value, one canonical model
 * descriptor per signature for the whole process (so one node class per signature, shared by every container), and the
 * value is copied once into a normalised input that the engine builds from. The same descriptors are deduced from a
 * wire form (hydration, `add` of a top-level object of a replica).
 *
 * Open shape (Q5, Q6): a field created as `null` is `PFIELD` (nullable, type pending), an empty collection has a
 * pending item type (`PEND`; an empty Map also a pending key kind). The type is then fixed per instance (open.ts).
 */
import { CrafterError, RT } from './schema'
import { CrafterDate, dateOf } from './date'
import { ModelNode, sigOfNode } from './nodes'

const PSTR: RT = { kind: 'str' }
const PNUM: RT = { kind: 'num' }
const PBOOL: RT = { kind: 'bool' }
const PDATE: RT = { kind: 'date' }

/** The type that is not known yet (the items of an empty collection, the content of a field created as `null`). */
export const PEND: RT = { kind: 'pending' }
/** A field created as `null`: nullable, its type pending. */
export const PFIELD: RT = { kind: 'nullable', inner: PEND }

/** A value that fixes a pending slot of the layout at creation: the type it was normalised with, and its copy. */
export class Typed {
  constructor(readonly rt: RT, readonly v: any) {}
}
/** Key of the copy of an object that holds its added keys (`[key, Norm][]`). */
export const XTRA = Symbol('added keys')

/** The item type of the list of top-level objects: any layout (the node class is the one of the object). */
export const DYN: RT = { kind: 'model', name: '$any', props: {}, keys: [], $identified: true, $sealed: true, dyn: true }
/** The type of the hidden root model: one field, the list of the top-level objects. */
export const ROOT_PROP = 'objs'
export const ROOT_T: RT = {
  kind: 'model', name: '$root', props: { [ROOT_PROP]: { kind: 'list', item: DYN, num: false } }, keys: [ROOT_PROP], $identified: true, $sealed: true,
}

const SIGS = new Map<string, RT>()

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
    case 'pending': return '_'
    case 'nullable': return sigOf(r.inner) + '?'
    case 'model': return r.name
    case 'list': return '[' + sigOf(r.item) + ']'
    case 'map': return (r.num ? 'M#{' : r.kpend ? 'M?{' : 'M{') + sigOf(r.item) + '}'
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
    rt = { kind: 'model', name: sig, props, keys: names, $identified: true, $sealed: true, open: true }
    SIGS.set(sig, rt)
  }
  return rt
}

const isPlain = (o: object): boolean => {
  const p = Object.getPrototypeOf(o)
  return p === Object.prototype || p === null
}

/** A name an added key may take: not `$...`, not `__proto__`, not a name `Object.prototype` defines. */
export const validKey = (k: unknown): k is string =>
  typeof k === 'string' && k[0] !== '$' && k !== '__proto__' && !(k in Object.prototype)

export interface Norm { rt: RT; v: any }

const primOf = (x: unknown): RT | null =>
  typeof x === 'string' ? PSTR : typeof x === 'number' && Number.isFinite(x) ? PNUM : typeof x === 'boolean' ? PBOOL : null

/** Is the slot of the layout pending (a field created as `null`)? */
const pendingField = (r: RT): boolean => r.kind === 'nullable' && r.inner.kind === 'pending'
/** Is the collection type of the layout still open (items or key kind pending)? */
const pendingColl = (r: RT): boolean =>
  (r.kind === 'list' || r.kind === 'map' || r.kind === 'set') && (r.item.kind === 'pending' || r.kpend === true)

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

/**
 * An object that follows the layout `L` of the first item of a collection: it has every key of `L` (a pending slot
 * of `L` takes the type of its value, for this object), and the keys `L` lacks are its added keys.
 */
function conform(L: RT, o: any, mine: unknown): any {
  const copy: any = {}
  let extra: Array<[string, Norm]> | null = null
  for (const k of Object.keys(o)) {
    if (k[0] === '$' || k === '__proto__') invalid(`"${k}" is not a valid key`)
    const x = o[k]
    if (x === undefined) continue
    const f = normField(x, mine)
    const lr = L.props[k]
    if (lr === undefined) {
      if (f.v === null) invalid('an added key never takes null')
      ;(extra ||= []).push([k, f])
      continue
    }
    if (lr === f.rt || sigOf(lr) === sigOf(f.rt)) copy[k] = f.v
    else if (pendingField(lr) || (pendingColl(lr) && lr.kind === f.rt.kind)) copy[k] = new Typed(f.rt, f.v)
    else invalid(`"${k}" is of another kind than in the first item`)
  }
  for (const k of L.keys as string[]) if (!(k in copy)) invalid(`an item lacks the key "${k}" of the first one`)
  if (extra !== null) copy[XTRA] = extra
  return copy
}

function normItem(x: unknown, mine: unknown): Norm {
  if (x === null || x === undefined || x instanceof Date || x instanceof CrafterDate || x instanceof ModelNode) return invalid('invalid collection item')
  const p = primOf(x)
  if (p !== null) return { rt: p, v: x }
  if (typeof x === 'object' && !Array.isArray(x) && isPlain(x as object)) return normObject(x, mine)
  return invalid('invalid collection item')
}

/** The items of a list or the values of a map: the first gives the layout, the others follow it. */
function normItems(it: Iterable<unknown>, mine: unknown, out: any[]): RT {
  let first: Norm | null = null
  for (const e of it) {
    if (first === null) {
      first = normItem(e, mine)
      out.push(first.v)
      continue
    }
    if (first.rt.kind === 'model') {
      if (e === null || typeof e !== 'object' || Array.isArray(e) || e instanceof Date || e instanceof CrafterDate || e instanceof ModelNode || !isPlain(e as object)) invalid('the items are of one kind')
      out.push(conform(first.rt, e, mine))
    } else {
      const n = normItem(e, mine)
      if (n.rt !== first.rt && sigOf(n.rt) !== sigOf(first.rt)) invalid('the items are of one kind')
      out.push(n.v)
    }
  }
  return first!.rt
}

function normField(x: any, mine: unknown): Norm {
  if (x === null) return { rt: PFIELD, v: null }
  const p = primOf(x)
  if (p !== null) return { rt: p, v: x }
  if (typeof x !== 'object') return invalid('a value that an observable cannot hold')
  if (x instanceof ModelNode) {
    if (x.$c !== mine) throw new CrafterError('CROSS_CONTAINER_MOVE', 'an object of another container')
    x.$check()
    return { rt: sigOfNode(x), v: x }
  }
  if (x instanceof Date || x instanceof CrafterDate) {
    const d = dateOf(x)
    if (d === null) return invalid('an invalid date')
    return { rt: PDATE, v: d }
  }
  if (Array.isArray(x)) {
    if (x.length === 0) return { rt: { kind: 'list', item: PEND, num: false }, v: [] }
    const out: any[] = []
    const item = normItems(x, mine, out)
    return { rt: { kind: 'list', item, num: false }, v: out }
  }
  if (x instanceof Map) {
    if (x.size === 0) return { rt: { kind: 'map', item: PEND, num: false, kpend: true }, v: Object.create(null) }
    const rec: any = Object.create(null)
    let num: boolean | null = null
    const vals: unknown[] = []
    const ks: string[] = []
    for (const [k, e] of x) {
      const isNum = typeof k === 'number' && Number.isFinite(k)
      if (!isNum && typeof k !== 'string') invalid('the keys of a map are strings or numbers')
      if (num === null) num = isNum
      else if (num !== isNum) invalid('the keys of a map are of one kind')
      ks.push(String(k))
      vals.push(e)
    }
    const out: any[] = []
    const item = normItems(vals, mine, out)
    for (let i = 0; i < ks.length; i++) rec[ks[i]] = out[i]
    return { rt: { kind: 'map', item, num: num === true }, v: rec }
  }
  if (x instanceof Set) {
    if (x.size === 0) return { rt: { kind: 'set', item: PEND, num: false }, v: [] }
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

/** The value of a field or of an added key, normalised (the type is deduced from it). */
export function normValue(x: unknown, mine: unknown): Norm {
  return normField(x, mine)
}

/** The entry of `observable(value)`: `value` is a plain object. */
export function normalize(value: unknown, mine: unknown): Norm {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || !isPlain(value)) invalid('observable() takes a plain object')
  return normObject(value, mine)
}

/** The type of a value given to a pending slot (null and undefined are no value). */
export function typeOfGiven(x: unknown, mine: unknown): Norm {
  if (x === null || x === undefined) return invalid('a pending type is fixed by a value')
  return normField(x, mine)
}

/** The type of a leaf value that a node holds (a primitive or a date), or null. */
export const rtOfLeaf = (x: unknown): RT | null => primOf(x) ?? (x instanceof CrafterDate ? PDATE : null)

/** The item type of a collection that a first element fixes (a primitive or a plain object; never a date or null). */
export function itemTypeOf(x: unknown, mine: unknown): RT {
  if (x instanceof ModelNode) {
    if (x.$c !== mine) throw new CrafterError('CROSS_CONTAINER_MOVE', 'an object of another container')
    x.$check()
    return sigOfNode(x)
  }
  return normItem(x, mine).rt
}
export const itemTypeOfPrim = (x: unknown): RT | null => primOf(x)

// ---- from a wire form --------------------------------------------------------------------------------

export function itemOfWire(x: any): RT {
  const p = primOf(x)
  if (p !== null) return p
  if (x !== null && typeof x === 'object' && typeof x.$id === 'string') return rtOfWire(x)
  return badWire('invalid collection item')
}

/** The type of a leaf or collection wire form (`nullable`: the field is named by `$nullable`). */
export function fieldOfWire(x: any, nullable = false): RT {
  if (x === null) return nullable ? PFIELD : badWire('null where it is not allowed')
  const r = typeOfWire(x)
  return nullable ? { kind: 'nullable', inner: r } : r
}

function typeOfWire(x: any): RT {
  const p = primOf(x)
  if (p !== null) return p
  if (typeof x !== 'object') return badWire('a value an observable cannot hold')
  if (x.$custom === 'Date') return PDATE
  if (typeof x.$id === 'string') return rtOfWire(x)
  if (Array.isArray(x.$list)) {
    return { kind: 'list', item: x.$list.length === 0 ? PEND : itemOfWire(x.$list[0]?.value), num: false }
  }
  if (Array.isArray(x.$map)) {
    const num = x.$keys === 'number'
    if (x.$keys !== undefined && !num) badWire('$keys is "number" or absent')
    return x.$map.length === 0
      ? { kind: 'map', item: PEND, num, kpend: !num }
      : { kind: 'map', item: itemOfWire(x.$map[0]?.value), num }
  }
  if (Array.isArray(x.$set)) return { kind: 'set', item: x.$set.length === 0 ? PEND : itemOfWire(x.$set[0]), num: false }
  return badWire('a wire form an observable cannot read')
}

export function rtOfWire(w: any): RT {
  if (w === null || typeof w !== 'object' || typeof w.$id !== 'string') badWire('a model needs a string $id')
  const names: string[] = []
  const props: Record<string, RT> = {}
  let nullable: Set<string> | null = null
  if (w.$nullable !== undefined) {
    if (!Array.isArray(w.$nullable)) badWire('$nullable is a list of field names')
    nullable = new Set(w.$nullable)
  }
  for (const k of Object.keys(w)) {
    if (k[0] === '$') continue
    names.push(k)
    props[k] = fieldOfWire(w[k], nullable !== null && nullable.has(k))
  }
  if (nullable !== null) for (const k of nullable) if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(props, k)) badWire('$nullable names a name that is not a field')
  if (w.$added !== undefined) addedOfWire(w, props)
  return modelOf(names, props)
}

/** The added keys of a wire form, checked: `[key, type, wire]` in order. `fields`: the fields of the layout. */
export function addedOfWire(w: any, fields: Record<string, RT>): Array<[string, RT, any]> {
  const out: Array<[string, RT, any]> = []
  if (w.$added === undefined) return out
  if (!Array.isArray(w.$added) || w.$added.length === 0) badWire('$added is a non-empty list of { $key, value }')
  const seen = new Set<string>()
  for (const c of w.$added) {
    if (c === null || typeof c !== 'object' || !validKey(c.$key)) badWire('an added key needs a valid $key')
    if (Object.prototype.hasOwnProperty.call(fields, c.$key) || seen.has(c.$key)) badWire(`the added key "${c.$key}" is a field or comes twice`)
    seen.add(c.$key)
    out.push([c.$key, fieldOfWire(c.value, false), c.value])
  }
  return out
}
