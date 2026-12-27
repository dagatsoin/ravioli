/**
 * The output of the representation (spec/VIEWS.md, part "Output"). Its values (SK5, SK6, SK9 to SK11, SK17; lot L3a)
 * are pure functions: a value is read once into a `Read`, judged on the way, and the wire and the patches are written
 * from what was read. The output and its sinks, at the end (SK1 to SK34; lot L3b), stage what each call writes and
 * land it in one batch per commit, alone or with the owner's entry in one write (`commitWith`, SK38, SK39; lot L3d).
 */
import type { Batch } from '@warfog/crafter'
import type { Patch, Sink } from '../core'
import { itemValue } from '../core/item'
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

// ---- the rows of a sink ---------------------------------------------------------------------------------------------

/** The source row of an entry that was not handed by the engine. */
const NO_ROW: unique symbol = Symbol('no row')

/** A row of the mirror: the row the engine handed, the value written for it (SK8), and the kind of that value. */
interface Row {
  readonly key: string
  row: unknown
  value: unknown
  kind: Kind
  prev: Row | null
  next: Row | null
}

const newRow = (key: string, row: unknown, value: unknown, kind: Kind): Row => ({ key, row, value, kind, prev: null, next: null })

/** The rows in order, each operation of a patch at a cost that does not depend on their number (SK35). */
class Rows {
  private readonly byKey = new Map<string, Row>()
  head: Row | null = null
  private tail: Row | null = null

  get size(): number {
    return this.byKey.size
  }

  get(key: string): Row | undefined {
    return this.byKey.get(key)
  }

  /** `row` after `prev`, or at the head. */
  insert(row: Row, prev: Row | null): void {
    const next = prev === null ? this.head : prev.next
    row.prev = prev
    row.next = next
    if (prev === null) this.head = row
    else prev.next = row
    if (next === null) this.tail = row
    else next.prev = row
    this.byKey.set(row.key, row)
  }

  append(row: Row): void {
    this.insert(row, this.tail)
  }

  /** Answers the row it stood after, which puts it back. */
  delete(row: Row): Row | null {
    const { prev, next } = row
    if (prev === null) this.head = next
    else prev.next = next
    if (next === null) this.tail = prev
    else next.prev = prev
    this.byKey.delete(row.key)
    return prev
  }

  relink(rows: readonly Row[]): void {
    this.byKey.clear()
    this.head = this.tail = null
    for (const row of rows) this.append(row)
  }

  toArray(): Row[] {
    const out: Row[] = []
    for (let r = this.head; r !== null; r = r.next) out.push(r)
    return out
  }
}

/** The node as the pending batch will leave it (SK29). `kind` is that of its list, null when it is not known. */
type Mirror = { family: 'list'; rows: Rows; kind: Kind | null } | { family: 'number'; n: number }

// ---- what a call writes ---------------------------------------------------------------------------------------------

/** A row of the content that a call leaves. */
interface ContentRow {
  readonly key: string
  readonly kind: Kind
  readonly value: unknown
  read?: Read
}
type Content = { family: 'number'; n: number } | { family: 'list'; rows: ContentRow[] }

/** An item of the list at a place: a row of the sink when it has a `key`. */
interface BaseItem {
  readonly id: string
  readonly key: string | undefined
  readonly kind: Kind
  /** The value written for it. */
  value(): unknown
}
/** What stands at a place, and `left`: the key at its left in the parent, where it is added (again). */
type Base = { left(): string | null } & (
  | { type: 'nothing' }
  | { type: 'other' }
  | { type: 'number'; n: number }
  | { type: 'list'; items: BaseItem[]; kind: Kind | null }
)

/** The list of a pending sink that is its own: an anchor that knows nothing would not adopt it, empty (SK21). */
interface OwnList {
  readonly kind: Kind | null
}
interface Chunk {
  readonly patches: readonly Patch[]
  /** Null when the node in place is not yet the sink's: its first anchor. */
  readonly own: OwnList | null
}

interface Translation {
  patches: Patch[]
  /** The kind of the list once the patches are applied. */
  kind: Kind | null
  /** The node at the place stays: it is not written whole. */
  kept: boolean
}

