/**
 * Nodes: models, and the three collections (list, map, set) held as doubly linked cells.
 * A collection keeps a header (head, tail, length), a local index key -> cell, and copy-on-write state per cell and
 * per header (see Core.touchCell / touchHead): a write costs O(what it changes), not O(size).
 */
import type { Core } from './core'
import type { Obs } from './observe'
import { CrafterError, RT } from './schema'
import { isRec, numKeyText, primVal, replacesOccupant } from './leaf'
import type { Pending, RCtx } from './reconcile'
import type { Why } from './descent'

export class Chan {
  observers: Set<Obs> | null = null
  stamp = 0
  bstep = -1
  /** The stamp before the first bump of the step (given back by a rollback). */
  ostamp = 0
  /** Number of computed values that hold this channel as a source (they are not in `observers` while idle). */
  watch = 0
  /** Key (kind 1) and position (kind 2) channels of a collection are listed in it and freed when unused. */
  owner: Coll | null = null
  kind = 0
  hkey: string | number = ''
  listed = true
  /** The node that owned this channel died (Core.release): an autorun that still lists it ignores it. */
  dead = false
  /** Run id of the last observer that recorded this channel, and the flag of the binding at the end of a run (observe.ts). */
  lastBy = 0
  /** Index in the sources of that observer (a repeated read of a computed value; unused by a channel, which sees nothing). */
  lastIdx = 0
  dv = 0
  /** Descent of an instance assignment (descent.ts): the channel of the new node that takes the readers of this one, for the length of the commit. */
  to: Chan | null = null
}

/** Index of `prop` in the notebook of the node (its old value is the next word), or -1. Only read while `$vstep` is the step in progress. */
export function touchedAt(n: ModelNode, prop: string): number {
  const tl = n.$touched
  for (let i = 0, e = n.$tn; i < e; i += 2) if (tl[i] === prop) return i
  return -1
}

export class ModelNode {
  // (an initialiser on each: every instance takes its properties in one order, and an observable one has them own before its core is set)
  $c: Core = undefined as any
  $t: RT = undefined as any
  $id: string = undefined as any
  /** Resolved type of each field, shared by the instances of a type (filled lazily, see Core.fieldOf). */
  declare $fr: Record<string, RT>
  $parent: Node | null = null
  $pkey: string | null = null
  $live = true
  $v: Record<string, any> = {}
  /**
   * The notebook of the node for step `$vstep`: pairs (prop, value before the step), `$tn` words in use. The array is kept
   * from step to step: a first write of the node in a step allocates nothing.
   */
  $touched: any[] = []
  $tn = 0
  $vstep = -1
  /**
   * What names the place and the new node when a replacement killed this node (descent.ts, H12b): a `Why` when the pair was
   * walked, else the id of the new node (the place is `$oldParent` / `$oldPkey`, the message is built when it is thrown).
   */
  $why: Why | string | null = null
  $chans: Map<string, Chan> | null = null
  $linkStep = -1
  $oldParent: Node | null = null
  $oldPkey: string | null = null
  /** Inverse index: the reference slots that point at this node (kept in the notebook through the journal). */
  $refs: RefList | null = null
  /** The reference slots held by this node, one object per prop (created lazily). */
  $rs: Map<string, RefSlot> | null = null
  /** Number of the step in which the commit already scanned this node as dying. */
  $dstep = -1
  /** Open shape (observable()): `$t` is a private layout of this node (pending types fixed, added keys); `$ot` is the layout at the start of the step. */
  $open = false
  $ot: RT | null = null
  $lstep = -1

  $check(): void {
    if (!this.$live) throw new CrafterError('DEAD_INSTANCE', this.$c ? this.$c.deadMessage(this) : 'this instance is dead')
  }
}

/**
 * Base of the classes of `observable()`: the Proxy of the added keys sits behind the whole chain (object, class, this
 * base, Proxy), see open.ts. Never the base of a declared model.
 */
export class ObsNode extends ModelNode {}
ObsNode.prototype.$check = ModelNode.prototype.$check
/** The signature a node was built from (its class's type): a private layout points at it. */
export const sigOfNode = (x: ModelNode): RT => (x.$open ? x.$t.base : x.$t)

