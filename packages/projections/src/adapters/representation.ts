/**
 * The output of the representation (spec/VIEWS.md, part "Output"). Its values (SK5, SK6, SK9 to SK11, SK17; lot L3a)
 * are pure functions: a value is read once into a `Read`, judged on the way, and the wire and the patches are written
 * from what was read. The output and its sinks, at the end, are an inert stub until lot L3b.
 */
import type { Batch } from '@warfog/crafter'
import type { Patch, Sink } from '../core'
import { unescapeSegment } from '../core/wire'
import type { ContainerSurface } from './container'

export type OutputErrorKind =
  | 'place' | 'unwritable' | 'no-place' | 'unanchored' | 'protocol' | 'lifecycle' | 'reentrant' | 'commit' | 'no-joint'
/** The words of SK6. */
export type UnwritableReason = 'not-plain' | 'not-finite' | 'item' | 'key' | 'wire' | 'cycle' | 'depth' | 'row'

export interface OutputErrorDetail {
  readonly place?: string | null
  readonly key?: string | null
  readonly at?: string | null
  readonly reason?: UnwritableReason | null
  readonly cause?: unknown
}

export class ProjectionOutputError extends Error {
  readonly kind: OutputErrorKind
  readonly place: string | null
  readonly key: string | null
  /** Where in the value written for the row, as a JSON Pointer ('' is that value). */
  readonly at: string | null
  readonly reason: UnwritableReason | null
  readonly cause: unknown

  constructor(kind: OutputErrorKind, detail: OutputErrorDetail = {}) {
    const reason = detail.reason ?? null
    const at = detail.at ?? null
    super('projection output: ' + kind + (reason === null ? '' : ' (' + reason + ')') + (at === null ? '' : ' at "' + at + '"'))
    this.name = 'ProjectionOutputError'
    this.kind = kind
    this.place = detail.place ?? null
    this.key = detail.key ?? null
    this.at = at
    this.reason = reason
    this.cause = detail.cause
  }
}

const unwritable = (reason: UnwritableReason, at: string): never => {
  throw new ProjectionOutputError('unwritable', { reason, at })
}

const escapeSegment = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')

// ---- SK9 ------------------------------------------------------------------------------------------------------------

export const rowId = (place: string, key: string): string => place + '/' + escapeSegment(key)

export function rowKey(place: string, id: string): string | undefined {
  if (!id.startsWith(place + '/')) return undefined
  const rest = id.slice(place.length + 1)
  return rest.indexOf('/') >= 0 || /~(?![01])/.test(rest) ? undefined : unescapeSegment(rest)
}

/** SK11, ruling P1: `~#` is in no escaped key, so a position is never the segment of a key. */
const positionId = (id: string, n: number): string => id + '/~#' + n

// ---- SK5, SK6: a value read once ------------------------------------------------------------------------------------

class ReadDate {
  constructor(readonly time: number) {}
}
/** A value as it is written: `-0` is `0`, no `undefined` member, no `$id`, a date by its time. */
type Read = string | number | boolean | null | ReadDate | Read[] | Map<string, Read>
type Kind = 'string' | 'number' | 'boolean' | 'null' | 'date' | 'object' | 'list'

const kindOf = (v: Read): Kind => {
  if (v === null) return 'null'
  if (v instanceof ReadDate) return 'date'
  if (v instanceof Map) return 'object'
  return Array.isArray(v) ? 'list' : (typeof v as Kind)
}

/** A copy of Crafter's rule (RC14; `validKey` of infer.ts is not public), pinned by the differential of the tests. */
const validKey = (k: string): boolean => k[0] !== '$' && k !== '__proto__' && !(k in Object.prototype)

/** `items` is given for an item of an array: the kind of the first item, or null for the first item itself. */
const admit = (kind: Kind, at: string, items: Kind | null | undefined): void => {
  if (items === undefined) return
  if (kind === 'null' || kind === 'date' || kind === 'list' || (items !== null && kind !== items)) unwritable('item', at)
}

/** SK5, ruling P9: the depth of the deepest value; the value written for the row is at depth 0. */
const MAX_DEPTH = 100

/**
 * The time of a date form (rulings P6, P12). `keys` are the keys of an object that has a member of the wire, and `marks`
 * those of these members already read (ruling P10: a member is read once).
 */
