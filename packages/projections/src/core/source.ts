/**
 * The copy of one source (spec/VIEWS.md, SR1 to SR4, SR6, SR8): its state, its slots in order and one item wire per
 * slot, the current one. No value of before is kept.
 */
import { badRoute, ProjectionInternalError, unknownKey } from './errors'
import { deepFreeze, isCollectionWire, isRecord, permute } from './wire'

/** A slot, in a doubly linked list: a structural patch costs no walk of the source (FD1). */
export interface Slot {
  readonly id: string
  wire: unknown
  /** the item value of `valueWire`, a shortcut for the cut and never a second identity (SR5) */
  value: unknown
  /** the wire `value` was made from; both `undefined` until the cut needs it and after a write (SR2) */
  valueWire: unknown
  /** the position in the source (SR6), stale after a structural patch until renumbered: read only through `Source.rank` */
  rank: number
  prev: Slot | null
  next: Slot | null
}

/** What a source tells a projection that links to it (ruling V2). */
export interface Linker {
  copyGone(unloaded: boolean): void
}

/** Every slot is made here, with one shape. */
const newSlot = (id: string, wire: unknown): Slot =>
  ({ id, wire, value: undefined, valueWire: undefined, rank: 0, prev: null, next: null })

/** A collection wire that was read and can be installed. */
export interface Collection {
  readonly kind: 'list' | 'map'
  readonly numberKeys: boolean
  readonly ids: readonly string[]
  readonly wires: readonly unknown[]
}

const itemId = (wire: unknown): string | undefined => (isRecord(wire) && typeof wire.$id === 'string' ? wire.$id : undefined)

/** A node at or above the path of a source that left: what names it on its way, and where it left. */
export interface Departure {
  readonly token: unknown
  readonly from: string
}

/** The collection a wire holds, or `undefined` when it is not the wire of a list nor of a map that can be copied. */
export function readCollection(wire: unknown): Collection | undefined {
  if (!isCollectionWire(wire)) return undefined
  const w = wire as Record<string, any>
  const kind = Array.isArray(w.$list) ? 'list' : 'map'
  const entries: any[] = kind === 'list' ? w.$list : w.$map
  if (w.$keys !== undefined && (kind !== 'map' || w.$keys !== 'number')) return undefined
  const ids: string[] = []
  const wires: unknown[] = []
  const slots = new Set<string>()
  const items = new Set<string>()
  for (const entry of entries) {
    if (!isRecord(entry)) return undefined
    const id: unknown = kind === 'list' ? entry.$id : entry.$key
    if (typeof id !== 'string' || slots.has(id) || entry.value === undefined) return undefined
    slots.add(id)
    if (kind === 'map') {
      // SR8: the key of a row is the `$id` of the item wire, so there is one, and it names one slot
      const item = itemId(entry.value)
      if (item === undefined || items.has(item)) return undefined
      items.add(item)
    }
    ids.push(id)
    wires.push(entry.value)
  }
  return { kind, numberKeys: w.$keys === 'number', ids, wires }
}

export class Source {
  state: 'unloaded' | 'present' | 'absent' = 'unloaded'
  private kind: 'list' | 'map' = 'list'
  private numberKeys = false
  private readonly slots = new Map<string, Slot>()
  private head: Slot | null = null
  private tail: Slot | null = null
  /** the `$id` of the items of a map source (SR8) */
  private readonly items = new Set<string>()
  /** whether the `rank` of every slot is its position: they are numbered again at the first comparison that follows a
   * structural patch (SR6) */
  private ranked = false
  /** FD5: set aside with the first node that left, in the batch being fed; `later` are those that left after it */
  aside: (Departure & { readonly later: Departure[] }) | null = null
  /** SR7: the resolver answered for the whole collection in the batch being fed */
  resolved = false
  /** FD4: the slots a batch touched since the last flush, in the order first recorded; `true`: rank-dirty */
  readonly dirty = new Map<string, boolean>()
  /** FD4, SR8: for a map, the `$id` each dirty slot held at the last flush, `null` when it was not there */
  readonly was = new Map<string, string | null>()
  /** FD4: a `reorder` at the path since the last flush */
  reordered = false
  /** ruling V2: a copy was installed or lost since the `live` projections of the source were last told */
  replaced = false
  /** ruling W1: the first internal error since the last flush, for that flush to report */
  failure: { readonly kind: 'unknown-key' | 'route'; readonly error: unknown } | null = null
  /** SR2: the projections that read the source through a link and not as their main source; `null` for none */
  linkers: Linker[] | null = null
  /** what starts every path under the source (FD2), made once */
  readonly prefix: string

  constructor(readonly path: string) {
    this.prefix = path + '/'
  }

  get isMap(): boolean {
    return this.kind === 'map'
  }

  /** the first slot in the order of the source (SR6) */
  get first(): Slot | null {
    return this.head
  }

  find(id: string): Slot | undefined {
    return this.slots.get(id)
  }

  /** FL4: once every projection of the source has run. */
  clearDirty(): void {
    this.dirty.clear()
    this.was.clear()
    this.reordered = false
  }

  /** `held`: the item wire the slot holds before the patch, `undefined` for an arrival. */
  private mark(id: string, rankDirty: boolean, held: unknown): void {
    const first = !this.dirty.has(id)
    // the first recording since the last flush sees the slot as that flush left it
    if (first && this.kind === 'map') this.was.set(id, itemId(held) ?? null)
    // setting a key that is there keeps its place in the map: the order of the first recordings
    if (first || rankDirty) this.dirty.set(id, rankDirty)
  }