/** A reference field of a model node: an entry of the inverse index (target -> referring slots). */
export class RefSlot {
  /** Place in the list of the target it is recorded in (-1: in none). A slot is in one target's list at a time. */
  pos = -1
  constructor(readonly n: ModelNode, readonly prop: string) {}
}

/**
 * The referrers of a node, in the order they were recorded (what a `Set` gave). Writing or retargeting a reference is
 * O(1) amortised whatever the number of referrers: a `Set` that sees the same key deleted and added again keeps a
 * tombstone per round in the chain of that key, and every later `has` / `add` walks them. Here a removal leaves a hole
 * (the slot knows its place, no search), holes are dropped when they exceed the entries plus 16, and a hole at the end goes at once.
 */
export class RefList {
  private a: (RefSlot | null)[] = []
  size = 0

  has(s: RefSlot): boolean {
    return s.pos >= 0 && this.a[s.pos] === s
  }

  add(s: RefSlot): void {
    s.pos = this.a.length
    this.a.push(s)
    this.size++
  }

  delete(s: RefSlot): boolean {
    const a = this.a
    const p = s.pos
    if (p < 0 || a[p] !== s) return false
    s.pos = -1
    this.size--
    if (p === a.length - 1) {
      a.pop()
      while (a.length > 0 && a[a.length - 1] === null) a.pop()
    } else a[p] = null
    if (a.length > 2 * this.size + 16) this.compact()
    return true
  }

  /** The referrers, in the order they were recorded. */
  toArray(): RefSlot[] {
    const out: RefSlot[] = []
    for (const s of this.a) if (s !== null) out.push(s)
    return out
  }

  private compact(): void {
    const b: (RefSlot | null)[] = []
    for (const s of this.a) {
      if (s !== null) {
        s.pos = b.length
        b.push(s)
      }
    }
    this.a = b
  }
}

/** One element of a collection. `cs` is the number of the step that already holds the old state (o*). */
export class Cell {
  prev: Cell | null = null
  next: Cell | null = null
  ord = 0
  live = false
  cs = -1
  op: Cell | null = null
  on: Cell | null = null
  ov: any = undefined
  ol = false
  oo = 0
  /** Serial of the nested transaction in which the state of this cell was last logged (0: never; see Core.logCell). */
  declare lg: number
  constructor(readonly key: string, public v: any) {
    // a plain assignment, as the other fields are under the build of the package (no `useDefineForClassFields`)
    this.lg = 0
  }
}

const DEAD: any = { dead: true }

/**
 * Key -> cell index of a collection. A removed key stays in the Map under a marker: a key that is deleted and set again
 * leaves a growing chain of holes in V8's Map. The Map is rebuilt when the markers outnumber the live keys by 16.
 */
export class Idx<V = Cell> {
  private m = new Map<string, any>()
  private dead = 0
  private live = 0
  get(k: string): V | undefined {
    const o = this.m.get(k)
    return o === DEAD ? undefined : o
  }
  has(k: string): boolean {
    const o = this.m.get(k)
    return o !== undefined && o !== DEAD
  }
  set(k: string, v: V): this {
    const o = this.m.get(k)
    if (o === DEAD) this.dead--
    if (o === undefined || o === DEAD) this.live++
    this.m.set(k, v)
    return this
  }
  delete(k: string): boolean {
    const o = this.m.get(k)
    if (o === undefined || o === DEAD) return false
    this.m.set(k, DEAD)
    this.live--
    this.dead++
    if (this.dead > this.live + 16) this.sweep()
    return true
  }
  /** Removes a key for good, with no marker: for a key that dies and does not come back by itself (a node killed in a commit). */
  drop(k: string): void {
    const o = this.m.get(k)
    if (o === undefined) return
    this.m.delete(k)
    if (o === DEAD) this.dead--
    else this.live--
  }
  private sweep(): void {
    const n = new Map<string, any>()
    for (const [k, v] of this.m) if (v !== DEAD) n.set(k, v)
    this.m = n
    this.dead = 0
  }
}