const formTime = (o: any, keys: readonly string[], marks: ReadonlyMap<string, unknown>, at: string): number => {
  let custom: unknown
  let state: unknown
  for (const k of keys) {
    const x = marks.has(k) ? marks.get(k) : o[k]
    if (x === undefined) continue
    if (k === '$custom') custom = x
    else if (k === 'state') state = x
    else return unwritable('wire', at)
  }
  if (custom !== 'Date' || typeof state !== 'number' || new Date(state).getTime() !== state) return unwritable('wire', at)
  return state + 0
}

const isWireKey = (k: string): boolean => k === '$ref' || k === '$opaque' || k === '$custom'

/**
 * Reads and judges `value`, met at `at` below the objects and arrays `above`, as many as its depth. A value is judged
 * for its depth, then for itself, then as an item, then for what it holds. What a getter throws is not caught.
 */
const read = (value: unknown, at: string, above: Set<object>, items?: Kind | null): Read => {
  if (above.size > MAX_DEPTH) unwritable('depth', at)
  if (value === null) {
    admit('null', at, items)
    return null
  }
  switch (typeof value) {
    case 'string':
    case 'boolean':
      admit(typeof value as Kind, at, items)
      return value
    case 'number':
      if (!Number.isFinite(value)) unwritable('not-finite', at)
      admit('number', at, items)
      return value + 0
    case 'object':
      break
    default:
      return unwritable('not-plain', at)
  }
  const o = value as any
  if (above.has(o)) unwritable('cycle', at)
  if (Array.isArray(o)) {
    admit('list', at, items)
    above.add(o)
    const list: Read[] = []
    let first: Kind | null = null
    for (let n = 0; n < o.length; n++) {
      const item = read(o[n], at + '/' + n, above, first)
      if (n === 0) first = kindOf(item)
      list.push(item)
    }
    above.delete(o)
    return list
  }
  if (o instanceof Date) {
    const time = o.getTime()
    if (Number.isNaN(time)) unwritable('not-plain', at)
    admit('date', at, items)
    return new ReadDate(time)
  }
  const proto = Object.getPrototypeOf(o)
  if (proto !== Object.prototype && proto !== null) unwritable('not-plain', at)
  const keys = Object.keys(o)
  const marks = new Map<string, unknown>()
  for (const k of keys) if (isWireKey(k)) marks.set(k, o[k])
  if (Array.from(marks.values()).some(x => x !== undefined)) {
    const time = formTime(o, keys, marks, at)
    admit('date', at, items)
    return new ReadDate(time)
  }
  admit('object', at, items)
  above.add(o)
  const object = new Map<string, Read>()
  for (const k of keys) {
    // here a member of the wire holds undefined: it is absent
    if (k === '$id' || marks.has(k)) continue
    const x = o[k]
    if (x === undefined) continue
    const below = at + '/' + escapeSegment(k)
    if (!validKey(k)) unwritable('key', below)
    object.set(k, read(x, below, above))
  }
  above.delete(o)
  return object
}

const readValue = (value: unknown): Read => read(value, '', new Set())

// ---- SK11: the wire -------------------------------------------------------------------------------------------------

const dateForm = (d: ReadDate): { $custom: 'Date'; state: number } => ({ $custom: 'Date', state: d.time })

const wireOf = (v: Read, id: string): unknown => {
  if (v instanceof ReadDate) return dateForm(v)
  if (Array.isArray(v)) {
    return {
      $list: v.map((item, n) => {
        const j = positionId(id, n)
        return { $id: j, value: wireOf(item, j) }
      }),
    }
  }
  if (v instanceof Map) {
    if (v.size === 0) return { $id: id }
    return { $id: id, $added: Array.from(v, ([k, x]) => ({ $key: k, value: wireOf(x, id + '/' + escapeSegment(k)) })) }
  }
  return v
}

export const valueWire = (value: unknown, id: string): unknown => wireOf(readValue(value), id)

// ---- SK17: below a row ----------------------------------------------------------------------------------------------

/**
 * Can `b` be written into the node of `a`, by rules 1 to 3? A list that held items keeps their kind; the kind of an
 * empty one is not known.
 */
const inPlace = (a: Read, b: Read): boolean => {
  if (!Array.isArray(a) || !Array.isArray(b)) return kindOf(a) === kindOf(b)
  return b.length === 0 || (a.length > 0 && kindOf(a[0]) === kindOf(b[0]))
}