const isRecord = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** The wire of a free object: it has an id, and no cells. */
const isFreeObject = (w: unknown): w is Record<string, any> =>
  isRecord(w) && typeof w.$id === 'string' && !Array.isArray(w.$list) && !Array.isArray(w.$map) && !Array.isArray(w.$set)

const keysOf = (w: Record<string, any>): string[] => [
  ...Object.keys(w).filter(k => k[0] !== '$'),
  ...(Array.isArray(w.$added) ? w.$added.map((c: any) => c.$key as string) : []),
]

const memberOf = (w: Record<string, any>, key: string): unknown => {
  if (key[0] !== '$' && Object.prototype.hasOwnProperty.call(w, key)) return w[key]
  return Array.isArray(w.$added) ? w.$added.find((c: any) => c.$key === key)?.value : undefined
}

const kindOfWire = (w: unknown): Kind => {
  if (w === null) return 'null'
  if (typeof w !== 'object') return typeof w as Kind
  if ((w as { $custom?: unknown }).$custom !== undefined) return 'date'
  return isFreeObject(w) ? 'object' : 'list'
}

/** The one kind of the rows, null for no row, undefined for two kinds. */
const oneKind = (rows: readonly { readonly kind: Kind }[]): Kind | null | undefined => {
  if (rows.length === 0) return null
  const kind = rows[0].kind
  return rows.every(r => r.kind === kind) ? kind : undefined
}

/**
 * A place of a representation: what one sink writes. `segments` are its keys from the root, `parent` all but the last.
 */
interface Place {
  readonly text: string
  readonly segments: readonly string[]
}

/** SK1: the text of a place is judged, and nothing else (ruling P15). */
const parsePlace = (text: string): Place => {
  const refuse = (): never => {
    throw new ProjectionOutputError('place', { place: text })
  }
  if (typeof text !== 'string' || text[0] !== '/') return refuse()
  const segments = text.slice(1).split('/').map(s => {
    if (/~(?![01])/.test(s)) refuse()
    const key = unescapeSegment(s)
    if (!validKey(key)) refuse()
    return key
  })
  return { text, segments }
}

const unwritableRow = (place: string, key: string): never => {
  throw new ProjectionOutputError('unwritable', { reason: 'row', at: '', place, key })
}

/** The value written for a row, read and judged: an object, a string, a number or a boolean (SK6, `row`). */
const readRow = (place: string, key: string, value: unknown): Read => {
  if (value === undefined || Array.isArray(value)) return unwritableRow(place, key)
  let read: Read
  try {
    read = readValue(value)
  } catch (e) {
    if (!(e instanceof ProjectionOutputError) || e.kind !== 'unwritable') throw e
    throw new ProjectionOutputError('unwritable', { reason: e.reason, at: e.at, place, key })
  }
  if (read === null || read instanceof ReadDate) return unwritableRow(place, key)
  return read
}

const contentRead = (place: string, row: ContentRow): Read => row.read ?? (row.read = readRow(place, row.key, row.value))

/** SK12: the list or the number, written whole. */
const writeWhole = (place: Place, base: Base, content: Content): Translation => {
  let value: unknown
  let kind: Kind | null = null
  if (content.family === 'number') value = content.n
  else {
    const found = oneKind(content.rows)
    // SK7: nothing stays, the kind of reference is that of the first row
    if (found === undefined) unwritableRow(place.text, content.rows.find(r => r.kind !== content.rows[0].kind)!.key)
    kind = found!
    value = {
      $list: content.rows.map(r => {
        const id = rowId(place.text, r.key)
        return { $id: id, value: wireOf(contentRead(place.text, r), id) }
      }),
    }
  }
  const add: Patch = { op: 'add', path: place.text, value, after: base.left() }
  return { patches: base.type === 'nothing' ? [add] : [{ op: 'remove', path: place.text }, add], kind, kept: false }
}