/**
 * Id -> node index of the core, through a slot number. The Map holds numbers and the nodes sit in an array whose slot is
 * emptied at the removal (its number goes on a free list): a table that V8 leaves behind when it rehashes the Map after
 * deletions then retains no dead node. `delete` leaves a marker in the Map (see below), `drop` leaves none.
 */
export class SlotIdx<V> {
  private m = new Map<string, number>()
  private a: (V | undefined)[] = []
  private free: number[] = []
  private dead = 0
  private live = 0
  get(k: string): V | undefined {
    const i = this.m.get(k)
    return i === undefined || i < 0 ? undefined : this.a[i]
  }
  has(k: string): boolean {
    const i = this.m.get(k)
    return i !== undefined && i >= 0
  }
  /** `set` for a key that must not be live: false (nothing written) when it is, one look-up instead of `has` then `set`. */
  add(k: string, v: V): boolean {
    let i = this.m.get(k)
    if (i !== undefined && i >= 0) return false
    if (i !== undefined) this.dead--
    i = this.free.length > 0 ? (this.free.pop() as number) : this.a.length
    this.m.set(k, i)
    this.live++
    this.a[i] = v
    return true
  }
  set(k: string, v: V): this {
    let i = this.m.get(k)
    if (i === undefined || i < 0) {
      if (i !== undefined) this.dead--
      i = this.free.length > 0 ? (this.free.pop() as number) : this.a.length
      this.m.set(k, i)
      this.live++
    }
    this.a[i] = v
    return this
  }
  /**
   * A removed key stays in the Map under a marker (-1), as in `Idx`: an id given back by an abandoned or rolled-back birth
   * is taken again by the next one, and a key deleted and set again leaves a growing chain of holes in V8's Map (a refused
   * step that created nodes cost 70 us more). The Map is rebuilt when the markers outnumber the live keys by 16.
   */
  delete(k: string): boolean {
    const i = this.m.get(k)
    if (i === undefined || i < 0) return false
    this.m.set(k, -1)
    this.a[i] = undefined
    this.free.push(i)
    this.live--
    this.dead++
    if (this.dead > this.live + 16) this.sweep()
    return true
  }
  /** Removes a key for good, with no marker: for a node that dies and does not come back by itself (as `Idx.drop`). */
  drop(k: string): void {
    const i = this.m.get(k)
    if (i === undefined) return
    this.m.delete(k)
    if (i < 0) this.dead--
    else {
      this.live--
      this.a[i] = undefined
      this.free.push(i)
    }
  }
  private sweep(): void {
    const n = new Map<string, number>()
    for (const [k, i] of this.m) if (i >= 0) n.set(k, i)
    this.m = n
    this.dead = 0
  }
}

export abstract class Coll {
  $c!: Core
  $kind!: 'list' | 'map' | 'set'
  $item!: RT
  $owner!: ModelNode
  $prop!: string
  /** Step in which this collection was created or dropped (open shape): its cells are carried by the wire form of its slot, not by patches of their own. */
  $bs = -1
  $head: Cell | null = null
  $tail: Cell | null = null
  $len = 0
  $idx = new Idx()
  /** Cells removed during the current step (a re-added key takes its cell back). */
  $gone = new Map<string, Cell>()
  /** Cells touched during the current step. */
  $cells: Cell[] = []
  $hs = -1
  /** Serial of the nested transaction in which the header was last logged (0: never; see Core.logHead). */
  $lg = 0
  $oh: Cell | null = null
  $ot: Cell | null = null
  $olen = 0
  /**
   * Lazy position index, kept in list order by the structural writes while it exists (`null` = not built; a rollback
   * drops it). A cell is found in it by binary search on its order label.
   */
  $pos: Cell[] | null = null
  /** Named channels: `len`, `order`, `vals`. */
  $chans: Map<string, Chan> | null = null
  /** Key channels (by key) and position channels (by index), held apart and freed when nobody observes them. */
  $kch: Map<string, Chan> | null = null
  /** Presence channels (`has(k)` of a map), apart from the key channels: a value replaced at a key does not wake them. */
  $hch: Map<string, Chan> | null = null
  /** The step in which this collection was noted as having lost an element (descent.ts, `notePlace`). */
  $rstep = -1
  $pch: Map<number, Chan> | null = null
  /** Highest index of a position channel (a bound for the scans). */
  $pmax = -1
  /** Positions changed in the current step: the hull [$plo, $phi] and the cell before $plo, as it was and is. */
  $plo = Infinity
  $phi = -1
  $pre: Cell | null = null
  /** A structural write of the step was not recorded in the hull (position channel created mid-step). */
  $punt = false
  get $hasP(): boolean {
    return this.$pch !== null && this.$pch.size > 0
  }
  /** Removes an unused key or position channel from its map. */
  $drop(ch: Chan): void {
    ch.listed = false
    if (ch.kind === 1) this.$kch?.delete(ch.hkey as string)
    else if (ch.kind === 3) this.$hch?.delete(ch.hkey as string)
    else {
      this.$pch?.delete(ch.hkey as number)
      if (this.$pch && this.$pch.size === 0) this.$pmax = -1
    }
  }
  get $live(): boolean {
    return this.$owner.$live
  }
  $check(): void {
    if (!this.$owner.$live) throw new CrafterError('DEAD_INSTANCE', this.$c ? this.$c.deadMessage(this.$owner) : 'this instance is dead')
  }
}
export type Node = ModelNode | Coll

