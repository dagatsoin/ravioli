/**
 * Kernel: steps, per-slot notebook (carnet), emission of patches, observers and computed values.
 * Collections are doubly linked cells with copy-on-write per cell and per header (see nodes.ts and
 * "Provisional decisions" in CRAFTER-PLAN.md): a write, a push, a move, a removal and the commit cost
 * O(what changes), not O(size of the collection).
 */
import { CrafterError, ErrorCode, resolve, RT } from './schema'
import { Cell, Chan, Coll, isModel, isPrimRT, ListNode, MapNode, ModelNode, Node, primOk, RefSlot, SetNode } from './nodes'
import { Autorun, Computed, Obs } from './observe'

export { Cell, Chan, Coll, isModel, ListNode, MapNode, ModelNode, SetNode }
export type { Node }

export type Patch =
  | { op: 'add'; path: string; value: any; after?: string | null }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: any }
  | { op: 'move'; from: string; path: string; after?: string | null }
export interface Batch { id: number; origin: string; patches: Patch[]; inverse?: Patch[] }

// ---------------------------------------------------------------------------------------------------
// observers

export { Computed } from './observe'
export type { Obs } from './observe'

// ---------------------------------------------------------------------------------------------------
// helpers

/** Gap between the order labels of consecutive cells when a collection is built or appended to. */
const GAP = 1024

const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')

/** Pure JSON only: plain objects, arrays, string, finite number, boolean, null. */
function jsonOk(v: any): boolean {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true
  if (typeof v === 'number') return Number.isFinite(v)
  if (Array.isArray(v)) return v.every(jsonOk)
  if (typeof v === 'object') {
    const p = Object.getPrototypeOf(v)
    if (p !== Object.prototype && p !== null) return false
    return Object.keys(v).every(k => jsonOk(v[k]))
  }
  return false
}

function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v)
    for (const k of Object.keys(v as any)) deepFreeze((v as any)[k])
  }
  return v
}

/** Slot content of a `custom` field: the live object and the last known state (immutable record). */
class CRec {
  constructor(readonly obj: any, readonly state: any) {}
}

/** Slot content of a `reference` field: the id, and the target instance (null only while a received batch is applied). */
class RRec {
  constructor(readonly id: string, public target: ModelNode | null) {}
}

/** A reference accepts `null` when it is `nullify` (or wrapped in `nullable`). */
function refNullable(r: RT): boolean {
  r = resolve(r)
  return r.kind === 'nullable' || r.options?.onDelete === 'nullify'
}

/** The type of a leaf field with `nullable` removed. */
function leafType(r: RT): RT {
  r = resolve(r)
  return r.kind === 'nullable' ? resolve(r.inner) : r
}

/** Net equality of two values of a leaf field (frozen with `compare: 'content'` compares the JSON). */
function sameLeaf(r: RT, a: any, b: any): boolean {
  if (Object.is(a, b)) return true
  const l = leafType(r)
  if (l.kind === 'reference') return a instanceof RRec && b instanceof RRec && a.id === b.id
  if (l.kind === 'custom') return a instanceof CRec && b instanceof CRec && JSON.stringify(a.state) === JSON.stringify(b.state)
  return l.kind === 'frozen' && l.options?.compare === 'content' && JSON.stringify(a) === JSON.stringify(b)
}

/** The wire form (and user snapshot) of a leaf value. */
function leafWire(r: RT, v: any): any {
  const l = leafType(r)
  if (l.kind === 'reference') return v === null ? null : { $ref: v.id }
  if (l.kind === 'opaque') return v === null ? null : { $opaque: l.name }
  if (l.kind === 'custom') return v === null ? null : { $custom: l.name, etat: v.state }
  return v
}