/** SK12, SK13, SK7: the patches from what stands at the place to the content. */
const translate = (place: Place, base: Base, content: Content): Translation => {
  const L = place.text
  if (content.family === 'number') {
    if (base.type !== 'number') return writeWhole(place, base, content)
    const patches: Patch[] = Object.is(base.n, content.n) ? [] : [{ op: 'replace', path: L, value: content.n }]
    return { patches, kind: null, kept: true }
  }
  if (base.type !== 'list') return writeWhole(place, base, content)
  const before = new Map<string, BaseItem>()
  for (const item of base.items) if (item.key !== undefined) before.set(item.key, item)
  const pathOf = (id: string): string => L + '/' + escapeSegment(id)
  // the patches below the rows that stay; `null` for an arrival
  const below: (Patch[] | null)[] = []
  let stays = false
  let untouched = false
  let other = false
  for (const row of content.rows) {
    const old = before.get(row.key)
    if (row.kind !== base.kind) other = true
    if (old === undefined) {
      below.push(null)
      continue
    }
    const patches: Patch[] = []
    if (row.kind === old.kind) {
      const written = old.value()
      // the very value written: that node and its readers are untouched
      if (row.value !== written) {
        const id = rowId(L, row.key)
        const b = contentRead(L, row)
        write(readWritten(written), b, pathOf(id), id, patches)
      }
      if (row.kind === base.kind) {
        stays = true
        if (patches.length === 0) untouched = true
      }
    }
    below.push(patches)
  }
  if (other) {
    const found = oneKind(content.rows)
    if (!stays && found !== undefined) return writeWhole(place, base, content)
    const reference = untouched ? base.kind : content.rows[0].kind
    const at = content.rows.findIndex((r, i) => r.kind !== reference && (below[i] === null || below[i]!.length > 0 || r.kind !== base.kind))
    unwritableRow(L, content.rows[at].key)
  }
  const out: Patch[] = []
  const wanted = new Set(content.rows.map(r => r.key))
  for (const item of base.items) {
    if (item.key === undefined || !wanted.has(item.key)) out.push({ op: 'remove', path: pathOf(item.id) })
  }
  let after: string | null = null
  content.rows.forEach((row, i) => {
    const id = rowId(L, row.key)
    const patches = below[i]
    if (patches === null) out.push({ op: 'add', path: pathOf(id), value: wireOf(contentRead(L, row), id), after })
    else for (const p of patches) out.push(p)
    after = id
  })
  const inBase = base.items.filter(i => i.key !== undefined && wanted.has(i.key)).map(i => i.key)
  const inContent = content.rows.filter(r => before.has(r.key)).map(r => r.key)
  if (inBase.some((key, i) => key !== inContent[i])) {
    out.push({ op: 'reorder', path: L, order: content.rows.map(r => rowId(L, r.key)) })
  }
  return { patches: out, kind: content.rows.length > 0 ? content.rows[0].kind : base.kind, kept: true }
}

/** Is one place equal to, under or above the other? By segments (SK1). */
const overlap = (a: Place, b: Place): boolean => a.segments.slice(0, b.segments.length).every((s, i) => s === b.segments[i])

/** A state of the form of OUT1, or `protocol`: judged before anything is read or staged (SK12, ruling P22). */
type State = number | { $list: ReadonlyArray<{ readonly $id: string; readonly value: unknown }> }
const checkState = (place: string, state: unknown): State => {
  const refuse = (): never => {
    throw new ProjectionOutputError('protocol', { place })
  }
  if (typeof state === 'number') return state
  if (!isRecord(state) || !Array.isArray(state.$list)) return refuse()
  const ids = new Set<string>()
  for (const entry of state.$list as unknown[]) {
    if (!isRecord(entry) || typeof entry.$id !== 'string' || ids.has(entry.$id)) return refuse()
    ids.add(entry.$id)
  }
  return state as unknown as State
}

// ---- the output -----------------------------------------------------------------------------------------------------

/** SK2: all the output uses of a `FreeOwner`. */
export interface OwnerSurface {
  readonly container: ContainerSurface & { readonly root: unknown; readonly activity?: string }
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

class SinkImpl implements PlaceSink {
  state: 'unanchored' | 'anchored' | 'detached' = 'unanchored'
  family: 'list' | 'number' | null = null
  /** Null while unanchored. */
  mirror: Mirror | null = null
  /** The place is the sink's: a batch of it landed, or a call anchored on a node that it keeps (SK34, ruling P18). */
  owns = false
  private busy = false
  /** The key at the left of the place in its parent, at the last anchor. */
  private left: string | null = null

  constructor(
    private readonly output: OutputImpl,
    readonly location: Place,
    private readonly form: Form | undefined,
  ) {}