export const isModel = (x: any): x is ModelNode => x instanceof ModelNode
export const isPrimRT = (r: RT): boolean => r.kind === 'str' || r.kind === 'num' || r.kind === 'bool'

interface Entry { key: string; v: any; ent?: Pending }

// ---------------------------------------------------------------------------------------------------
// list

export class ListNode extends Coll {
  private rd(): Core { this.$check(); return this.$c }
  get length(): number {
    this.rd().track(this, 'len')
    return this.$len
  }
  at(i: number): any {
    const c = this.rd()
    c.trackPos(this, i)
    return c.cellAt(this, i)?.v
  }
  /**
   * The element of this list that has this id (choice 63): one lookup in the id index. The reader is subscribed to the key
   * channel of the id (the same channel as a map's key: it is created by this read only, so a list nobody reads by id pays
   * nothing on its writes), woken when a cell of that id arrives or leaves, never by a move or by another element.
   */
  getById(id: any): any {
    const c = this.rd()
    if (typeof id !== 'string') return undefined
    c.trackKey(this, id)
    const v = this.$idx.get(id)?.v
    return isModel(v) ? v : undefined
  }
  /** `splice(index, 1, item)` said plainly (choice 64): checked index, the same instance is no change. */
  replaceAt(index: number, item: any): any {
    const c = this.wr()
    this.range(c, index, this.$len - 1)
    const cur = c.cellAt(this, index)!
    if (isModel(item) && cur.v === item) return item
    return this.splice(index, 1, item)[0]
  }
  indexOf(x: any): number {
    const c = this.rd()
    c.track(this, 'order')
    if (isModel(x)) {
      const cell = this.$idx.get(x.$id)
      return cell && cell.v === x ? c.posOf(this, cell) : -1
    }
    let i = 0
    for (let t = this.$head; t; t = t.next, i++) if (Object.is(t.v, x)) return i
    return -1
  }
  toArray(): any[] {
    this.rd().track(this, 'order')
    const out: any[] = []
    for (let t = this.$head; t; t = t.next) out.push(t.v)
    return out
  }
  [Symbol.iterator](): Iterator<any> {
    return this.toArray()[Symbol.iterator]()
  }