  private drop(): void {
    this.clearDirty()
    this.slots.clear()
    this.items.clear()
    this.head = this.tail = null
    this.ranked = false
    this.numberKeys = false
  }

  /** The copy is dropped and the source waits for a snapshot (LC6, IE3, SR7). */
  unload(): void {
    this.drop()
    this.state = 'unloaded'
    this.replaced = true
    this.aside = null
    this.resolved = false
  }

  /** An internal error (IE3): the copy is dropped. Whatever is not an unknown key is `route` (IE2). */
  fail(error: unknown): void {
    if (this.failure === null) {
      const unknown = error instanceof ProjectionInternalError && error.kind === 'unknown-key'
      this.failure = { kind: unknown ? 'unknown-key' : 'route', error }
    }
    this.unload()
  }

  absent(): void {
    this.drop()
    this.state = 'absent'
    this.aside = null
  }

  /** The collection becomes the copy; its wire becomes the engine's (SR4). */
  install(collection: Collection, wire: unknown): void {
    deepFreeze(wire)
    this.drop()
    this.state = 'present'
    this.replaced = true
    this.aside = null
    this.kind = collection.kind
    this.numberKeys = collection.numberKeys
    for (let i = 0; i < collection.ids.length; i++) {
      this.link(newSlot(collection.ids[i], collection.wires[i]), this.tail)
      if (collection.kind === 'map') this.items.add(itemId(collection.wires[i])!)
    }
  }

  /** A value that arrived at or above the path (FD5): a list or a map loads, anything else makes the source absent. */
  receive(value: unknown): void {
    if (!isCollectionWire(value)) return this.absent()
    const collection = readCollection(value)
    if (collection === undefined) throw badRoute('a collection that cannot be copied')
    this.install(collection, value)
  }

  /** The collection read back, in the form `load` takes; each value is the item wire held. */
  wire(): unknown {
    if (this.state !== 'present') return this.state === 'absent' ? null : undefined
    const map = this.kind === 'map'
    const entries: unknown[] = []
    for (let s = this.head; s !== null; s = s.next) entries.push(map ? { $key: s.id, value: s.wire } : { $id: s.id, value: s.wire })
    if (!map) return { $list: entries }
    return this.numberKeys ? { $map: entries, $keys: 'number' } : { $map: entries }
  }

  /** The position of a slot in the order of the source (SR6). */
  rank(id: string): number {
    if (!this.ranked) {
      let i = 0
      for (let s = this.head; s !== null; s = s.next) s.rank = i++
      this.ranked = true
    }
    return this.slot(id).rank
  }

  private link(slot: Slot, after: Slot | null): void {
    slot.prev = after
    slot.next = after === null ? this.head : after.next
    if (slot.next === null) this.tail = slot
    else slot.next.prev = slot
    if (after === null) this.head = slot
    else after.next = slot
    this.slots.set(slot.id, slot)
    this.ranked = false
  }

  private unlink(slot: Slot): void {
    if (slot.prev === null) this.head = slot.next
    else slot.prev.next = slot.next
    if (slot.next === null) this.tail = slot.prev
    else slot.next.prev = slot.prev
    this.slots.delete(slot.id)
    this.ranked = false
  }

  slot(id: string): Slot {
    const s = this.slots.get(id)
    if (s === undefined) throw unknownKey(`slot "${id}"`)
    return s
  }

  /** The slot an arrival would follow; throws when the copy cannot take it (IE1, IE2). */
  checkArrival(id: string, after: string | null | undefined, keys: unknown): Slot | null {
    if (this.slots.has(id)) throw badRoute(`slot "${id}" is already held`)
    if (keys !== undefined && (this.kind !== 'map' || keys !== 'number')) throw badRoute('"keys" on a source that is no map')
    if (after === undefined) throw badRoute('an insertion with no "after"')
    return after === null ? null : this.slot(after)
  }

  private take(item: unknown): void {
    const id = itemId(item)
    if (id === undefined) throw badRoute('a map element without $id')
    if (this.items.has(id)) throw badRoute(`two slots of a map with the $id "${id}"`)
    this.items.add(id)
  }

  /** `add`, or the arriving end of a `move`, at `P/<slot>`. `wire` is already frozen. */
  insert(id: string, wire: unknown, after: string | null | undefined, keys: unknown): void {
    const prev = this.checkArrival(id, after, keys)
    if (this.kind === 'map') this.take(wire)
    if (keys !== undefined) this.numberKeys = true
    this.link(newSlot(id, wire), prev)
    this.mark(id, true, undefined)
  }

  remove(id: string): unknown {
    const s = this.slot(id)
    this.unlink(s)
    if (this.kind === 'map') this.items.delete(itemId(s.wire)!)
    this.mark(id, false, s.wire)
    return s.wire
  }

  /** The item wire of a held slot becomes `wire`, already frozen. */
  write(s: Slot, wire: unknown): void {
    if (this.kind === 'map' && itemId(s.wire) !== itemId(wire)) {
      this.items.delete(itemId(s.wire)!)
      this.take(wire)
    }
    this.mark(s.id, false, s.wire)
    s.wire = wire
    // nothing of the wire before is kept (SR2)
    s.value = s.valueWire = undefined
  }

  /** The collection is there: the feed has checked it (IE1). */
  reorder(order: readonly string[]): void {
    const all: Slot[] = []
    for (let s = this.head; s !== null; s = s.next) all.push(s)
    const ordered = permute<Slot>(all, s => s.id, order)
    this.head = this.tail = null
    for (const s of ordered) this.link(s, this.tail)
    this.reordered = true
  }
}