  get place(): string {
    return this.location.text
  }

  assign(state: unknown): void {
    this.call(() => this.takeState(state))
  }

  patch(patches: readonly Patch[]): void {
    this.call(() => {
      if (this.mirror === null) this.fail('unanchored')
      if (!Array.isArray(patches)) this.fail('protocol')
      if (this.mirror!.family === 'number') this.takeNumbers(this.mirror!.n, patches)
      else this.takeRows(this.mirror!.rows, this.mirror!.kind, patches)
    })
  }

  carried(): unknown {
    if (this.state === 'detached' || !(this.owns || this.output.isLanding(this))) return undefined
    return this.output.atRoot(this.location.segments)
  }

  detach(): void {
    if (this.state === 'detached') return
    if (this.busy) this.fail('reentrant')
    this.state = 'detached'
    this.mirror = null
    this.output.remove(this)
  }

  /** SK33. */
  unanchor(): void {
    this.state = 'unanchored'
    this.mirror = null
  }

  private fail(kind: OutputErrorKind): never {
    throw new ProjectionOutputError(kind, { place: this.place })
  }

  /** A call that writes: refused on a detached sink (SK32), and inside itself. */
  private call(run: () => void): void {
    if (this.state === 'detached') this.fail('lifecycle')
    if (this.busy || this.output.entering) this.fail('reentrant')
    this.busy = true
    this.output.calls++
    try {
      run()
    } finally {
      this.busy = false
      this.output.calls--
    }
  }

  private writtenFor(key: string, row: unknown): unknown {
    return this.form === undefined ? row : this.form(key, row)
  }

  // ---- assign -------------------------------------------------------------------------------------------------------

  private takeState(given: unknown): void {
    const state = checkState(this.place, given)
    if (typeof state === 'number') {
      if (!Number.isFinite(state)) throw new ProjectionOutputError('unwritable', { reason: 'not-finite', at: '', place: this.place })
      const n = state + 0
      this.stageAssign({ family: 'number', n }, { family: 'number', n })
      return
    }
    const old = this.mirror?.family === 'list' ? this.mirror.rows : undefined
    const rows = new Rows()
    const content: ContentRow[] = []
    for (const entry of state.$list) {
      const key = entry.$id
      const kept = old?.get(key)
      let next: Row
      let read: Read | undefined
      if (kept !== undefined && kept.row === entry.value) next = newRow(key, kept.row, kept.value, kept.kind)
      else {
        const value = this.writtenFor(key, entry.value)
        read = readRow(this.place, key, value)
        next = newRow(key, entry.value, value, kindOf(read))
      }
      rows.append(next)
      content.push({ key, kind: next.kind, value: next.value, read })
    }
    this.stageAssign({ family: 'list', rows, kind: null }, { family: 'list', rows: content })
  }

  private stageAssign(next: Mirror, content: Content): void {
    const prev = this.mirror
    const chunk = this.output.chunkOf(this)
    let own: OwnList | null = chunk !== undefined ? chunk.own : prev === null ? null : ownOf(prev)
    let restage = chunk !== undefined
    let translation: Translation | undefined
    if (prev !== null && !restage) {
      try {
        translation = translate(this.location, this.mirrorBase(prev), content)
      } catch (e) {
        // SK21, ruling P7: the value written before no longer reads
        if (!(e instanceof ProjectionOutputError) || e.kind !== 'protocol') throw e
        restage = true
      }
    }
    if (translation === undefined) translation = translate(this.location, this.anchor(content, own), content)
    if (next.family === 'list') next.kind = translation.kind
    this.mirror = next
    this.family = next.family
    this.state = 'anchored'
    if (translation.kept) this.owns = true
    this.output.stage(this, translation.patches, own)
    // SK32, ruling P19: a place has one translation in a batch, whoever the sink
    if (prev === null) this.output.dropDetached(this)
  }

  private mirrorBase(mirror: Mirror): Base {
    const left = (): string | null => this.leftNow()
    if (mirror.family === 'number') return { type: 'number', n: mirror.n, left }
    const items = mirror.rows.toArray().map(row => {
      const value = row.value
      return { id: rowId(this.place, row.key), key: row.key, kind: row.kind, value: () => value }
    })
    return { type: 'list', items, kind: mirror.kind, left }
  }