  private wr(): Core {
    const c = this.$c
    c.assertStep()
    this.$check()
    return c
  }
  private prep(c: Core, x: any, sameListOk: boolean, ctx?: RCtx): Entry {
    if (x === undefined || x === null) c.fail('INVALID_VALUE', 'a list does not hold null or undefined')
    if (this.$item.kind === 'model') {
      // plain data is an entry (choice 55): the node it stands for is matched now, its content given once it is in place
      let ent: Pending | undefined
      if (isRec(x)) {
        ent = c.entryFor(this, x, null, ctx)
        x = ent.node
      }
      if (!isModel(x) || sigOfNode(x) !== this.$item) c.fail('INVALID_VALUE', 'wrong instance type for this list')
      if (x.$parent === this && !sameListOk) c.fail('ALREADY_IN_LIST', 'the list already holds this instance')
      // an instance item leaves its place for this list: the map that holds it keeps the rank of its keys (spec section 5)
      if (ent === undefined && ctx !== undefined) c.rcSnap(ctx, x)
      return { key: x.$id, v: x, ent }
    }
    const w = primVal(this.$item, x)
    if (w === undefined) c.fail('INVALID_VALUE', 'invalid list item')
    const key = c.newId()
    if (this.$idx.has(key)) c.fail('DUPLICATE_ID', `id "${key}" is already held by the list`)
    return { key, v: w }
  }
  /** The names of the items of one call: read only when an item is an entry (instances alone name nothing that matters). */
  private namesOf(c: Core, items: any[]): RCtx | undefined {
    if (this.$item.kind !== 'model') return undefined
    for (let i = 0; i < items.length; i++) if (isRec(items[i])) return c.itemsCtx(this.$item, items)
    return undefined
  }
  private range(c: Core, i: number, max: number): void {
    if (!Number.isInteger(i) || i < 0 || i > max) c.fail('INVALID_VALUE', `index ${i} is out of range`)
  }
  /**
   * Places the items one after the other (as the same calls written by hand would): each one is matched (minting its id),
   * attached, inserted, and given its content (minting the ids of its own nodes) before the next is read, so the ids
   * come depth first. `pre` holds the items already matched by the caller (`splice`), `undefined` for the others.
   */
  private put(c: Core, after: Cell | null, items: any[], ctx: RCtx | undefined, pre?: Array<Entry | undefined>): void {
    let refs: RCtx | null = null
    for (let i = 0; i < items.length; i++) {
      const e = (pre !== undefined && pre[i]) || this.prep(c, items[i], false, ctx)
      if (isModel(e.v)) {
        if (e.v.$parent === this) c.fail('ALREADY_IN_LIST', 'the list already holds this instance')
        c.attach(e.v, this, e.key, this.$owner)
      }
      after = c.insertCell(this, e.key, e.v, after)
      if (e.ent) {
        c.fillContent(e.ent)
        refs = e.ent.ctx
      }
    }
    // the references of the entries, once every item is in place (the names are shared by the call)
    if (refs !== null) c.rcRefs(refs)
  }