function lis(a: number[]): Set<number> {
  // indexes (in a) of a longest increasing subsequence
  const tails: number[] = []
  const prev: number[] = new Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (a[tails[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tails[lo - 1]
    tails[lo] = i
  }
  const out = new Set<number>()
  let k = tails.length ? tails[tails.length - 1] : -1
  while (k >= 0) {
    out.add(k)
    k = prev[k]
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// views (before / after)

interface Link { p: Node | null; k: string | null }
interface View {
  link(n: Node): Link
  leaf(n: ModelNode, prop: string): any
  cells(c: Coll): Cell[]
  live(t: Cell): boolean
  prev(t: Cell): Cell | null
  ord(t: Cell): number
  val(t: Cell): any
}

// ---------------------------------------------------------------------------------------------------
// the container core

export interface CoreOptions {
  origin?: string
  replica?: boolean
  inverse?: boolean
  onError?: (e: unknown) => void
}

export class Core {
  root!: ModelNode
  origin: string
  replica: boolean
  inverse: boolean
  onError: (e: unknown) => void
  idCounter = 0
  batchId = 0
  clock = 0
  stepNo = 0
  depth = 0
  doomed = false
  waking = false
  draining = false
  current: Obs | null = null
  /**
   * The notebook of the step: each slot keeps its own old state at its first write (`$old`, `o*` fields of the cells,
   * collection header, `$oldParent`, `Chan.ostamp`); these arrays list what was touched, so a rollback costs
   * O(slots touched). All are emptied at commit and after a rollback.
   */
  chansTouched: Chan[] = []
  /** Flat log of the inverse-index changes: (target, slot, added) triples. */
  refLog: any[] = []
  compLog: Array<{ comp: Computed; has: boolean; value: any; clock: number; sources: Map<Chan | Computed, any>; cstep: number }> = []
  linkTouched: ModelNode[] = []
  collsTouched: Coll[] = []
  modelsTouched: ModelNode[] = []
  born: ModelNode[] = []
  pending: Autorun[] = []
  queue: Array<() => void> = []
  subscribers: Array<(b: Batch) => void> = []
  autorunSeq = 0
  changed = new Set<Chan>()
  Classes = new Map<RT, any>()
  afterView: View
  beforeView: View

  constructor(options: CoreOptions) {
    this.origin = options.origin ?? 'o'
    this.replica = options.replica ?? false
    this.inverse = options.inverse ?? false
    this.onError = options.onError ?? ((e: unknown) => (globalThis as any).console.error(e))
    this.afterView = {
      link: n => (n instanceof ModelNode ? { p: n.$parent, k: n.$pkey } : { p: n.$owner, k: n.$prop }),
      leaf: (n, prop) => n.$v[prop],
      cells: c => {
        const out: Cell[] = []
        for (let t = c.$head; t; t = t.next) out.push(t)
        return out
      },
      live: t => t.live,
      prev: t => t.prev,
      ord: t => t.ord,
      val: t => t.v,
    }
    const s = (): number => this.stepNo
    this.beforeView = {
      link: n =>
        n instanceof ModelNode
          ? n.$linkStep === s() ? { p: n.$oldParent, k: n.$oldPkey } : { p: n.$parent, k: n.$pkey }
          : { p: n.$owner, k: n.$prop },
      leaf: (n, prop) => (n.$vstep === s() && prop in n.$old ? n.$old[prop] : n.$v[prop]),
      cells: c => {
        const out: Cell[] = []
        if (c.$hs !== s()) {
          for (let t = c.$head; t; t = t.next) out.push(t)
          return out
        }
        for (let t = c.$oh; t; t = t.cs === s() ? t.on : t.next) out.push(t)
        return out
      },
      live: t => (t.cs === s() ? t.ol : t.live),
      prev: t => (t.cs === s() ? t.op : t.prev),
      ord: t => (t.cs === s() ? t.oo : t.ord),
      val: t => (t.cs === s() ? t.ov : t.v),
    }
  }

  // ---- errors and guards ---------------------------------------------------------------------------

  fail(code: ErrorCode, message: string): never {
    if (this.depth > 0) this.doomed = true
    throw new CrafterError(code, message)
  }

  assertStep(): void {
    if (this.depth === 0) throw new CrafterError('WRITE_OUTSIDE_STEP', 'writes are only allowed inside a step')
  }

  newId(): string {
    return `${this.origin}-${++this.idCounter}`
  }

  /** After a hydration: the id counter goes beyond the largest suffix of this origin, so no id is made twice. */
  reserveIds(): void {
    const prefix = `${this.origin}-`
    const see = (id: string): void => {
      if (!id.startsWith(prefix)) return
      const rest = id.slice(prefix.length)
      if (/^\d+$/.test(rest) && Number(rest) > this.idCounter) this.idCounter = Number(rest)
    }
    const walk = (n: any): void => {
      if (n instanceof ModelNode) {
        see(n.$id)
        for (const prop of n.$t.keys as string[]) walk(n.$v[prop])
      } else if (n instanceof Coll) {
        // the cells of a list of primitives carry ids of their own
        for (let t = n.$head; t; t = t.next) {
          if (n.$kind === 'list') see(t.key)
          walk(t.v)
        }
      }
    }
    walk(this.root)
  }

  // ---- channels --------------------------------------------------------------------------------------

  chanOf(owner: { $chans: Map<string, Chan> | null }, name: string): Chan {
    const m = (owner.$chans ||= new Map())
    let ch = m.get(name)
    if (!ch) m.set(name, (ch = new Chan()))
    return ch
  }

  /** The reader registers the source; it is registered at the source when the observer ends (see observe.ts). */
  track(owner: { $chans: Map<string, Chan> | null }, name: string): void {
    const o = this.current
    if (o) o.sources.set(this.chanOf(owner, name), undefined)
  }

  /** Reads the cell of a key (map, set): its own channel, kept by key. */
  trackKey(c: Coll, key: string): void {
    const o = this.current
    if (!o) return
    const m = (c.$kch ||= new Map())
    let ch = m.get(key)
    if (!ch) {
      m.set(key, (ch = new Chan()))
      ch.owner = c
      ch.kind = 1
      ch.hkey = key
    }
    o.sources.set(ch, undefined)
  }

  /** Reads the occupant of a position (list): its own channel, kept by index, apart from the keyed ones. */
  trackPos(c: Coll, i: number): void {
    const o = this.current
    if (!o || !Number.isInteger(i) || i < 0) return
    const m = (c.$pch ||= new Map())
    let ch = m.get(i)
    if (!ch) {
      // positions written earlier in this step were not recorded: the commit compares the whole list
      if (m.size === 0 && c.$hs === this.stepNo) c.$punt = true
      m.set(i, (ch = new Chan()))
      ch.owner = c
      ch.kind = 2
      ch.hkey = i
      if (i > c.$pmax) c.$pmax = i
    }
    o.sources.set(ch, undefined)
  }

  // ---- registration of the observers at their sources -----------------------------------------------

  /** Key and position channels left without observer are freed at the next quiet moment (never while an observer runs). */
  freeCand: Chan[] = []

  addObs(ch: Chan, o: Obs): void {
    ;(ch.observers ||= new Set()).add(o)
  }
  delObs(ch: Chan, o: Obs): void {
    if (ch.observers && ch.observers.delete(o) && ch.owner && ch.observers.size === 0 && ch.watch === 0) this.freeCand.push(ch)
  }
  pin(ch: Chan): void {
    ch.watch++
  }
  unpin(ch: Chan): void {
    if (--ch.watch === 0 && ch.owner && (!ch.observers || ch.observers.size === 0)) this.freeCand.push(ch)
  }
  sweepIfIdle(): void {
    if (this.current === null && !this.waking && this.depth === 0) this.sweep()
  }
  sweep(): void {
    const cand = this.freeCand
    if (cand.length === 0) return
    this.freeCand = []
    for (const ch of cand) {
      if (ch.listed && ch.watch === 0 && (!ch.observers || ch.observers.size === 0)) ch.owner!.$drop(ch)
    }
  }

  bump(owner: { $chans: Map<string, Chan> | null }, name: string): void {
    const ch = owner.$chans?.get(name)
    if (!ch) return
    this.bumpChan(ch)
  }
  bumpChan(ch: Chan): void {
    if (ch.bstep !== this.stepNo) {
      ch.ostamp = ch.stamp
      ch.bstep = this.stepNo
      this.chansTouched.push(ch)
    }
    ch.stamp = ++this.clock
  }

  // ---- links -----------------------------------------------------------------------------------------

  setLink(n: ModelNode, parent: Node | null, key: string | null): void {
    if (n.$linkStep !== this.stepNo) {
      n.$oldParent = n.$parent
      n.$oldPkey = n.$pkey
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
    }
    n.$parent = parent
    n.$pkey = key
  }

  // ---- model slots -----------------------------------------------------------------------------------

  readSlot(n: ModelNode, prop: string): any {
    n.$check()
    this.track(n, prop)
    const v = n.$v[prop]
    return v instanceof CRec ? v.obj : v instanceof RRec ? v.target : v
  }

  // ---- references --------------------------------------------------------------------------------------

  /** Index id -> live instance (identities only). Entries are added at creation and removed at death or rollback. */
  ids = new Map<string, ModelNode>()
  /** References received in the batch being applied, resolved once the whole batch is placed. */
  unresolved: Array<{ n: ModelNode; prop: string; rec: RRec }> = []

  refSlot(n: ModelNode, prop: string): RefSlot {
    const m = (n.$rs ||= new Map())
    let s = m.get(prop)
    if (!s) m.set(prop, (s = new RefSlot(n, prop)))
    return s
  }

  /** Records the slot in the inverse index of its target (journaled). */
  linkRef(n: ModelNode, prop: string, t: ModelNode): void {
    const s = this.refSlot(n, prop)
    const set = (t.$refs ||= new Set())
    if (set.has(s)) return
    set.add(s)
    if (this.depth > 0) this.refLog.push(t, s, true)
  }

  unlinkRef(n: ModelNode, prop: string, t: ModelNode): void {
    const s = this.refSlot(n, prop)
    if (!t.$refs || !t.$refs.delete(s)) return
    if (this.depth > 0) this.refLog.push(t, s, false)
  }

  /** Writes a reference field (target or null) as a write of the step: slot, inverse index, channel. */
  setRef(n: ModelNode, prop: string, t: ModelNode | null): void {
    const old = n.$v[prop]
    if (old instanceof RRec && old.target) this.unlinkRef(n, prop, old.target)
    let rec: RRec | null = null
    if (t) {
      rec = new RRec(t.$id, t)
      this.linkRef(n, prop, t)
    }
    this.putSlot(n, prop, rec)
  }

  /** A reference received by id: the target is looked up once the batch is complete. */
  setRefPending(n: ModelNode, prop: string, id: string): void {
    const old = n.$v[prop]
    if (old instanceof RRec && old.target) this.unlinkRef(n, prop, old.target)
    const rec = new RRec(id, null)
    this.unresolved.push({ n, prop, rec })
    this.putSlot(n, prop, rec)
  }

  /** Resolves the received references. `published`: the target must be in the tree (end of a batch). */
  resolveRefs(published: boolean): void {
    const list = this.unresolved
    this.unresolved = []
    for (const { n, prop, rec } of list) {
      if (n.$v[prop] !== rec) continue
      if (published && !this.pub(this.afterView, n)) continue
      const t = this.ids.get(rec.id)
      const want = leafType(n.$t.props[prop]).target
      if (!t || t.$t !== resolve(want)) throw new CrafterError('BAD_PATCH', `reference "${rec.id}" has no target`)
      if (published && !this.pub(this.afterView, t)) throw new CrafterError('BAD_PATCH', `reference "${rec.id}" has no published target`)
      rec.target = t
      this.linkRef(n, prop, t)
    }
  }

  /**
   * Commit judgement of the references, on the net result: every node that is not published after the step (and its
   * subtree) is dying; a published referrer of a dying target is refused, or set to null (`nullify`, a write of the step).
   */
  judgeRefs(received: boolean): void {
    for (const m of this.linkTouched) {
      if (m.$live && !this.pub(this.afterView, m)) this.scanDying(m, received)
    }
  }

  private scanDying(n: ModelNode, received: boolean): void {
    if (n.$dstep === this.stepNo) return
    n.$dstep = this.stepNo
    if (n.$refs && n.$refs.size > 0) {
      for (const s of Array.from(n.$refs)) {
        if (!this.pub(this.afterView, s.n)) continue
        if (received || leafType(s.n.$t.props[s.prop]).options?.onDelete !== 'nullify') {
          throw new CrafterError('DANGLING_REFERENCE', `"${s.prop}" points at a node that is removed`)
        }
        this.setRef(s.n, s.prop, null)
      }
    }
    for (const prop of n.$t.keys as string[]) {
      const v = n.$v[prop]
      if (v instanceof ModelNode) this.scanDying(v, received)
      else if (v instanceof Coll && v.$item.kind === 'model') {
        for (let t = v.$head; t; t = t.next) this.scanDying(t.v, received)
      }
    }
  }

  // ---- custom objects ------------------------------------------------------------------------------

  hydrating = 0

  /** Builds the object of a `custom` field from a known state (`hydrate` is called without signal back). */
  makeCustom(owner: ModelNode, prop: string, l: RT, etat: any): CRec {
    const obj = l.options?.create ? l.options.create() : new l.cls()
    this.hydrate(obj, etat)
    return this.wireCustom(owner, prop, obj, etat)
  }

  wireCustom(owner: ModelNode, prop: string, obj: any, state: any): CRec {
    obj.onChange = (s: any) => this.signal(owner, prop, obj, s)
    return new CRec(obj, state)
  }

  hydrate(obj: any, etat: any): void {
    this.hydrating++
    try {
      obj.hydrate(etat)
    } finally {
      this.hydrating--
    }
  }

  /** The change signal of a custom object: a write of the step (an implicit root step outside any step). */
  signal(n: ModelNode, prop: string, obj: any, state: any): void {
    if (this.hydrating > 0 || this.replica) return
    const write = (): void => {
      const cur = n.$v[prop]
      if (!n.$live || !(cur instanceof CRec) || cur.obj !== obj) return
      if (JSON.stringify(cur.state) === JSON.stringify(state)) return
      this.putSlot(n, prop, new CRec(obj, JSON.parse(JSON.stringify(state))))
    }
    if (this.depth > 0) write()
    else if (this.waking) this.queue.push(() => this.rootStep(write))
    else this.rootStep(write)
  }

  /** Writes a slot value (old value kept at the first write of the step, stamp). */
  putSlot(n: ModelNode, prop: string, value: any): void {
    if (n.$vstep !== this.stepNo) {
      n.$vstep = this.stepNo
      n.$old = {}
      n.$touched = []
      this.modelsTouched.push(n)
    }
    if (!(prop in n.$old)) {
      n.$old[prop] = n.$v[prop]
      n.$touched.push(prop)
    }
    n.$v[prop] = value
    this.bump(n, prop)
  }

  writeSlot(n: ModelNode, prop: string, value: any): void {
    this.assertStep()
    n.$check()
    const r = this.fieldOf(n, prop)
    const kind = r.kind
    if (kind === 'model' || (kind === 'nullable' && resolve(r.inner).kind === 'model')) {
      if (value === null) {
        if (kind === 'model') this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        const cur = n.$v[prop]
        if (cur === null) return
        this.setLink(cur, null, null)
        this.putSlot(n, prop, null)
        return
      }
      if (!isModel(value) || !this.sameModelType(resolve(kind === 'model' ? r : r.inner), value)) {
        this.fail('INVALID_VALUE', `"${prop}" expects a model instance`)
      }
      if (n.$v[prop] === value) return
      this.attach(value, n, prop, n)
      const cur = n.$v[prop]
      if (cur !== null) this.setLink(cur, null, null)
      this.putSlot(n, prop, value)
      return
    }
    if (kind === 'list' || kind === 'map' || kind === 'set') this.fail('INVALID_VALUE', `"${prop}" is a collection: it cannot be assigned`)
    // leaf
    const leafRT = leafType(r)
    if (value === undefined) this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    if (leafRT.kind === 'reference') {
      if (value === null) {
        if (!refNullable(r)) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        if (n.$v[prop] !== null) this.setRef(n, prop, null)
        return
      }
      if (!isModel(value) || value.$t !== resolve(leafRT.target)) this.fail('INVALID_VALUE', `"${prop}" expects an instance of its target type`)
      value.$check()
      if (value.$c !== this) this.fail('INVALID_VALUE', 'the target belongs to another container')
      const cur = n.$v[prop]
      if (cur instanceof RRec && cur.target === value) return
      this.setRef(n, prop, value)
      return
    }
    if (value === null && (kind === 'nullable' || leafRT.kind === 'opaque')) {
      if (n.$v[prop] !== null) this.putSlot(n, prop, null)
      return
    }
    if (leafRT.kind === 'opaque') {
      if (!Object.is(n.$v[prop], value)) this.putSlot(n, prop, value)
      return
    }
    if (leafRT.kind === 'custom') {
      if (value === null || typeof value !== 'object' || !(value instanceof leafRT.cls)) {
        this.fail('INVALID_VALUE', `"${prop}" expects an instance of its custom class`)
      }
      const cur = n.$v[prop]
      if (cur instanceof CRec && cur.obj === value) return
      this.putSlot(n, prop, this.wireCustom(n, prop, value, cur instanceof CRec ? cur.state : null))
      return
    }
    if (leafRT.kind === 'frozen') {
      if (!jsonOk(value)) this.fail('INVALID_VALUE', `"${prop}" only holds pure JSON`)
      if (sameLeaf(r, n.$v[prop], value)) return
      this.putSlot(n, prop, deepFreeze(value))
      return
    }
    if (value === null || !isPrimRT(leafRT) || !primOk(leafRT, value)) {
      this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    }
    if (Object.is(n.$v[prop], value)) return
    this.putSlot(n, prop, value)
  }

  /** The resolved type of a field, kept per type (a `late` type is not unwrapped at every write). */
  fieldOf(n: ModelNode, prop: string): RT {
    const m = n.$fr
    return m[prop] || (m[prop] = resolve(n.$t.props[prop]))
  }

  sameModelType(r: RT, v: ModelNode): boolean {
    return v.$t === r
  }

  /** Checks and detaches `node` from its current slot so that it can be attached to (target, key). */
  attach(node: ModelNode, target: Node, key: string, targetOwnerForCycle: Node): void {
    node.$check()
    if (node.$c !== this) this.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
    // cycle: the target must not be inside node
    let a: Node | null = targetOwnerForCycle
    while (a) {
      if (a === node) this.fail('CYCLE', 'a node cannot be moved into its own subtree')
      a = a instanceof ModelNode ? a.$parent : a.$owner
    }
    const p = node.$parent
    if (p) this.vacate(node, p)
    this.setLink(node, target, key)
  }

  vacate(node: ModelNode, p: Node): void {
    if (p instanceof ModelNode) {
      this.putSlot(p, node.$pkey!, null)
    } else {
      const cell = p.$idx.get(node.$pkey!)
      if (cell) this.removeCell(p, cell)
    }
  }

  // ---- collections: copy-on-write per cell and per header ------------------------------------------

  /** Keeps the old header (head, tail, length) at the first write of the step. */
  touchHead(c: Coll): void {
    if (c.$hs === this.stepNo) return
    c.$hs = this.stepNo
    c.$oh = c.$head
    c.$ot = c.$tail
    c.$olen = c.$len
    c.$plo = Infinity
    c.$phi = -1
    c.$pre = null
    c.$punt = false
    this.collsTouched.push(c)
  }

  /** Keeps the old state of a cell at the first write of the step. */
  touchCell(c: Coll, cell: Cell): void {
    this.touchHead(c)
    if (cell.cs === this.stepNo) return
    cell.cs = this.stepNo
    cell.op = cell.prev
    cell.on = cell.next
    cell.ov = cell.v
    cell.ol = cell.live
    cell.oo = cell.ord
    c.$cells.push(cell)
  }

  private posArr(c: Coll): Cell[] {
    if (!c.$pos) {
      const a: Cell[] = new Array(c.$len)
      let i = 0
      for (let t = c.$head; t; t = t.next) a[i++] = t
      c.$pos = a
    }
    return c.$pos
  }

  /** The cell at a position: no walk near the ends, lazy position index otherwise. */
  cellAt(c: Coll, i: number): Cell | undefined {
    if (!Number.isInteger(i) || i < 0 || i >= c.$len) return undefined
    if (c.$pos) return c.$pos[i]
    if (i < 8) {
      let t = c.$head!
      for (let k = 0; k < i; k++) t = t.next!
      return t
    }
    if (c.$len - 1 - i < 8) {
      let t = c.$tail!
      for (let k = c.$len - 1; k > i; k--) t = t.prev!
      return t
    }
    return this.posArr(c)[i]
  }

  /** Index of a live cell in the position index (binary search on the order labels, which grow along the list). */
  private posIdx(a: Cell[], cell: Cell): number {
    let lo = 0
    let hi = a.length - 1
    const o = cell.ord
    while (lo <= hi) {
      const m = (lo + hi) >> 1
      const x = a[m].ord
      if (x === o) return a[m] === cell ? m : -1
      if (x < o) lo = m + 1
      else hi = m - 1
    }
    return -1
  }

  posOf(c: Coll, cell: Cell): number {
    return this.posIdx(this.posArr(c), cell)
  }

  /**
   * Records, for the commit, that the positions [lo, hi] of a list changed; `pre` is the cell at position lo - 1
   * (null when lo is 0), identical before and after. Only done while a position channel exists.
   */
  notePos(c: Coll, lo: number, hi: number, pre: Cell | null): void {
    if (lo < c.$plo) {
      c.$plo = lo
      c.$pre = pre
    }
    if (hi > c.$phi) c.$phi = hi
    const m = c.$pch!
    if (lo > c.$pmax) return
    const top = Math.min(hi, c.$pmax)
    if (top - lo + 1 <= m.size) {
      for (let i = lo; i <= top; i++) {
        const ch = m.get(i)
        if (ch) this.bumpChan(ch)
      }
    } else {
      for (const [i, ch] of m) if (i >= lo && i <= top) this.bumpChan(ch)
    }
  }

  /** A write of the value of a live cell (position unchanged). */
  noteAt(c: Coll, cell: Cell): void {
    this.touchHead(c)
    if (!c.$hasP) {
      c.$punt = true
      return
    }
    const i = this.posOf(c, cell)
    this.notePos(c, i, i, cell.prev)
  }

  private unlinkCell(c: Coll, cell: Cell): void {
    const p = cell.prev
    const n = cell.next
    if (c.$pos) {
      const i = this.posIdx(c.$pos, cell)
      if (i >= 0) c.$pos.splice(i, 1)
      else c.$pos = null
    }
    if (p) {
      this.touchCell(c, p)
      p.next = n
    } else c.$head = n
    if (n) {
      this.touchCell(c, n)
      n.prev = p
    } else c.$tail = p
    c.$len--
    cell.prev = null
    cell.next = null
  }

  /** `cell` must have been touched. */
  private linkAfter(c: Coll, cell: Cell, after: Cell | null): void {
    const next = after ? after.next : c.$head
    if (c.$pos) {
      const i = after ? this.posIdx(c.$pos, after) + 1 : 0
      if (i > 0 || !after) c.$pos.splice(i, 0, cell)
      else c.$pos = null
    }
    if (after) this.touchCell(c, after)
    if (next) this.touchCell(c, next)
    cell.prev = after
    cell.next = next
    if (after) after.next = cell
    else c.$head = cell
    if (next) next.prev = cell
    else c.$tail = cell
    cell.live = true
    c.$len++
    const lo = after ? after.ord : null
    const hi = next ? next.ord : null
    if (lo === null && hi === null) cell.ord = 0
    else if (lo === null) cell.ord = hi! - GAP
    else if (hi === null) cell.ord = lo + GAP
    else {
      const mid = Math.floor((lo + hi) / 2)
      if (mid > lo && mid < hi) cell.ord = mid
      else this.relabel(c, cell)
    }
  }

  /**
   * The gap between the labels around a new cell is used up: renumbers a window of cells around it, the smallest one
   * (doubling from 4 cells) where the labels have room to be spread again (O(window), journaled).
   */
  private relabel(c: Coll, cell: Cell): void {
    let l = cell
    let r = cell
    let count = 1
    let size = 4
    for (;;) {
      while (count < size && (l.prev || r.next)) {
        if (l.prev) {
          l = l.prev
          count++
        }
        if (count < size && r.next) {
          r = r.next
          count++
        }
      }
      const lf = l.prev ? l.prev.ord : null
      const rf = r.next ? r.next.ord : null
      let first: number
      let step = GAP
      if (lf !== null && rf !== null) {
        step = Math.floor((rf - lf) / (count + 1))
        if (step < GAP / 16) {
          size *= 2
          continue
        }
        first = lf + step
      } else if (lf !== null) first = lf + GAP
      else if (rf !== null) first = rf - GAP * count
      else first = 0
      let t: Cell | null = l
      for (let k = 0; k < count; k++, t = t!.next) {
        this.touchCell(c, t!)
        t!.ord = first + k * step
      }
      return
    }
  }

  /** Adds an element after `after` (null = at the head). A key removed earlier in the step takes its cell back. */
  insertCell(c: Coll, key: string, v: any, after: Cell | null): Cell {
    this.touchHead(c)
    let cell = c.$gone.get(key)
    if (cell) c.$gone.delete(key)
    else cell = new Cell(key, v)
    this.touchCell(c, cell)
    cell.v = v
    c.$idx.set(key, cell)
    const hasP = c.$hasP
    const lo = hasP ? (after ? this.posOf(c, after) + 1 : 0) : 0
    this.linkAfter(c, cell, after)
    this.bumpColl(c, { key, len: true })
    if (hasP) this.notePos(c, lo, Infinity, after)
    else c.$punt = true
    return cell
  }

  removeCell(c: Coll, cell: Cell): Cell {
    this.touchHead(c)
    const hasP = c.$hasP
    const lo = hasP ? this.posOf(c, cell) : 0
    const pre = cell.prev
    this.touchCell(c, cell)
    this.unlinkCell(c, cell)
    cell.live = false
    c.$idx.delete(cell.key)
    c.$gone.set(cell.key, cell)
    if (isModel(cell.v)) this.setLink(cell.v, null, null)
    this.bumpColl(c, { key: cell.key, len: true })
    if (hasP) this.notePos(c, lo, Infinity, pre)
    else c.$punt = true
    return cell
  }

  /** Moves a live cell after `after` (null = at the head). */
  relink(c: Coll, cell: Cell, after: Cell | null): void {
    this.touchHead(c)
    const hasP = c.$hasP
    const p0 = hasP ? this.posOf(c, cell) : 0
    const pre = cell.prev
    this.touchCell(c, cell)
    this.unlinkCell(c, cell)
    this.linkAfter(c, cell, after)
    this.bumpColl(c, {})
    if (hasP) {
      const p1 = this.posOf(c, cell)
      this.notePos(c, Math.min(p0, p1), Math.max(p0, p1), p1 < p0 ? after : pre)
    } else c.$punt = true
  }

  /** Stamps the named channels and the channel of the key of a collection after a write. */
  bumpColl(c: Coll, o: { key?: string; len?: boolean; vals?: boolean }): void {
    this.bump(c, 'order')
    if (o.len) this.bump(c, 'len')
    if (o.vals) this.bump(c, 'vals')
    if (o.key !== undefined && c.$kch) {
      const ch = c.$kch.get(o.key)
      if (ch) this.bumpChan(ch)
    }
  }

  // ---- creation --------------------------------------------------------------------------------------

  classOf(t: RT): any {
    let cls = this.Classes.get(t)
    if (cls) return cls
    cls = class extends ModelNode {}
    cls.prototype.$fr = {}
    for (const prop of t.keys as string[]) {
      Object.defineProperty(cls.prototype, prop, {
        get(this: ModelNode) {
          return this.$c.readSlot(this, prop)
        },
        set(this: ModelNode, v: any) {
          this.$c.writeSlot(this, prop, v)
        },
        enumerable: true,
        configurable: true,
      })
    }
    this.Classes.set(t, cls)
    return cls
  }

  /** Builds a model node from an Input (fresh ids). */
  fromInput(t: RT, input: any, bornStep: number): ModelNode {
    const Cls = this.classOf(t)
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = this.newId()
    this.ids.set(n.$id, n)
    if (bornStep >= 0) {
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.born.push(n)
    }
    if (input === null || typeof input !== 'object') throw new CrafterError('INVALID_VALUE', `input of "${t.name}" must be an object`)
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      const given = input[prop]
      n.$v[prop] = this.buildSlot(n, prop, r, given, prop in input && given !== undefined, bornStep)
    }
    return n
  }

  buildSlot(owner: ModelNode, prop: string, r: RT, given: any, has: boolean, bornStep: number): any {
    switch (r.kind) {
      case 'str': case 'num': case 'bool':
        if (!has || !primOk(r, given)) throw new CrafterError('SCHEMA_ERROR', `missing or invalid "${prop}" in the input`)
        return given
      case 'model': {
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing model "${prop}" in the input`)
        const child = this.fromInput(r, given, bornStep)
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable': {
        const inner = resolve(r.inner)
        if (!has || given === null) return null
        return this.buildSlot(owner, prop, inner, given, true, bornStep)
      }
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        if (has) this.fillColl(c, given, bornStep)
        return c
      }
      case 'frozen': {
        const v = has ? given : r.initial
        if (!jsonOk(v)) throw new CrafterError('INVALID_VALUE', `"${prop}" only holds pure JSON`)
        return deepFreeze(v)
      }
      case 'opaque':
        return r.create()
      case 'reference': {
        if (!has || given === null) {
          if (refNullable(r)) return null
          throw new CrafterError('SCHEMA_ERROR', `missing reference "${prop}" in the input`)
        }
        if (typeof given !== 'object' || typeof given.$ref !== 'string') {
          throw new CrafterError('INVALID_VALUE', `"${prop}" expects { $ref: id }`)
        }
        const t = this.ids.get(given.$ref)
        if (!t || t.$t !== resolve(r.target)) throw new CrafterError('INVALID_VALUE', `"${prop}": no instance of the target type has id "${given.$ref}"`)
        this.linkRef(owner, prop, t)
        return new RRec(t.$id, t)
      }
      case 'custom':
        if (!has || given === null || typeof given !== 'object' || given.$custom !== r.name) {
          throw new CrafterError('SCHEMA_ERROR', `"${prop}" needs { $custom: "${r.name}", etat } in the input`)
        }
        return this.makeCustom(owner, prop, r, given.etat)
      default:
        throw new CrafterError('SCHEMA_ERROR', `type "${r.kind}" is not supported yet`)
    }
  }

  newColl(r: RT, owner: ModelNode, prop: string): Coll {
    const c: Coll = r.kind === 'list' ? new ListNode() : r.kind === 'map' ? new MapNode() : new SetNode()
    c.$c = this
    c.$kind = r.kind as 'list' | 'map' | 'set'
    c.$item = resolve(r.item)
    c.$owner = owner
    c.$prop = prop
    const k = c.$item.kind
    if (r.kind !== 'set' && !(isPrimRT(c.$item) || k === 'model')) {
      throw new CrafterError('SCHEMA_ERROR', 'collection items must be primitives or models')
    }
    return c
  }

  /** Appends a cell to a collection that is being built (no copy-on-write: the collection is not shared yet). */
  rawPush(c: Coll, key: string, v: any): void {
    const cell = new Cell(key, v)
    cell.live = true
    cell.ord = c.$len * GAP
    cell.prev = c.$tail
    if (c.$tail) c.$tail.next = cell
    else c.$head = cell
    c.$tail = cell
    c.$len++
    c.$idx.set(key, cell)
  }

  fillColl(c: Coll, given: any, bornStep: number): void {
    const item = (x: any): any => {
      if (c.$item.kind !== 'model') {
        if (!primOk(c.$item, x)) throw new CrafterError('INVALID_VALUE', 'invalid collection item')
        return x
      }
      const n = this.fromInput(c.$item, x, bornStep)
      n.$parent = c
      return n
    }
    if (c.$kind === 'list') {
      for (const x of given as any[]) {
        const v = item(x)
        const key = isModel(v) ? v.$id : this.newId()
        if (isModel(v)) v.$pkey = key
        this.rawPush(c, key, v)
      }
    } else if (c.$kind === 'map') {
      for (const k of Object.keys(given)) {
        const v = item(given[k])
        if (isModel(v)) v.$pkey = k
        this.rawPush(c, k, v)
      }
    } else {
      for (const x of given as any[]) {
        if (!primOk(c.$item, x)) throw new CrafterError('INVALID_VALUE', 'invalid set item')
        if (!c.$idx.has(String(x))) this.rawPush(c, String(x), x)
      }
    }
  }

  create(t: RT, input: any): ModelNode {
    this.assertStep()
    try {
      return this.fromInput(resolve(t), input, this.stepNo)
    } catch (e) {
      if (e instanceof CrafterError) this.doomed = true
      throw e
    }
  }

  /** Builds a model node from a wire form (ids kept). With `bornStep >= 0` the node is born in that step (strict). */
  fromWire(t: RT, w: any, bornStep = -1): ModelNode {
    const Cls = this.classOf(t)
    if (w === null || typeof w !== 'object' || typeof w.$id !== 'string') throw new CrafterError('BAD_PATCH', 'a model needs a string $id')
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = w.$id
    if (this.ids.has(w.$id)) throw new CrafterError('BAD_PATCH', `id "${w.$id}" already exists`)
    this.ids.set(w.$id, n)
    if (bornStep >= 0) {
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.born.push(n)
    }
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      n.$v[prop] = this.slotFromWire(n, prop, r, w[prop], bornStep)
    }
    return n
  }

  slotFromWire(owner: ModelNode, prop: string, r: RT, x: any, bornStep: number): any {
    const strict = bornStep >= 0
    switch (r.kind) {
      case 'model': {
        // a newborn's required field that will receive a waiting node is null in its `add` (checked at the end of the batch)
        if (x === null && strict) return null
        const child = this.fromWire(r, x, bornStep)
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable':
        return x === null ? null : this.slotFromWire(owner, prop, resolve(r.inner), x, bornStep)
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        const val = (key: string, y: any): any => {
          if (c.$item.kind !== 'model') {
            if (strict && !primOk(c.$item, y)) throw new CrafterError('BAD_PATCH', `invalid value at "${prop}"`)
            return y
          }
          const m = this.fromWire(c.$item, y, bornStep)
          m.$parent = c
          m.$pkey = key
          return m
        }
        if (r.kind === 'list') {
          for (const e of x.$list) {
            const key = c.$item.kind === 'model' ? e.value?.$id : e.$id
            if (typeof key !== 'string' || (c.$item.kind === 'model' && e.$id !== key)) throw new CrafterError('BAD_PATCH', 'bad list cell')
            if (c.$idx.has(key)) throw new CrafterError('BAD_PATCH', 'duplicate list id')
            this.rawPush(c, key, val(key, e.value))
          }
        } else if (r.kind === 'map') {
          for (const e of x.$map) {
            if (typeof e.$key !== 'string' || c.$idx.has(e.$key)) throw new CrafterError('BAD_PATCH', 'bad map key')
            this.rawPush(c, e.$key, val(e.$key, e.value))
          }
        } else {
          for (const v of x.$set) {
            if (strict && !primOk(c.$item, v)) throw new CrafterError('BAD_PATCH', 'bad set value')
            if (!c.$idx.has(String(v))) this.rawPush(c, String(v), v)
          }
        }
        return c
      }
      case 'frozen':
        if (!jsonOk(x)) throw new CrafterError('BAD_PATCH', `"${prop}" only holds pure JSON`)
        return deepFreeze(x)
      case 'opaque':
        return x === null || x === undefined ? null : r.create()
      case 'reference': {
        if (x === null) {
          if (refNullable(r)) return null
          throw new CrafterError('BAD_PATCH', `"${prop}" does not accept null`)
        }
        if (typeof x !== 'object' || typeof x.$ref !== 'string') throw new CrafterError('BAD_PATCH', `"${prop}" needs a $ref`)
        const rec = new RRec(x.$ref, null)
        this.unresolved.push({ n: owner, prop, rec })
        return rec
      }
      case 'custom':
        if (x === null || typeof x !== 'object' || x.$custom !== r.name) throw new CrafterError('BAD_PATCH', `"${prop}" needs a $custom state`)
        return this.makeCustom(owner, prop, r, x.etat)
      default:
        if (strict && !(isPrimRT(r) && primOk(r, x))) throw new CrafterError('BAD_PATCH', `invalid value for "${prop}"`)
        return x
    }
  }

  // ---- replica: applying a received batch ---------------------------------------------------------

  applyBatch(batch: Batch): void {
    if (this.waking) {
      this.queue.push(() => this.applyBatch(batch))
      return
    }
    if (this.depth > 0) throw new CrafterError('BAD_PATCH', 'a batch cannot be applied inside a step')
    if (!batch || typeof batch.id !== 'number' || !Array.isArray(batch.patches)) {
      throw new CrafterError('BAD_PATCH', 'a batch is { id, origin, patches }')
    }
    if (batch.id !== this.batchId + 1) {
      throw new CrafterError('BATCH_GAP', `expected batch ${this.batchId + 1}, received ${batch.id}`)
    }
    try {
      this.rootStep(() => this.applyPatches(batch.patches), batch)
    } catch (e) {
      if (e instanceof CrafterError && e.code === 'BAD_PATCH') throw e
      throw new CrafterError('BAD_PATCH', e instanceof Error ? e.message : String(e))
    }
  }

  private idsOfNode(n: any, into: Set<string>): void {
    if (n instanceof ModelNode) {
      into.add(n.$id)
      for (const prop of n.$t.keys as string[]) this.idsOfNode(n.$v[prop], into)
    } else if (n instanceof Coll) {
      for (let t = n.$head; t; t = t.next) this.idsOfNode(t.v, into)
    }
  }

  private applyPatches(patches: Patch[]): void {
    const bad = (m: string): never => {
      throw new CrafterError('BAD_PATCH', m)
    }
    const limbo = new Map<string, { v: any }>()
    const removedIds = new Set<string>()
    const addedIds = new Set<string>()
    const addedPaths = new Set<string>()
    const carved = new Set<string>()

    const parse = (path: unknown): string[] => {
      if (typeof path !== 'string') return bad('a path must be a string')
      if (path === '') return []
      if (path[0] !== '/') return bad(`path must start with "/": ${path}`)
      return path.slice(1).split('/').map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'))
    }
    const split = (path: unknown): { segs: string[]; parentSegs: string[]; seg: string; limbo: boolean } => {
      const segs = parse(path)
      if (segs.length === 0) bad('the root cannot be patched')
      if (segs[0] === '$limbo') {
        if (segs.length !== 2) bad(`bad limbo path ${path}`)
        return { segs, parentSegs: [], seg: segs[1], limbo: true }
      }
      return { segs, parentSegs: segs.slice(0, -1), seg: segs[segs.length - 1], limbo: false }
    }
    const hasField = (n: ModelNode, seg: string): boolean =>
      seg[0] !== '$' && Object.prototype.hasOwnProperty.call(n.$t.props, seg)
    const childOf = (p: Node, seg: string): any => {
      if (p instanceof ModelNode) {
        if (!hasField(p, seg)) bad(`no field "${seg}"`)
        return p.$v[seg]
      }
      if (p.$kind === 'set') return bad(`cannot descend into a set with "${seg}"`)
      const cell = p.$idx.get(seg)
      if (!cell) return bad(`no element "${seg}"`)
      return cell.v
    }
    const descend = (segs: string[]): Node => {
      let cur: Node = this.root
      for (const seg of segs) {
        const n = childOf(cur, seg)
        if (!(n instanceof ModelNode || n instanceof Coll)) return bad(`"${seg}" is not a node`)
        cur = n
      }
      return cur
    }
    const modelRT = (n: ModelNode, seg: string): RT | null => {
      if (!hasField(n, seg)) return bad(`no field "${seg}"`)
      const r = resolve(n.$t.props[seg])
      if (r.kind === 'model') return r
      if (r.kind === 'nullable' && resolve(r.inner).kind === 'model') return resolve(r.inner)
      return null
    }
    /**
     * Is the path at or under a node added by this batch (and not under a waiting node placed inside it)? The prefixes
     * of the path are tested from the longest, in a set: O(depth), whatever the size of the batch.
     */
    const underAdded = (path: string): boolean => {
      let carvedSeen = false
      for (let p = path; p.length > 0; p = p.slice(0, p.lastIndexOf('/'))) {
        if (!carvedSeen && addedPaths.has(p)) return true
        if (carved.has(p)) carvedSeen = true
      }
      return false
    }

    const build = (parent: Node, seg: string, wire: any): any => {
      if (parent instanceof ModelNode) {
        const rr = modelRT(parent, seg)
        if (!rr) return bad(`only a node can be added to field "${seg}"`)
        return this.fromWire(rr, wire, this.stepNo)
      }
      if (parent.$item.kind === 'model') return this.fromWire(parent.$item, wire, this.stepNo)
      if (!primOk(parent.$item, wire)) bad('invalid value')
      return wire
    }

    const put = (parent: Node, seg: string, item: any, after: string | null | undefined): void => {
      if (parent instanceof ModelNode) {
        const rr = modelRT(parent, seg)
        if (!rr) return bad(`only a node can be placed in field "${seg}"`)
        if (parent.$v[seg] !== null) bad(`field "${seg}" is not empty`)
        if (!(item instanceof ModelNode) || item.$t !== rr) bad('wrong node type for this field')
        this.attach(item, parent, seg, parent)
        this.putSlot(parent, seg, item)
        return
      }
      if (parent.$idx.has(seg)) bad(`element "${seg}" already exists`)
      if (after === undefined) bad('"after" is required when inserting into a collection')
      let afterCell: Cell | null = null
      if (after !== null) {
        if (typeof after !== 'string') bad('bad "after"')
        afterCell = parent.$idx.get(after as string) ?? null
        if (!afterCell) bad(`"after" element "${after}" is not in the collection`)
      }
      if (parent.$item.kind === 'model') {
        if (!(item instanceof ModelNode) || item.$t !== parent.$item) bad('wrong node type for this collection')
        if (parent.$kind === 'list' && item.$id !== seg) bad(`id mismatch: path says "${seg}", node says "${item.$id}"`)
        this.attach(item, parent, seg, parent.$owner)
      } else {
        if (!primOk(parent.$item, item)) bad('invalid value')
        if (parent.$kind === 'set' && String(item) !== seg) bad('set value does not match its segment')
      }
      this.insertCell(parent, seg, item, afterCell)
    }

    const take = (parent: Node, seg: string): { v: any } => {
      if (parent instanceof ModelNode) {
        if (!hasField(parent, seg)) bad(`no field "${seg}"`)
        const v = parent.$v[seg]
        if (!(v instanceof ModelNode)) return bad(`cannot remove or move "${seg}" (a leaf uses replace)`)
        this.setLink(v, null, null)
        this.putSlot(parent, seg, null)
        return { v }
      }
      const cell = parent.$idx.get(seg)
      if (!cell) return bad(`no element "${seg}"`)
      const v = cell.v
      this.removeCell(parent, cell)
      return { v }
    }

    const idsOfItem = (item: any): Set<string> => {
      const ids = new Set<string>()
      this.idsOfNode(item, ids)
      return ids
    }

    for (const p of patches) {
      const fromLimbo = p.op === 'move' && parse(p.from)[0] === '$limbo'
      for (const touched of p.op === 'move' ? (fromLimbo ? [p.from] : [p.from, p.path]) : [p.path]) {
        if (typeof touched === 'string' && underAdded(touched)) bad(`${p.op} at or under a node added by the same batch: ${touched}`)
      }
      switch (p.op) {
        case 'add': {
          const t = split(p.path)
          if (t.limbo) bad('add into the limbo')
          const parent = descend(t.parentSegs)
          const item = build(parent, t.seg, p.value)
          for (const id of idsOfItem(item)) {
            if (removedIds.has(id)) bad(`id "${id}" is removed and added again in one batch (use a move)`)
            addedIds.add(id)
          }
          put(parent, t.seg, item, p.after)
          addedPaths.add(p.path)
          break
        }
        case 'remove': {
          const t = split(p.path)
          if (t.limbo) bad('remove from the limbo')
          const taken = take(descend(t.parentSegs), t.seg)
          for (const id of idsOfItem(taken.v)) {
            if (addedIds.has(id)) bad(`id "${id}" is added and removed in one batch`)
            removedIds.add(id)
          }
          break
        }
        case 'move': {
          const f = split(p.from)
          const t = split(p.path)
          let taken: { v: any }
          if (f.limbo) {
            const slot = limbo.get(f.seg)
            if (!slot) return bad(`limbo slot ${f.seg} is empty`)
            limbo.delete(f.seg)
            taken = slot
          } else taken = take(descend(f.parentSegs), f.seg)
          if (t.limbo) {
            if (limbo.has(t.seg)) bad(`limbo slot ${t.seg} is already used`)
            limbo.set(t.seg, taken)
          } else put(descend(t.parentSegs), t.seg, taken.v, p.after)
          if (fromLimbo) carved.add(p.path)
          break
        }
        case 'replace': {
          const t = split(p.path)
          if (t.limbo) bad('replace in the limbo')
          const parent = descend(t.parentSegs)
          if (parent instanceof ModelNode) {
            if (!hasField(parent, t.seg)) bad(`no field "${t.seg}"`)
            const r = resolve(parent.$t.props[t.seg])
            const inner = leafType(r)
            if (inner.kind === 'reference') {
              const cur = parent.$v[t.seg]
              if (p.value === null) {
                if (!refNullable(r)) bad('null is not valid here')
                if (cur !== null) this.setRef(parent, t.seg, null)
              } else {
                if (typeof p.value !== 'object' || typeof p.value.$ref !== 'string') bad('invalid reference')
                if (!(cur instanceof RRec && cur.id === p.value.$ref)) this.setRefPending(parent, t.seg, p.value.$ref)
              }
            } else if (inner.kind === 'opaque') {
              // a marker makes the replica build its own value
              const next = p.value === null ? null : inner.create()
              if (p.value !== null && !(typeof p.value === 'object' && p.value.$opaque === inner.name)) bad('invalid opaque marker')
              if (!Object.is(parent.$v[t.seg], next) || next !== null) this.putSlot(parent, t.seg, next)
            } else if (inner.kind === 'custom') {
              const cur = parent.$v[t.seg]
              if (p.value === null) {
                if (r.kind !== 'nullable') bad('null is not valid here')
                if (cur !== null) this.putSlot(parent, t.seg, null)
              } else {
                if (typeof p.value !== 'object' || p.value.$custom !== inner.name) bad('invalid custom state')
                if (cur instanceof CRec) {
                  this.hydrate(cur.obj, p.value.etat)
                  if (JSON.stringify(cur.state) !== JSON.stringify(p.value.etat)) {
                    this.putSlot(parent, t.seg, new CRec(cur.obj, p.value.etat))
                  }
                } else this.putSlot(parent, t.seg, this.makeCustom(parent, t.seg, inner, p.value.etat))
              }
            } else if (inner.kind === 'frozen') {
              if (!jsonOk(p.value)) bad('invalid value')
              if (!sameLeaf(r, parent.$v[t.seg], p.value)) this.putSlot(parent, t.seg, deepFreeze(p.value))
            } else {
              if (!isPrimRT(inner)) bad(`replace does not apply to "${t.seg}"`)
              if (!(p.value === null && r.kind === 'nullable') && !primOk(inner, p.value)) bad('invalid value')
              if (!Object.is(parent.$v[t.seg], p.value)) this.putSlot(parent, t.seg, p.value)
            }
          } else {
            const cell = parent.$idx.get(t.seg)
            if (!cell) bad(`no element "${t.seg}"`)
            if (parent.$kind === 'set' || parent.$item.kind === 'model') bad('replace never applies to a node or a set value')
            if (!primOk(parent.$item, p.value)) bad('invalid value')
            if (!Object.is(cell!.v, p.value)) {
              this.noteAt(parent, cell!)
              this.touchCell(parent, cell!)
              cell!.v = p.value
              this.bumpColl(parent, { key: t.seg, vals: true })
            }
          }
          break
        }
        default:
          bad(`unknown op ${(p as any).op}`)
      }
    }
    if (limbo.size > 0) bad(`limbo is not empty at the end of the batch: ${Array.from(limbo.keys()).join(', ')}`)
    this.resolveRefs(true)
  }

  // ---- steps -----------------------------------------------------------------------------------------

  step(fn: (root: any) => any): any {
    if (this.replica) throw new CrafterError('REPLICA_READ_ONLY', 'a replica is read-only')
    if (this.waking) {
      this.queue.push(() => this.rootStep(fn))
      return undefined
    }
    if (this.depth > 0) {
      try {
        return fn(this.root)
      } catch (e) {
        this.doomed = true
        throw e
      }
    }
    return this.rootStep(fn)
  }

  begin(): void {
    this.stepNo++
    this.depth = 1
    this.doomed = false
    this.pending = []
    this.unresolved = []
  }

  /** Empties the lists of what the step touched (commit and rollback), so nothing is retained until the next step. */
  private clearTouched(): void {
    for (const c of this.collsTouched) {
      c.$cells = []
      c.$gone.clear()
    }
    this.linkTouched.length = 0
    this.collsTouched.length = 0
    this.modelsTouched.length = 0
    this.born.length = 0
    this.chansTouched.length = 0
    this.refLog.length = 0
    this.compLog.length = 0
  }

  /** Gives every slot its old state, from what it kept at its first write: O(slots touched). */
  rollback(): void {
    const refLog = this.refLog
    for (let i = refLog.length - 3; i >= 0; i -= 3) {
      if (refLog[i + 2]) refLog[i].$refs.delete(refLog[i + 1])
      else refLog[i].$refs.add(refLog[i + 1])
    }
    for (let i = this.compLog.length - 1; i >= 0; i--) this.compLog[i].comp.restore(this.compLog[i])
    for (const ch of this.chansTouched) {
      ch.stamp = ch.ostamp
      ch.bstep = -1
    }
    for (const n of this.linkTouched) {
      n.$parent = n.$oldParent
      n.$pkey = n.$oldPkey
      n.$linkStep = -1
    }
    for (const n of this.modelsTouched) {
      for (const prop of n.$touched) n.$v[prop] = n.$old[prop]
      n.$vstep = -1
    }
    for (const c of this.collsTouched) {
      c.$head = c.$oh
      c.$tail = c.$ot
      c.$len = c.$olen
      c.$hs = -1
      c.$pos = null
      for (const t of c.$cells) {
        t.prev = t.op
        t.next = t.on
        t.v = t.ov
        t.live = t.ol
        t.ord = t.oo
        t.cs = -1
        if (t.ol) c.$idx.set(t.key, t)
        else if (c.$idx.get(t.key) === t) c.$idx.delete(t.key)
      }
    }
    // a refused step gives the previous custom objects back and hydrates them with the state they had before
    for (const n of this.modelsTouched) {
      for (const prop of n.$touched) {
        const old = n.$old[prop]
        if (old instanceof CRec) {
          try {
            this.hydrate(old.obj, old.state)
          } catch (e) {
            this.onError(e)
          }
        }
      }
    }
    for (const n of this.born) {
      n.$live = false
      if (this.ids.get(n.$id) === n) this.ids.delete(n.$id)
    }
    this.clearTouched()
    this.changed.clear()
    this.unresolved = []
    for (const a of this.pending) a.dispose()
    this.depth = 0
    this.doomed = false
    this.pending = []
  }

  /** `received`: a batch applied on a replica; it produces no batch of its own and is passed on as is. */
  rootStep(fn: (root: any) => any, received?: Batch): any {
    this.begin()
    let result: any
    let batch: Batch | null = null
    try {
      result = fn(this.root)
      if (this.doomed) throw new CrafterError('STEP_DOOMED', 'a nested step or a mutator failed: the root step is refused')
      batch = this.prepare(received)
    } catch (e) {
      this.rollback()
      throw e
    }
    this.seal(batch)
    return result
  }

  /** Commit checks, emission, deaths. May throw: the caller rolls back. */
  prepare(received?: Batch): Batch | null {
    for (const n of this.modelsTouched) {
      for (const prop of n.$touched) {
        const r = this.fieldOf(n, prop)
        if (r.kind === 'model' && n.$v[prop] === null && this.pub(this.afterView, n)) {
          throw new CrafterError('REQUIRED_SLOT_VACATED', `required field "${prop}" was left empty`)
        }
      }
    }
    if (received) {
      for (const n of this.born) {
        if (!this.pub(this.afterView, n)) continue
        for (const prop of n.$t.keys as string[]) {
          if (n.$v[prop] === null && resolve(n.$t.props[prop]).kind === 'model') {
            throw new CrafterError('BAD_PATCH', `required field "${prop}" is empty at the end of the batch`)
          }
        }
      }
    }
    this.judgeRefs(!!received)
    this.computeChanged()
    let batch: Batch | null = received ?? null
    if (!received && (this.linkTouched.length > 0 || this.collsTouched.length > 0 || this.modelsTouched.length > 0)) {
      const patches = this.emit(this.beforeView, this.afterView)
      if (patches.length > 0) {
        batch = { id: this.batchId + 1, origin: this.origin, patches }
        if (this.inverse) batch.inverse = this.emit(this.afterView, this.beforeView)
      }
    }
    for (const n of this.linkTouched) {
      if (n.$live && !this.pub(this.afterView, n)) this.kill(n)
    }
    return batch
  }

  kill(n: ModelNode): void {
    if (!n.$live) return
    n.$live = false
    if (this.ids.get(n.$id) === n) this.ids.delete(n.$id)
    this.release(n)
    for (const prop of n.$t.keys as string[]) {
      const v = n.$v[prop]
      if (v instanceof RRec) {
        if (v.target) this.unlinkRef(n, prop, v.target)
      } else if (v instanceof ModelNode) this.kill(v)
      else if (v instanceof Coll) {
        this.release(v)
        for (let t = v.$head; t; t = t.next) if (t.v instanceof ModelNode) this.kill(t.v)
      }
    }
  }

  /** A node dies: its channels let go of their observers (O(channels of the node)). */
  release(o: { $chans: Map<string, Chan> | null; $kch?: Map<string, Chan> | null; $pch?: Map<number, Chan> | null }): void {
    const let_go = (ch: Chan): void => {
      if (ch.observers) {
        for (const ob of ch.observers) ob.sources.delete(ch)
        ch.observers.clear()
      }
    }
    if (o.$chans) for (const ch of o.$chans.values()) let_go(ch)
    if (o.$kch) for (const ch of o.$kch.values()) let_go(ch)
    if (o.$pch) for (const ch of o.$pch.values()) let_go(ch)
  }

  seal(batch: Batch | null): void {
    const pending = this.pending
    const changed = this.changed
    this.clearTouched()
    this.changed = new Set()
    this.depth = 0
    this.pending = []
    if (batch) this.batchId = batch.id
    this.wake(batch, pending, changed)
  }

  wake(batch: Batch | null, pending: Autorun[], changed: Set<Chan>): void {
    const outer = this.waking
    this.waking = true
    try {
      if (batch) for (const s of this.subscribers.slice()) this.guard(() => s(batch))
      const candidates = new Set<Autorun>()
      const seen = new Set<Computed>()
      const mark = (o: Obs): void => {
        if (o instanceof Autorun) candidates.add(o)
        else if (o instanceof Computed && !seen.has(o)) {
          seen.add(o)
          for (const d of o.dependents) mark(d)
        }
      }
      for (const ch of changed) if (ch.observers) for (const o of Array.from(ch.observers)) mark(o)
      for (const a of Array.from(candidates).sort((x, y) => x.seq - y.seq)) {
        if (a.disposed || pending.includes(a)) continue
        this.guard(() => {
          if (a.dirty(changed)) a.run()
        })
      }
      for (const a of pending) if (!a.disposed) this.guard(() => a.run())
    } finally {
      this.waking = outer
    }
    if (!outer) {
      this.drain()
      this.sweep()
    }
  }

  guard(fn: () => void): void {
    try {
      fn()
    } catch (e) {
      this.onError(e)
    }
  }

  drain(): void {
    if (this.draining) return
    this.draining = true
    try {
      while (this.queue.length) {
        const q = this.queue.shift()!
        try {
          q()
        } catch (e) {
          this.onError(e)
        }
      }
    } finally {
      this.draining = false
    }
  }

  autorun(fn: () => void): () => void {
    const a = new Autorun(this, fn, ++this.autorunSeq)
    if (this.depth > 0) this.pending.push(a)
    else {
      const outer = this.waking
      this.waking = true
      try {
        a.run()
      } finally {
        this.waking = outer
      }
      if (!outer) {
        this.drain()
        this.sweep()
      }
    }
    return () => a.dispose()
  }

  // ---- net change of channels ------------------------------------------------------------------------

  computeChanged(): void {
    const changed = this.changed
    for (const n of this.modelsTouched) {
      if (!n.$chans) continue
      for (const prop of n.$touched) {
        const ch = n.$chans.get(prop)
        if (ch && !sameLeaf(n.$t.props[prop], n.$old[prop], n.$v[prop])) changed.add(ch)
      }
    }
    for (const c of this.collsTouched) {
      if (c.$kch) {
        // keyed channels: straight to the cells that were touched
        for (const t of c.$cells) {
          const ch = c.$kch.get(t.key)
          if (ch && (t.ol !== t.live || (t.ol && !Object.is(t.ov, t.v)))) changed.add(ch)
        }
      }
      if (c.$pch && c.$pch.size > 0) this.positionsChanged(c)
      if (!c.$chans) continue
      const isList = c.$kind === 'list'
      let orderDiff = false
      let valsDiff = false
      for (const t of c.$cells) {
        if (t.ol !== t.live) orderDiff = true
        else if (t.ol) {
          if (t.op !== t.prev || t.on !== t.next) orderDiff = true
          if (!Object.is(t.ov, t.v)) {
            valsDiff = true
            if (isList) orderDiff = true
          }
        }
      }
      if (orderDiff && c.$item.kind !== 'model' && c.$chans.has('order')) {
        // primitive items have no identity: the order is the sequence of what an iteration reads
        const byKey = c.$kind !== 'list'
        const a = this.beforeView.cells(c)
        const b = this.afterView.cells(c)
        orderDiff = a.length !== b.length || a.some((t, i) => {
          const u = b[i]
          return !Object.is(this.beforeView.val(t), this.afterView.val(u)) || (byKey && t.key !== u.key)
        })
      }
      for (const [name, ch] of c.$chans) {
        let diff = false
        if (name === 'len') diff = c.$olen !== c.$len
        else if (name === 'order') diff = orderDiff
        else if (name === 'vals') diff = valsDiff
        if (diff) changed.add(ch)
      }
    }
  }

  /**
   * Position channels of a list: only the positions the step touched are compared (the hull [$plo, $phi], walked from
   * the cell before it, in both views). The occupant of a position is the same instance, or the same primitive (a fresh
   * cell holding an equal primitive is no change).
   */
  private positionsChanged(c: Coll): void {
    const pm = c.$pch!
    const changed = this.changed
    const s = this.stepNo
    const differs = (a: Cell | null | undefined, b: Cell | null | undefined): boolean =>
      !a || !b ? a !== b : !Object.is(this.beforeView.val(a), this.afterView.val(b))
    if (c.$punt) {
      // a write of this step was not recorded (a channel appeared in the middle of it): compare the whole list
      const oldArr = this.beforeView.cells(c)
      const newArr = this.afterView.cells(c)
      for (const [i, ch] of pm) if (differs(oldArr[i], newArr[i])) changed.add(ch)
      return
    }
    const lo = c.$plo
    const top = Math.min(c.$phi, c.$pmax)
    if (top < lo) return
    let max = -1
    if (top - lo + 1 <= pm.size) {
      for (let i = lo; i <= top; i++) if (pm.has(i)) max = i
    } else {
      for (const i of pm.keys()) if (i >= lo && i <= top && i > max) max = i
    }
    if (max < 0) return
    const pre = c.$pre
    let nt: Cell | null = pre ? pre.next : c.$head
    let ot: Cell | null = pre ? (pre.cs === s ? pre.on : pre.next) : c.$hs === s ? c.$oh : c.$head
    for (let i = lo; i <= max && (nt || ot); i++) {
      const ch = pm.get(i)
      if (ch && differs(ot, nt)) changed.add(ch)
      if (nt) nt = nt.next
      if (ot) ot = ot.cs === s ? ot.on : ot.next
    }
  }

  // ---- emission of patches ---------------------------------------------------------------------------

  pub(v: View, n: Node): boolean {
    let cur: Node | null = n
    while (cur) {
      if (cur === this.root) return true
      cur = v.link(cur).p
    }
    return false
  }

  path(v: View, n: Node): string {
    const segs: string[] = []
    let cur: Node = n
    while (cur !== this.root) {
      const l = v.link(cur)
      segs.push(esc(l.k!))
      cur = l.p!
    }
    return segs.reverse().map(s => '/' + s).join('')
  }

  depthOf(v: View, n: Node): number {
    let d = 0
    let cur: Node = n
    while (cur !== this.root) {
      cur = v.link(cur).p!
      d++
    }
    return d
  }

  emit(D: View, A: View): Patch[] {
    interface Item { depth: number; coll: number; ord: number; patch: () => Patch }
    const detach: Item[] = []
    const attach: Item[] = []
    const values: Patch[] = []
    let limbo = 0
    const collIds = new Map<Coll, number>()
    const collId = (c: Coll | null): number => {
      if (!c) return 0
      let id = collIds.get(c)
      if (id === undefined) collIds.set(c, (id = collIds.size + 1))
      return id
    }
    const cellIn = (c: Coll, key: string): Cell | undefined => c.$idx.get(key) ?? c.$gone.get(key)
    const ordIn = (c: Coll, key: string): number => {
      const t = cellIn(c, key)
      return t ? A.ord(t) : 0
    }
    const afterOf = (c: Coll, key: string): string | null => {
      const t = cellIn(c, key)
      const p = t ? A.prev(t) : null
      return p ? p.key : null
    }
    const wire = (n: ModelNode): any => {
      const o: any = { $id: n.$id }
      for (const prop of n.$t.keys as string[]) {
        const v = A.leaf(n, prop)
        if (v instanceof Coll) {
          const cs = A.cells(v)
          const waiting = (t: Cell): boolean => isModel(A.val(t)) && this.pub(D, A.val(t))
          if (v.$kind === 'list') {
            o[prop] = { $list: cs.filter(t => !waiting(t)).map(t => ({ $id: t.key, value: isModel(A.val(t)) ? wire(A.val(t)) : A.val(t) })) }
          } else if (v.$kind === 'map') {
            o[prop] = { $map: cs.filter(t => !waiting(t)).map(t => ({ $key: t.key, value: isModel(A.val(t)) ? wire(A.val(t)) : A.val(t) })) }
          } else o[prop] = { $set: cs.map(t => A.val(t)) }
        } else if (v instanceof ModelNode) o[prop] = this.pub(D, v) ? null : wire(v)
        else o[prop] = leafWire(n.$t.props[prop], v)
      }
      return o
    }
    const ownerOf = (n: Node): ModelNode => {
      const p = A.link(n).p
      return p instanceof ModelNode ? p : (p as Coll).$owner
    }

    for (const m of this.linkTouched) {
      const pd = this.pub(D, m)
      const pa = this.pub(A, m)
      const ld = D.link(m)
      const la = A.link(m)
      const changed = ld.p !== la.p || ld.k !== la.k
      if (pd && (changed || !pa)) {
        if (pa) {
          const slot = limbo++
          detach.push({ depth: this.depthOf(D, m), coll: 0, ord: 0, patch: () => ({ op: 'move', from: this.path(D, m), path: `/$limbo/${slot}` }) })
          const lp = la.p
          attach.push({
            depth: this.depthOf(A, m),
            coll: collId(lp instanceof Coll ? lp : null),
            ord: lp instanceof Coll ? ordIn(lp, la.k!) : 0,
            patch: () => {
              const p: any = { op: 'move', from: `/$limbo/${slot}`, path: this.path(A, m) }
              if (lp instanceof Coll) p.after = afterOf(lp, la.k!)
              return p
            },
          })
        } else {
          // implied by the removal of its parent; if the parent stays in the tree (even moved), the removal is its own
          const gone = ld.p !== null && !this.pub(A, ld.p)
          if (!gone) detach.push({ depth: this.depthOf(D, m), coll: 0, ord: 0, patch: () => ({ op: 'remove', path: this.path(D, m) }) })
        }
      } else if (pa && !pd) {
        const own = ownerOf(m)
        if (this.pub(D, own)) {
          const lp = la.p
          attach.push({
            depth: this.depthOf(A, m),
            coll: collId(lp instanceof Coll ? lp : null),
            ord: lp instanceof Coll ? ordIn(lp, la.k!) : 0,
            patch: () => {
              const p: any = { op: 'add', path: this.path(A, m), value: wire(m) }
              if (lp instanceof Coll) p.after = afterOf(lp, la.k!)
              return p
            },
          })
        }
      }
    }

    for (const c of this.collsTouched) {
      if (!this.pub(D, c) || !this.pub(A, c)) continue
      const prim = c.$item.kind !== 'model'
      const base = this.path(D, c)
      const baseA = this.path(A, c)
      const dc = this.depthOf(D, c) + 1
      const ac = this.depthOf(A, c) + 1
      const stays: Cell[] = []
      for (const t of c.$cells) {
        const inD = D.live(t)
        const inA = A.live(t)
        if (prim && inD && !inA) {
          detach.push({ depth: dc, coll: 0, ord: 0, patch: () => ({ op: 'remove', path: `${base}/${esc(t.key)}` }) })
        } else if (prim && !inD && inA) {
          const value = A.val(t)
          attach.push({
            depth: ac,
            coll: collId(c),
            ord: A.ord(t),
            patch: () => ({ op: 'add', path: `${baseA}/${esc(t.key)}`, value, after: afterOf(c, t.key) }),
          })
        } else if (inD && inA && (prim || D.val(t) === A.val(t))) {
          stays.push(t)
          if (prim && c.$kind !== 'set' && !Object.is(D.val(t), A.val(t))) {
            values.push({ op: 'replace', path: `${baseA}/${esc(t.key)}`, value: A.val(t) })
          }
        }
      }
      if (stays.length > 1) {
        const dRank = new Map<Cell, number>()
        stays.slice().sort((x, y) => D.ord(x) - D.ord(y)).forEach((t, i) => dRank.set(t, i))
        const byA = stays.slice().sort((x, y) => A.ord(x) - A.ord(y))
        const keep = lis(byA.map(t => dRank.get(t)!))
        byA.forEach((t, i) => {
          if (keep.has(i)) return
          const slot = limbo++
          detach.push({ depth: dc, coll: 0, ord: 0, patch: () => ({ op: 'move', from: `${base}/${esc(t.key)}`, path: `/$limbo/${slot}` }) })
          attach.push({
            depth: ac,
            coll: collId(c),
            ord: A.ord(t),
            patch: () => ({ op: 'move', from: `/$limbo/${slot}`, path: `${baseA}/${esc(t.key)}`, after: afterOf(c, t.key) }),
          })
        })
      }
    }

    for (const n of this.modelsTouched) {
      if (!this.pub(D, n) || !this.pub(A, n)) continue
      for (const prop of n.$touched) {
        const r = this.fieldOf(n, prop)
        const k = r.kind === 'nullable' ? resolve(r.inner).kind : r.kind
        if (k === 'model') continue
        const ov = D.leaf(n, prop)
        const nv = A.leaf(n, prop)
        if (!sameLeaf(n.$t.props[prop], ov, nv)) {
          values.push({ op: 'replace', path: `${this.path(A, n)}/${esc(prop)}`, value: leafWire(n.$t.props[prop], nv) })
        }
      }
    }

    detach.sort((a, b) => b.depth - a.depth)
    attach.sort((a, b) => a.depth - b.depth || a.coll - b.coll || a.ord - b.ord)
    return [...detach.map(i => i.patch()), ...attach.map(i => i.patch()), ...values]
  }

  // ---- snapshots -------------------------------------------------------------------------------------

  /**
   * The user snapshot of a subtree. Read by an observer, it subscribes to what it reads (choice 31 of API.md §5): the
   * slots of each model and the length, order and values of each collection, O(what is read).
   */
  snapshot(n: any): any {
    const obs = this.current !== null
    if (n instanceof ModelNode) {
      const o: any = {}
      for (const prop of n.$t.keys as string[]) {
        if (obs) this.track(n, prop)
        const v = n.$v[prop]
        o[prop] = v instanceof ModelNode || v instanceof Coll ? this.snapshot(v) : leafWire(n.$t.props[prop], v)
      }
      return o
    }
    if (n instanceof Coll) {
      if (obs) {
        this.track(n, 'len')
        this.track(n, 'order')
        this.track(n, 'vals')
      }
      if (n.$kind === 'map') {
        const o: any = {}
        for (let t = n.$head; t; t = t.next) o[t.key] = this.snapshot(t.v)
        return o
      }
      const out: any[] = []
      for (let t = n.$head; t; t = t.next) out.push(n.$kind === 'set' ? t.v : this.snapshot(t.v))
      return out
    }
    return n
  }

  wireOf(n: any): any {
    if (n instanceof ModelNode) {
      const o: any = { $id: n.$id }
      for (const prop of n.$t.keys as string[]) {
        const v = n.$v[prop]
        o[prop] = v instanceof ModelNode || v instanceof Coll ? this.wireOf(v) : leafWire(n.$t.props[prop], v)
      }
      return o
    }
    if (n instanceof Coll) {
      const out: any[] = []
      for (let t = n.$head; t; t = t.next) {
        out.push(n.$kind === 'list' ? { $id: t.key, value: this.wireOf(t.v) } : n.$kind === 'map' ? { $key: t.key, value: this.wireOf(t.v) } : t.v)
      }
      return n.$kind === 'list' ? { $list: out } : n.$kind === 'map' ? { $map: out } : { $set: out }
    }
    return n
  }

  // ---- computed --------------------------------------------------------------------------------------

  computed(fn: () => any): Computed {
    return new Computed(this, fn)
  }
}