/** The patches from `a` to `b` at the node `path`, born `id`, where `inPlace(a, b)`. */
const write = (a: Read, b: Read, path: string, id: string, out: Patch[]): void => {
  if (a instanceof Map) return writeKeys(a, b as Map<string, Read>, path, id, out)
  if (Array.isArray(a)) return writeItems(a, b as Read[], path, id, out)
  // two leaves of one kind
  if (b instanceof ReadDate) {
    if ((a as ReadDate).time !== b.time) out.push({ op: 'replace', path, value: dateForm(b) })
  } else if (a !== b) out.push({ op: 'replace', path, value: b })
}

const writeKeys = (a: Map<string, Read>, b: Map<string, Read>, path: string, id: string, out: Patch[]): void => {
  for (const k of a.keys()) if (!b.has(k)) out.push({ op: 'remove', path: path + '/' + escapeSegment(k) })
  let after: string | null = null
  for (const [k, x] of b) {
    const segment = escapeSegment(k)
    const before = a.get(k)
    const p = path + '/' + segment
    const i = id + '/' + segment
    if (before !== undefined && inPlace(before, x)) write(before, x, p, i, out)
    else {
      if (before !== undefined) out.push({ op: 'remove', path: p })
      out.push({ op: 'add', path: p, value: wireOf(x, i), after })
    }
    after = k
  }
}

/** By position. `b` is empty, or its items are of the kind of those of `a`: no item is removed and added again. */
const writeItems = (a: Read[], b: Read[], path: string, id: string, out: Patch[]): void => {
  const pathOfItem = (j: string): string => path + '/' + escapeSegment(j)
  const common = Math.min(a.length, b.length)
  for (let n = 0; n < common; n++) {
    const j = positionId(id, n)
    write(a[n], b[n], pathOfItem(j), j, out)
  }
  for (let n = a.length - 1; n >= b.length; n--) out.push({ op: 'remove', path: pathOfItem(positionId(id, n)) })
  for (let n = a.length; n < b.length; n++) {
    const j = positionId(id, n)
    out.push({ op: 'add', path: pathOfItem(j), value: wireOf(b[n], j), after: positionId(id, n - 1) })
  }
}

/** The value written before, read again: that it does not read is a fault of the caller, not of the row (ruling P7). */
const readWritten = (value: unknown): Read => {
  try {
    return readValue(value)
  } catch (cause) {
    throw new ProjectionOutputError('protocol', { cause })
  }
}

/**
 * `before` is what was written at `path`, `after` what to write; `after` is judged first, and whole. The node at `path`
 * is never removed (ruling P8).
 */
export function valuePatches(before: unknown, after: unknown, path: string, id: string): Patch[] {
  const b = readValue(after)
  const a = readWritten(before)
  if (!inPlace(a, b)) throw new ProjectionOutputError('protocol')
  const out: Patch[] = []
  write(a, b, path, id, out)
  return out
}

// ---- the output: an inert stub until lot L3b (ruling P17) ------------------------------------------------------------

/** SK2: all the output uses of a `FreeOwner`. */
export interface OwnerSurface {
  readonly container: ContainerSurface & { readonly root: unknown }
  applyBatch(batch: Batch): void
  reconcile(entry: any): void
  writeStep?(patches: Batch['patches'], entry: () => any): void
}
export interface OutputOptions {
  /** The `origin` of its batches; default 'projections'. */
  origin?: string
}
/** SK8: the value written for a row; default: the row itself. */
export type Form = (key: string, row: unknown) => unknown

export interface Output {
  sink(place: string, form?: Form): PlaceSink
  /** Patches staged and not landed yet. */
  readonly pending: number
  commit(land?: (batch: Batch) => void): Batch | null
  commitWith(entry: () => unknown): Batch | null
  reset(): void
}
export interface PlaceSink extends Sink {
  readonly place: string
  readonly state: 'unanchored' | 'anchored' | 'detached'
  readonly family: 'list' | 'number' | null
  carried(): unknown
  detach(): void
}

const inertSink = (): PlaceSink => ({
  place: '',
  state: 'unanchored',
  family: null,
  assign() {},
  patch() {},
  carried: () => undefined,
  detach() {},
})

export function attachRepresentation(_owner: OwnerSurface, _options?: OutputOptions): Output {
  return {
    sink: inertSink,
    pending: 0,
    commit: () => null,
    commitWith: () => null,
    reset() {},
  }
}