  /*
   * The three methods below serve a call whose items are no entry (instances of the item type, or primitives): the shape
   * `push` always had, with nothing of the reconciliation (no names, no entry, no content to give). Hot path of `push`:
   * versions that shared `prep` with the entries (or placed the items one by one in a larger `put`) measured about a
   * microsecond slower in the bench (D7-PUSHPOP.md); keep them apart and small.
   */
  private prepPlain(c: Core, x: any, sameListOk: boolean): Entry {
    if (x === undefined || x === null) c.fail('INVALID_VALUE', 'a list does not hold null or undefined')
    if (this.$item.kind === 'model') {
      if (!isModel(x) || sigOfNode(x) !== this.$item) c.fail('INVALID_VALUE', 'wrong instance type for this list')
      if (x.$parent === this && !sameListOk) c.fail('ALREADY_IN_LIST', 'the list already holds this instance')
      return { key: x.$id, v: x }
    }
    const w = primVal(this.$item, x)
    if (w === undefined) c.fail('INVALID_VALUE', 'invalid list item')
    const key = c.newId()
    if (this.$idx.has(key)) c.fail('DUPLICATE_ID', `id "${key}" is already held by the list`)
    return { key, v: w }
  }
  private placePlain(c: Core, items: any[]): Entry[] {
    // the shape `push` always had (prepare all, attach all); a fault of item i waits until the items before it are attached,
    // so that the first fault met gives its code (an ancestor is CYCLE even if a bad item follows)
    let fault: unknown
    let es: Entry[]
    try {
      es = items.map(x => this.prepPlain(c, x, false))
    } catch (err) {
      fault = err
      es = []
    }
    if (fault !== undefined) return this.placeUntilFault(c, items, fault)
    for (const e of es) {
      if (isModel(e.v)) {
        if (e.v.$parent === this) c.fail('ALREADY_IN_LIST', 'the list already holds this instance')
        c.attach(e.v, this, e.key, this.$owner)
      }
    }
    return es
  }
  /** Cold path of `placePlain`: some item is faulty; the items before it are prepared and attached in order first. */
  private placeUntilFault(c: Core, items: any[], fault: unknown): never {
    for (let i = 0; i < items.length; i++) {
      const e = this.prepPlain(c, items[i], false)
      if (isModel(e.v)) c.attach(e.v, this, e.key, this.$owner)
    }
    throw fault
  }
  private putPlain(c: Core, after: Cell | null, es: Entry[]): void {
    for (const e of es) after = c.insertCell(this, e.key, e.v, after)
  }
  push(...items: any[]): number {
    const c = this.wr()
    const ctx = this.namesOf(c, items)
    if (ctx !== undefined) this.put(c, this.$tail, items, ctx)
    else this.putPlain(c, this.$tail, this.placePlain(c, items))
    return this.$len
  }
  unshift(...items: any[]): number {
    const c = this.wr()
    const ctx = this.namesOf(c, items)
    if (ctx !== undefined) this.put(c, null, items, ctx)
    else this.putPlain(c, null, this.placePlain(c, items))
    return this.$len
  }
  insert(index: number, ...items: any[]): void {
    const c = this.wr()
    this.range(c, index, this.$len)
    const after = index === 0 ? null : c.cellAt(this, index - 1)!
    const ctx = this.namesOf(c, items)
    if (ctx !== undefined) this.put(c, after, items, ctx)
    else this.putPlain(c, after, this.placePlain(c, items))
  }
  pop(): any {
    const c = this.wr()
    return this.$tail ? c.removeCell(this, this.$tail).v : undefined
  }
  shift(): any {
    const c = this.wr()
    return this.$head ? c.removeCell(this, this.$head).v : undefined
  }
  splice(start: number, deleteCount?: number, ...items: any[]): any[] {
    const c = this.wr()
    const len = this.$len
    const s = start < 0 ? Math.max(len + start, 0) : Math.min(start, len)
    const del = deleteCount === undefined ? len - s : Math.max(0, Math.min(deleteCount, len - s))
    const ctx = this.namesOf(c, items)
    // the items that can name a node (instances, entries with a `$id`) are matched before the cells leave, as always; an
    // entry without `$id` is a new node, matched in its turn (its id is minted after the nodes of the items before it)
    // the first fault met gives its code: a fault of item i waits until the items before it are placed (an ancestor is CYCLE)
    const es: Array<Entry | undefined> = []
    let fault: unknown
    let faulty = -1
    for (let i = 0; i < items.length; i++) {
      const x = items[i]
      if (ctx !== undefined && isRec(x) && x.$id === undefined) { es.push(undefined); continue }
      try {
        es.push(this.prep(c, x, false, ctx))
      } catch (err) {
        fault = err
        faulty = i
        break
      }
    }
    let cell = s < len ? c.cellAt(this, s)! : null
    const afterCell = cell ? cell.prev : this.$tail
    const removed: any[] = []
    for (let k = 0; k < del; k++) {
      const nxt: Cell | null = cell!.next
      removed.push(c.removeCell(this, cell!).v)
      cell = nxt
    }
    if (faulty >= 0) {
      this.put(c, afterCell, items.slice(0, faulty), ctx, es)
      throw fault
    }
    this.put(c, afterCell, items, ctx, es)
    return removed
  }
  set(index: number, item: any): void {
    const c = this.wr()
    this.range(c, index, this.$len - 1)
    if (this.$len === 0) c.fail('INVALID_VALUE', 'index out of range')
    const cur = c.cellAt(this, index)!
    // plain data is an entry (choice 55): reconciled with the occupant of the position
    let ent: Pending | undefined
    if (this.$item.kind === 'model' && isRec(item)) {
      ent = c.entryFor(this, item, cur.v)
      item = ent.node
    }
    const e = this.prep(c, item, true)
    if (!isModel(e.v)) {
      if (Object.is(cur.v, e.v)) return
      c.noteAt(this, cur)
      c.touchCell(this, cur)
      cur.v = e.v
      c.bumpColl(this, { key: cur.key })
      return
    }
    if (!replacesOccupant(cur.v, e.v)) {
      if (ent) c.fillEntry(ent)
      return
    }
    let after: Cell | null = cur.prev
    if (e.v.$parent === this) {
      const xc = this.$idx.get(e.key)!
      if (after === xc) after = xc.prev
      c.removeCell(this, xc)
    } else {
      c.attach(e.v, this, e.key, this.$owner)
    }
    c.removeCell(this, cur)
    c.setLink(e.v, this, e.key)
    c.insertCell(this, e.key, e.v, after)
    if (ent) c.fillEntry(ent)
  }
  move(from: number, to: number): void {
    const c = this.wr()
    this.range(c, from, this.$len - 1)
    this.range(c, to, this.$len - 1)
    if (from === to) return
    const cell = c.cellAt(this, from)!
    const target = c.cellAt(this, to)!
    c.relink(this, cell, to > from ? target : target.prev)
  }
  swap(i: number, j: number): void {
    const c = this.wr()
    this.range(c, i, this.$len - 1)
    this.range(c, j, this.$len - 1)
    if (i === j) return
    const a = c.cellAt(this, Math.min(i, j))!
    const b = c.cellAt(this, Math.max(i, j))!
    const aPrev = a.prev
    if (a.next === b) {
      c.relink(this, b, aPrev)
    } else {
      c.relink(this, a, b)
      c.relink(this, b, aPrev)
    }
  }
  reverse(): void {
    const c = this.wr()
    const a: Cell[] = new Array(this.$len)
    let i = this.$len
    for (let t = this.$head; t; t = t.next) a[--i] = t
    c.reorder(this, a)
  }
  sort(compare: (a: any, b: any) => number): void {
    const c = this.wr()
    if (typeof compare !== 'function') c.fail('INVALID_VALUE', 'sort needs a comparator')
    const a: Cell[] = new Array(this.$len)
    let i = 0
    for (let t = this.$head; t; t = t.next) a[i++] = t
    // sorting a copy first: an error of the comparator leaves the list as it was
    a.sort((x, y) => compare(x.v, y.v))
    c.reorder(this, a)
  }
  clear(): void {
    const c = this.wr()
    while (this.$tail) c.removeCell(this, this.$tail)
  }
}