  /** The key remembered at the anchor, if the parent still holds it: a patch reads no hydration (SK35). */
  private leftNow(): string | null {
    const left = this.left
    if (left === null) return null
    return this.output.atRoot([...this.location.segments.slice(0, -1), left]) === undefined ? null : left
  }

  /** SK31: the node in place is the judge. `own` is given for a list that is the sink's, which is adopted as it is. */
  private anchor(content: Content, own: OwnList | null): Base {
    const segments = this.location.segments
    let parent: unknown = this.output.hydration()
    for (let i = 0; i < segments.length - 1; i++) {
      parent = isFreeObject(parent) ? memberOf(parent, segments[i]) : undefined
    }
    if (!isFreeObject(parent)) this.fail('no-place')
    const object = parent as Record<string, any>
    const key = segments[segments.length - 1]
    const keys = keysOf(object)
    const at = keys.indexOf(key)
    this.left = (at < 0 ? keys[keys.length - 1] : keys[at - 1]) ?? null
    const stored = this.left
    const left = (): string | null => stored
    if (at < 0) return { type: 'nothing', left }
    const wire = memberOf(object, key)
    if (typeof wire === 'number') return { type: 'number', n: wire, left }
    if (!isRecord(wire) || !Array.isArray(wire.$list)) return { type: 'other', left }
    const items: BaseItem[] = wire.$list.map((cell: any) => ({
      id: cell.$id as string,
      key: rowKey(this.place, cell.$id),
      kind: kindOfWire(cell.value),
      value: () => itemValue(cell.value),
    }))
    if (own !== null) return { type: 'list', items, kind: own.kind, left }
    const found = oneKind(items)
    const wanted = content.family === 'list' ? oneKind(content.rows) : undefined
    // adopted: one item at least, all of the kind of the rows of the state; any kind for a state with no row
    const adopted = content.family === 'list' && found !== null && found !== undefined && (content.rows.length === 0 || found === wanted)
    return adopted ? { type: 'list', items, kind: found!, left } : { type: 'other', left }
  }

  // ---- patch --------------------------------------------------------------------------------------------------------

  private takeNumbers(before: number, patches: readonly Patch[]): void {
    let n = before
    for (const p of patches) {
      if (p?.op !== 'replace' || p.path !== '' || typeof p.value !== 'number') this.fail('protocol')
      const value = (p as { value: number }).value
      if (!Number.isFinite(value)) throw new ProjectionOutputError('unwritable', { reason: 'not-finite', at: '', place: this.place })
      n = value + 0
    }
    const chunk = this.output.chunkOf(this)
    const own: OwnList | null = chunk !== undefined ? chunk.own : { kind: null }
    const base = chunk !== undefined ? this.anchor({ family: 'number', n }, own) : this.mirrorBase({ family: 'number', n: before })
    const { patches: out, kept } = translate(this.location, base, { family: 'number', n })
    this.mirror = { family: 'number', n }
    if (kept) this.owns = true
    this.output.stage(this, out, own)
  }

  /** SK14: each patch is checked against the mirror and applied to it; what the call did is undone if it throws. */
  private takeRows(rows: Rows, kind: Kind | null, patches: readonly Patch[]): void {
    const L = this.place
    const chunk = this.output.chunkOf(this)
    let restage = chunk !== undefined
    const undo: Array<() => void> = []
    const out: Patch[] = []
    // one call names a key once, but for a move and a replace (IN1)
    const named = new Map<string, 'add' | 'remove' | 'replace' | 'move' | 'both'>()
    const reads = new Map<string, Read>()
    /** The rows the call writes, in its order. */
    const written: Row[] = []
    const sizeBefore = rows.size
    let removed = 0
    let replaced = 0
    let keptStayers = 0
    let other = false

    const keyAt = (path: unknown): string => {
      if (typeof path !== 'string' || path[0] !== '/' || path.indexOf('/', 1) >= 0) this.fail('protocol')
      return unescapeSegment((path as string).slice(1))
    }
    const held = (key: string): Row => rows.get(key) ?? this.fail('protocol')
    const predecessor = (after: unknown): Row | null => {
      if (after === null) return null
      return typeof after === 'string' ? held(after) : this.fail('protocol')
    }
    const name = (key: string, op: 'add' | 'remove' | 'replace' | 'move'): void => {
      const prior = named.get(key)
      if (prior === undefined) named.set(key, op)
      else if ((prior === 'move' && op === 'replace') || (prior === 'replace' && op === 'move')) named.set(key, 'both')
      else this.fail('protocol')
    }
    const pathOfRow = (key: string): string => L + '/' + escapeSegment(rowId(L, key))
    const idAfter = (after: string | null | undefined): string | null => (typeof after === 'string' ? rowId(L, after) : null)

    try {
      for (const p of patches) {
        switch (p?.op) {
          case 'add': {
            const key = keyAt(p.path)
            name(key, 'add')
            if (rows.get(key) !== undefined) this.fail('protocol')
            const prev = predecessor(p.after)
            const value = this.writtenFor(key, p.value)
            const read = readRow(L, key, value)
            const row = newRow(key, p.value, value, kindOf(read))
            rows.insert(row, prev)
            undo.push(() => rows.delete(row))
            reads.set(key, read)
            written.push(row)
            if (row.kind !== kind) other = true
            const id = rowId(L, key)
            out.push({ op: 'add', path: pathOfRow(key), value: wireOf(read, id), after: idAfter(p.after) })
            break
          }
          case 'remove': {
            const key = keyAt(p.path)
            name(key, 'remove')
            const row = held(key)
            const prev = rows.delete(row)
            undo.push(() => rows.insert(row, prev))
            removed++
            out.push({ op: 'remove', path: pathOfRow(key) })
            break
          }
          case 'replace': {
            const key = keyAt(p.path)
            name(key, 'replace')
            const row = held(key)
            const value = this.writtenFor(key, p.value)
            const read = readRow(L, key, value)
            const next = kindOf(read)
            replaced++
            if (next === kind) keptStayers++
            if (next !== kind) other = true
            else if (next === row.kind && !restage) {
              try {
                write(readWritten(row.value), read, pathOfRow(key), rowId(L, key), out)
              } catch (e) {
                // SK21, ruling P7
                if (!(e instanceof ProjectionOutputError) || e.kind !== 'protocol') throw e
                restage = true
              }
            }
            const was = { row: row.row, value: row.value, kind: row.kind }
            undo.push(() => Object.assign(row, was))
            row.row = p.value
            row.value = value
            row.kind = next
            reads.set(key, read)
            written.push(row)
            break
          }
          case 'move': {
            const key = keyAt(p.path)
            name(key, 'move')
            if (p.from !== p.path) this.fail('protocol')
            const row = held(key)
            const was = rows.delete(row)
            undo.push(() => rows.insert(row, was))
            const prev = predecessor(p.after)
            rows.insert(row, prev)
            undo.push(() => rows.delete(row))
            const limbo = this.output.limbo()
            out.push(
              { op: 'move', from: pathOfRow(key), path: limbo },
              { op: 'move', from: limbo, path: pathOfRow(key), after: idAfter(p.after) },
            )
            break
          }
          case 'reorder': {
            if (p.path !== '' || !Array.isArray(p.order) || p.order.length !== rows.size) this.fail('protocol')
            const order = p.order.map(held)
            if (new Set(order).size !== order.length) this.fail('protocol')
            const was = rows.toArray()
            rows.relink(order)
            undo.push(() => rows.relink(was))
            out.push({ op: 'reorder', path: L, order: p.order.map(key => rowId(L, key)) })
            break
          }
          default:
            this.fail('protocol')
        }
      }

      const own: OwnList | null = chunk !== undefined ? chunk.own : { kind }
      let result: Translation = { patches: out, kind, kept: true }
      const content = (): Content => ({
        family: 'list',
        rows: rows.toArray().map(r => ({ key: r.key, kind: r.kind, value: r.value, read: reads.get(r.key) })),
      })
      if (restage) {
        const after = content()
        result = translate(this.location, this.anchor(after, own), after)
      } else if (other) {
        // SK7: whole if no row of before stays
        const untouched = sizeBefore - removed - replaced
        const found = oneKind(written)
        if (untouched + keptStayers > 0 || found === undefined) {
          const reference = untouched > 0 ? kind : rows.head!.kind
          unwritableRow(L, written.find(r => r.kind !== reference)!.key)
        }
        const left = (): string | null => this.leftNow()
        result = writeWhole(this.location, { type: 'other', left }, content())
      }
      this.mirror = { family: 'list', rows, kind: result.kind }
      if (result.kept) this.owns = true
      this.output.stage(this, result.patches, own)
    } catch (e) {
      for (let i = undo.length - 1; i >= 0; i--) undo[i]()
      throw e
    }
  }
}

/** The node as the sink left it: what a restage adopts. */
const ownOf = (mirror: Mirror): OwnList => ({ kind: mirror.family === 'list' ? mirror.kind : null })

/** A landing that runs. `called`: the `entry` of a joint step was asked for, so its patches are applied (SK38). */
interface Landing {
  readonly id: number
  readonly sinks: ReadonlySet<SinkImpl>
  called: boolean
}

interface Taken {
  readonly id: number
  readonly batch: Batch
  readonly chunks: Map<SinkImpl, Chunk>
  readonly sinks: ReadonlySet<SinkImpl>
}

class OutputImpl implements Output {
  /** The calls of its sinks that are running (SK28). */
  calls = 0
  private readonly sinks = new Set<SinkImpl>()
  /** What each sink staged since the last commit, in the order of the calls. */
  private chunks = new Map<SinkImpl, Chunk>()
  /** The state of one hydration, shared until the next commit (SK31). */
  private state: unknown
  private landing: Landing | null = null
  private moves = 0
  /** The `entry` of a `commitWith` runs: a call that writes or lands is refused (SK28, ruling P34). */
  entering = false