// ---------------------------------------------------------------------------------------------------
// map

export class MapNode extends Coll {
  /**
   * The keys are numbers (choice 56). The cells always hold the key as a text: `String(key)` for a number, which is the
   * segment of a path, the `$key` of the wire form and the `after` / `order` of the patches. A text map pays one test.
   */
  $num = false
  private rd(): Core { this.$check(); return this.$c }
  get size(): number {
    this.rd().track(this, 'len')
    return this.$len
  }
  /** The cell key of a key given to `get`, `has` or `delete`; null when the map cannot hold it (it finds nothing). */
  private find(k: any): string | null {
    return this.$num ? numKeyText(k) : typeof k === 'string' ? k : null
  }
  get(k: any): any {
    const c = this.rd()
    const s = this.find(k)
    if (s === null) return undefined
    c.trackKey(this, s)
    return this.$idx.get(s)?.v
  }
  has(k: any): boolean {
    const c = this.rd()
    const s = this.find(k)
    if (s === null) return false
    c.trackHas(this, s)
    return this.$idx.has(s)
  }
  keys(): IterableIterator<any> {
    this.rd().track(this, 'order')
    const out: any[] = []
    if (this.$num) for (let t = this.$head; t; t = t.next) out.push(Number(t.key))
    else for (let t = this.$head; t; t = t.next) out.push(t.key)
    return out[Symbol.iterator]()
  }
  values(): IterableIterator<any> {
    const c = this.rd()
    c.track(this, 'order')
    c.track(this, 'vals')
    const out: any[] = []
    for (let t = this.$head; t; t = t.next) out.push(t.v)
    return out[Symbol.iterator]()
  }
  entries(): IterableIterator<[any, any]> {
    const c = this.rd()
    c.track(this, 'order')
    c.track(this, 'vals')
    const out: Array<[any, any]> = []
    if (this.$num) for (let t = this.$head; t; t = t.next) out.push([Number(t.key), t.v])
    else for (let t = this.$head; t; t = t.next) out.push([t.key, t.v])
    return out[Symbol.iterator]()
  }
  [Symbol.iterator](): IterableIterator<[any, any]> {
    return this.entries()
  }
  forEach(fn: (v: any, k: any, m: any) => void): void {
    for (const [k, v] of this.entries()) fn(v, k, this)
  }
  private wr(): Core {
    const c = this.$c
    c.assertStep()
    this.$check()
    return c
  }
  set(key: any, x: any): this {
    const c = this.wr()
    const k = this.find(key)
    if (k === null) return c.fail('INVALID_VALUE', this.$num ? 'the keys of this map are finite numbers' : 'the keys of this map are strings')
    if (x === undefined || x === null) c.fail('INVALID_VALUE', 'a map does not hold null or undefined')
    const cur = this.$idx.get(k)
    if (this.$item.kind === 'model') {
      // plain data is an entry (choice 55): reconciled with the occupant of the key
      let ent: Pending | undefined
      if (isRec(x)) {
        ent = c.entryFor(this, x, cur ? cur.v : null)
        x = ent.node
      }
      if (!isModel(x) || sigOfNode(x) !== this.$item) c.fail('INVALID_VALUE', 'wrong instance type for this map')
      if (cur && !replacesOccupant(cur.v, x)) {
        if (ent) c.fillEntry(ent)
        return this
      }
      c.attach(x, this, k, this.$owner)
      const again = this.$idx.get(k)
      if (again) {
        c.setLink(again.v, null, null)
        c.touchCell(this, again)
        again.v = x
        c.bumpColl(this, { key: k, vals: true })
      } else c.insertCell(this, k, x, this.$tail)
      if (ent) c.fillEntry(ent)
      return this
    }
    const w = primVal(this.$item, x)
    if (w === undefined) c.fail('INVALID_VALUE', 'invalid map value')
    if (cur) {
      if (Object.is(cur.v, w)) return this
      c.touchCell(this, cur)
      cur.v = w
      c.bumpColl(this, { key: k, vals: true })
    } else c.insertCell(this, k, w, this.$tail)
    return this
  }
  delete(key: any): boolean {
    const c = this.wr()
    const k = this.find(key)
    if (k === null) return false
    const cur = this.$idx.get(k)
    if (!cur) return false
    c.removeCell(this, cur)
    return true
  }
  clear(): void {
    const c = this.wr()
    while (this.$tail) c.removeCell(this, this.$tail)
  }
}