  constructor(private readonly owner: OwnerSurface, private readonly origin: string) {}

  get pending(): number {
    let n = 0
    for (const chunk of this.chunks.values()) n += chunk.patches.length
    return n
  }

  sink(place: string, form?: Form): PlaceSink {
    const location = parsePlace(place)
    for (const other of this.sinks) {
      if (overlap(other.location, location)) throw new ProjectionOutputError('place', { place })
    }
    const sink = new SinkImpl(this, location, form)
    this.sinks.add(sink)
    return sink
  }

  remove(sink: SinkImpl): void {
    this.sinks.delete(sink)
  }

  chunkOf(sink: SinkImpl): Chunk | undefined {
    return this.chunks.get(sink)
  }

  /**
   * The patches of a call that did not throw. A sink that had patches pending restaged: these take their place (SK21).
   */
  stage(sink: SinkImpl, patches: Patch[], own: OwnList | null): void {
    this.chunks.delete(sink)
    if (patches.length > 0) this.chunks.set(sink, { patches, own })
  }

  /** `sink` anchored: what detached sinks staged at its place, under or above it, leaves the batch (SK32). */
  dropDetached(sink: SinkImpl): void {
    for (const other of this.chunks.keys()) {
      if (other.state === 'detached' && overlap(other.location, sink.location)) this.chunks.delete(other)
    }
  }

  /** A limbo slot of its own for each move (RC24). */
  limbo(): string {
    return '/$limbo/p' + this.moves++
  }

  hydration(): unknown {
    const container = this.owner.container
    if (this.state === undefined) this.state = container.untracked(() => container.getHydration().state)
    return this.state
  }

  atRoot(segments: readonly string[]): unknown {
    const container = this.owner.container
    return container.untracked(() => {
      let node: any = container.root
      for (const key of segments) node = node === null || typeof node !== 'object' ? undefined : node[key]
      return node
    })
  }

  private batchId(): number {
    const container = this.owner.container
    return container.untracked(() => container.batchId)
  }

  /**
   * Is a batch that holds this sink landing, its patches applied? (SK34) Inside the `entry` of a joint landing the
   * number of the container has not moved yet (SK38): the note that it was called says so.
   */
  isLanding(sink: SinkImpl): boolean {
    const landing = this.landing
    return landing !== null && landing.sinks.has(sink) && (landing.called || this.batchId() >= landing.id)
  }

  private idle(): void {
    if (this.calls > 0 || this.entering) throw new ProjectionOutputError('reentrant')
  }

  private ask(entry: () => unknown): unknown {
    this.entering = true
    try {
      return entry()
    } finally {
      this.entering = false
    }
  }

  /** The pending patches, taken as the batch of one landing (SK21). */
  private take(): Taken {
    const container = this.owner.container
    const { id, epoch } = container.untracked(() => ({ id: container.batchId + 1, epoch: container.epoch }))
    const chunks = this.chunks
    const patches: Patch[] = []
    for (const chunk of chunks.values()) for (const p of chunk.patches) patches.push(p)
    // taken before the landing: a reader that calls a sink while it wakes stages for the next one
    this.chunks = new Map()
    const batch = { id, origin: this.origin, patches: patches as Batch['patches'], ...(epoch === 0 ? {} : { epoch }) } as Batch
    return { id, batch, chunks, sinks: new Set(chunks.keys()) }
  }

  commit(land?: (batch: Batch) => void): Batch | null {
    this.idle()
    this.state = undefined
    if (this.chunks.size === 0) return null
    const { id, batch, sinks } = this.take()
    const outer = this.landing
    this.landing = { id, sinks, called: false }
    try {
      if (land === undefined) this.owner.applyBatch(batch)
      else land(batch)
    } catch (cause) {
      // SK27: by the number, what was thrown is a reader's, or nothing landed
      if (this.batchId() >= id) {
        for (const sink of sinks) sink.owns = true
        throw cause
      }
      this.reset()
      throw new ProjectionOutputError('commit', { cause })
    } finally {
      this.landing = outer
      // a reader that anchored a sink while it woke hydrated for this landing only
      this.state = undefined
    }
    if (this.batchId() < id) {
      this.reset()
      throw new ProjectionOutputError('reentrant')
    }
    for (const sink of sinks) sink.owns = true
    return batch
  }

  /** SK38, SK39: the pending patches and the owner's entry, in one write of the owner. */
  commitWith(entry: () => unknown): Batch | null {
    this.idle()
    // SK28: inside a transaction the step would be a nested level, its batch and its undo the outer step's
    if (this.owner.container.activity === 'transaction') throw new ProjectionOutputError('reentrant')
    // ruling P33: whatever is pending, and before `entry` is called; the pair is never landed in two writes
    if (typeof this.owner.writeStep !== 'function') throw new ProjectionOutputError('no-joint')
    this.state = undefined
    if (this.chunks.size === 0) {
      try {
        this.owner.reconcile(this.ask(entry))
      } finally {
        this.state = undefined
      }
      return null
    }
    const { id, batch, chunks, sinks } = this.take()
    const outer = this.landing
    const landing: Landing = { id, sinks, called: false }
    this.landing = landing
    let open = true
    const handed = (): unknown => {
      // ruling P33: a step Crafter had queued is refused, and so undone whole, the patches with it
      if (!open) throw new ProjectionOutputError('reentrant')
      landing.called = true
      return this.ask(entry)
    }
    try {
      this.owner.writeStep(batch.patches, handed)
    } catch (cause) {
      // SK39, 2: landed, and what was thrown is a reader's
      if (this.batchId() >= id) {
        for (const sink of sinks) sink.owns = true
        throw cause
      }
      // SK39, 3: a patch did not apply; ruling P25: never by the code alone, `entry` may throw the same
      if (!landing.called && (cause as { code?: unknown } | null | undefined)?.code === 'BAD_PATCH') {
        this.reset()
        throw new ProjectionOutputError('commit', { cause })
      }
      // SK39, 4: the entry is at fault; the patches wait for the next landing
      this.chunks = chunks
      throw cause
    } finally {
      open = false
      this.landing = outer
      this.state = undefined
    }
    // SK39, 5: an `entry` that was asked for ran its step, and a step that changes nothing has no batch
    if (this.batchId() < id && !landing.called) {
      this.reset()
      throw new ProjectionOutputError('reentrant')
    }
    for (const sink of sinks) sink.owns = true
    // ruling P35: with no batch out, the id was never taken and the next landing has it
    return this.batchId() < id ? null : batch
  }

  reset(): void {
    this.idle()
    this.chunks = new Map()
    this.state = undefined
    for (const sink of this.sinks) sink.unanchor()
  }
}

export function attachRepresentation(owner: OwnerSurface, options?: OutputOptions): Output {
  return new OutputImpl(owner, options?.origin ?? 'projections')
}