// ---------------------------------------------------------------------------------------------------
// set

export class SetNode extends Coll {
  private rd(): Core { this.$check(); return this.$c }
  get size(): number {
    this.rd().track(this, 'len')
    return this.$len
  }
  has(v: any): boolean {
    this.rd().trackKey(this, String(v))
    return this.$idx.has(String(v))
  }
  values(): IterableIterator<any> {
    this.rd().track(this, 'order')
    const out: any[] = []
    for (let t = this.$head; t; t = t.next) out.push(t.v)
    return out[Symbol.iterator]()
  }
  keys(): IterableIterator<any> {
    return this.values()
  }
  [Symbol.iterator](): IterableIterator<any> {
    return this.values()
  }
  forEach(fn: (v: any, k: any, s: any) => void): void {
    for (const v of this.values()) fn(v, v, this)
  }
  add(v: any): this {
    const c = this.$c
    c.assertStep()
    this.$check()
    const w = primVal(this.$item, v)
    if (w === undefined) c.fail('INVALID_VALUE', 'invalid set value')
    if (!this.$idx.has(String(w))) c.insertCell(this, String(w), w, this.$tail)
    return this
  }
  delete(v: any): boolean {
    const c = this.$c
    c.assertStep()
    this.$check()
    const e = this.$idx.get(String(v))
    if (!e) return false
    c.removeCell(this, e)
    return true
  }
  clear(): void {
    const c = this.$c
    c.assertStep()
    this.$check()
    while (this.$tail) c.removeCell(this, this.$tail)
  }
}
