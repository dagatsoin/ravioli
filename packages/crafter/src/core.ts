/**
 * Kernel: steps, per-slot notebook (carnet), emission of patches, observers and computed values.
 * Collections are doubly linked cells with copy-on-write per cell and per header (see nodes.ts and
 * "Provisional decisions" in CRAFTER-PLAN.md): a write, a push, a move, a removal and the commit cost
 * O(what changes), not O(size of the collection).
 *
 * This file holds the state, the channels, the links and the step. The rest of the kernel is split by theme into
 * modules of methods typed `this: Core` (emit, changed, colls, build, apply, slots, snapshot), assigned to the
 * prototype at the end of this file.
 */
import { CrafterError, ErrorCode, resolve, RT } from './schema'
import { Cell, Chan, Coll, isModel, ListNode, MapNode, ModelNode, Node, SetNode } from './nodes'
import { Autorun, Computed, contentOption, Obs, TrackerObs } from './observe'
import { CRec, RRec } from './leaf'
import { EmitOps } from './emit'
import { ChangedOps } from './changed'
import { CollOps } from './colls'
import { BuildOps } from './build'
import { ApplyOps } from './apply'
import { SlotOps } from './slots'
import { SnapshotOps } from './snapshot'
import { ReconcileOps } from './reconcile'
import { OpenOps } from './open'

export { Cell, Chan, Coll, isModel, ListNode, MapNode, ModelNode, SetNode }
export type { Node }

function escapeId(s: string): string {
  return s.indexOf('\\') < 0 && s.indexOf(':') < 0 ? s : s.replace(/[\\:]/g, '\\$&')
}

export type Patch =
  | { op: 'add'; path: string; value: any; after?: string | null; keys?: 'number' }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: any }
  | { op: 'move'; from: string; path: string; after?: string | null; keys?: 'number' }
  | { op: 'reorder'; path: string; order: string[] }
export interface Batch { id: number; origin: string; patches: Patch[]; inverse?: Patch[] }

// ---------------------------------------------------------------------------------------------------
// observers

export { Computed } from './observe'
export type { Obs } from './observe'

// ---------------------------------------------------------------------------------------------------
// helpers

// ---------------------------------------------------------------------------------------------------
// views (before / after)

export interface Link { p: Node | null; k: string | null }
export interface View {
  link(n: Node): Link
  leaf(n: ModelNode, prop: string): any
  cells(c: Coll): Cell[]
  len(c: Coll): number
  live(t: Cell): boolean
  prev(t: Cell): Cell | null
  ord(t: Cell): number
  val(t: Cell): any
}

/**
 * The two views are built once per process, not per container: the same function objects for every container, so the
 * hot paths that call them (`pub`, `hasNet`, `emit`...) see one call target. The after view is stateless; the before
 * view reads the step number of its container.
 */
const AFTER_VIEW: View = {
  link: n => (n instanceof ModelNode ? { p: n.$parent, k: n.$pkey } : { p: n.$owner, k: n.$prop }),
  leaf: (n, prop) => n.$v[prop],
  cells: c => {
    const out: Cell[] = []
    for (let t = c.$head; t; t = t.next) out.push(t)
    return out
  },
  len: c => c.$len,
  live: t => t.live,
  prev: t => t.prev,
  ord: t => t.ord,
  val: t => t.v,
}

class BeforeView implements View {
  constructor(private readonly k: { stepNo: number }) {}
  link(n: Node): Link {
    return n instanceof ModelNode
      ? n.$linkStep === this.k.stepNo ? { p: n.$oldParent, k: n.$oldPkey } : { p: n.$parent, k: n.$pkey }
      : { p: n.$owner, k: n.$prop }
  }
  leaf(n: ModelNode, prop: string): any {
    return n.$vstep === this.k.stepNo && n.$touched.includes(prop) ? n.$old[prop] : n.$v[prop]
  }
  cells(c: Coll): Cell[] {
    const s = this.k.stepNo
    const out: Cell[] = []
    if (c.$hs !== s) {
      for (let t = c.$head; t; t = t.next) out.push(t)
      return out
    }
    for (let t = c.$oh; t; t = t.cs === s ? t.on : t.next) out.push(t)
    return out
  }
  len(c: Coll): number {
    return c.$hs === this.k.stepNo ? c.$olen : c.$len
  }
  live(t: Cell): boolean {
    return t.cs === this.k.stepNo ? t.ol : t.live
  }
  prev(t: Cell): Cell | null {
    return t.cs === this.k.stepNo ? t.op : t.prev
  }
  ord(t: Cell): number {
    return t.cs === this.k.stepNo ? t.oo : t.ord
  }
  val(t: Cell): any {
    return t.cs === this.k.stepNo ? t.ov : t.v
  }
}

// ---------------------------------------------------------------------------------------------------
// the container core

export interface CoreOptions {
  origin?: string
  inverse?: boolean
  onError?: (e: unknown) => void
  alwaysEmit?: boolean
}

export interface Core extends EmitOps, ChangedOps, CollOps, BuildOps, ApplyOps, SlotOps, SnapshotOps, ReconcileOps, OpenOps {}

export class Core {
  root!: ModelNode
  /** An observable container: the root is a hidden model whose one list holds the top-level objects, paths start at them. */
  flat = false
  /** The observable container that owns this core (`observable()`), or null. */
  obs: any = null
  origin: string
  inverse: boolean
  /** Option `alwaysEmit`: the batch is built even with no subscriber (read once per commit). */
  alwaysEmit: boolean
  /** Last batch built by this container (never one received by `applyBatch`); only kept with `alwaysEmit`. */
  lastBatch: Batch | undefined = undefined
  onError: (e: unknown) => void
  /** The caller gave an `onError`; without one, the errors of the observers of a step are rethrown to its caller. */
  hasOnError: boolean
  /** Errors of the observers of the wake phase in progress (only without `onError`). */
  wakeErrors: unknown[] | null = null
  /** Key of the root step in progress (the tree built at construction is minted with key 0). */
  stepKey: string | number = 0
  idPrefix: string | null = null
  idRank = 0
  batchId = 0
  /** The step in progress has a net change but nobody listens: the number advances, no batch is built. */
  net = false
  clock = 0
  stepNo = 0
  depth = 0
  doomed = false
  waking = false
  draining = false
  current: Obs | null = null
  /** Number of `track` calls in progress (an `observable()` made inside one is not refused while waking). */
  tracking = 0
  /**
   * The notebook of the step: each slot keeps its own old state at its first write (`$old`, `o*` fields of the cells,
   * collection header, `$oldParent`, `Chan.ostamp`); these arrays list what was touched, so a rollback costs
   * O(slots touched). All are emptied at commit and after a rollback.
   */
  chansTouched: Chan[] = []
  /** Flat log of the inverse-index changes: (target, slot, added) triples. */
  refLog: any[] = []
  compLog: Array<{ comp: Computed; has: boolean; value: any; clock: number; sources: Map<Chan | Computed, any>; cstep: number }> = []
  keepStamp: Chan[] = []
  linkTouched: ModelNode[] = []
  collsTouched: Coll[] = []
  modelsTouched: ModelNode[] = []
  born: ModelNode[] = []
  /** Open shape (open.ts): nodes that got a private layout in the step, nodes whose keys or collection slots changed, ... */
  layoutTouched: ModelNode[] = []
  opn: ModelNode[] = []
  /** Flat triples (node, prop, type before) of the pending fields typed in the step. */
  typedFields: any[] = []
  /** Flat quadruples (collection, item, num, kp) before a type was fixed in the step. */
  typedColls: any[] = []
  droppedColls: Coll[] = []
  /** Index of `typedColls` for `numIn` (emit.ts), valid while `numIxN` equals its length; dropped with the step. */
  numIx: Map<any, boolean> | null = null
  numIxN = -1
  pending: Autorun[] = []
  queue: Array<() => void> = []
  subscribers: Array<(b: Batch) => void> = []
  autorunSeq = 0
  changed = new Set<Chan>()
  afterView: View
  beforeView: View

  constructor(options: CoreOptions) {
    this.origin = options.origin ?? 'o'
    this.inverse = options.inverse ?? false
    this.alwaysEmit = options.alwaysEmit === true
    this.hasOnError = options.onError !== undefined
    this.onError = options.onError ?? ((e: unknown) => (globalThis as any).console.error(e))
    this.afterView = AFTER_VIEW
    this.beforeView = new BeforeView(this)
  }

  // ---- errors and guards ---------------------------------------------------------------------------

  fail(code: ErrorCode, message: string): never {
    if (this.depth > 0) this.doomed = true
    throw new CrafterError(code, message)
  }

  assertStep(): void {
    if (this.depth === 0) throw new CrafterError('WRITE_OUTSIDE_STEP', 'writes are only allowed inside a step')
  }

  /**
   * Deterministic id: `<origin>:<key>:<rank>` (`\` and `:` escaped by `\` in origin and key). The prefix is built once
   * per root step, at the first id of the step; the rank restarts at 0 at each root step (a refused step leaves no trace).
   */
  newId(): string {
    let p = this.idPrefix
    if (p === null) p = this.idPrefix = `${escapeId(this.origin)}:${escapeId(String(this.stepKey))}:`
    return p + this.idRank++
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

  // ---- state of the references and of the custom objects (the methods are in slots.ts) --------------

  /** Index id -> live instance (identities only). Entries are added at creation and removed at death or rollback. */
  ids = new Map<string, ModelNode>()
  /** References received in the batch being applied, resolved once the whole batch is placed. */
  unresolved: Array<{ n: ModelNode; prop: string; rec: RRec }> = []

  hydrating = 0

  // ---- steps -----------------------------------------------------------------------------------------

  step(fn: (root: any) => any, options?: { key?: string | number }): any {
    // the key of a nested step is ignored; the key of a root step is checked before `fn` runs
    const key = options?.key
    if (key !== undefined && this.depth === 0 && !(typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)))) {
      throw new CrafterError('INVALID_VALUE', 'a step key is a string or a finite number')
    }
    if (this.waking) {
      this.queue.push(() => this.rootStep(fn, undefined, key))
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
    return this.rootStep(fn, undefined, key)
  }

  begin(key?: string | number): void {
    this.stepNo++
    this.stepKey = key === undefined ? this.batchId + 1 : key
    this.idPrefix = null
    this.idRank = 0
    this.depth = 1
    this.doomed = false
    this.net = false
    if (this.pending.length > 0) this.pending = []
    if (this.unresolved.length > 0) this.unresolved = []
  }

  /** Empties the lists of what the step touched (commit and rollback), so nothing is retained until the next step. */
  private clearTouched(): void {
    if (this.collsTouched.length > 0) {
      for (const c of this.collsTouched) {
        c.$cells = []
        if (c.$gone.size > 0) c.$gone.clear()
      }
      this.collsTouched.length = 0
    }
    if (this.linkTouched.length > 0) this.linkTouched.length = 0
    if (this.modelsTouched.length > 0) this.modelsTouched.length = 0
    if (this.born.length > 0) this.born.length = 0
    if (this.chansTouched.length > 0) this.chansTouched.length = 0
    if (this.refLog.length > 0) this.refLog.length = 0
    if (this.compLog.length > 0) this.compLog.length = 0
    if (this.keepStamp.length > 0) this.keepStamp.length = 0
    if (this.layoutTouched.length > 0 || this.opn.length > 0 || this.typedFields.length > 0 || this.typedColls.length > 0 || this.droppedColls.length > 0) this.clearOpen()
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
      for (const prop of n.$touched) {
        const cur = n.$v[prop]
        const old = n.$old[prop]
        if (cur instanceof CRec) this.handOver(cur, old)
        n.$v[prop] = old
      }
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
    // (a node born in the step dies with it: its objects are not subscribed again)
    const bornSet = this.born.length > 0 ? new Set<ModelNode>(this.born) : null
    for (const n of this.modelsTouched) {
      if (bornSet !== null && bornSet.has(n)) continue
      for (const prop of n.$touched) {
        const old = n.$old[prop]
        if (old instanceof CRec) {
          // the previous object is subscribed again (unless it kept its subscription through a hand-over)
          if (old.unsub === null) {
            try {
              this.subscribeRec(old, n, prop)
            } catch (e) {
              this.onError(e)
            }
          }
          try {
            this.hydrate(old.obj, old.copy())
          } catch (e) {
            this.onError(e)
          }
        }
      }
    }
    for (const n of this.born) {
      for (const prop of n.$t.keys as string[]) {
        const v = n.$v[prop]
        if (v instanceof CRec) this.unsubscribeRec(v)
      }
      n.$live = false
      if (this.ids.get(n.$id) === n) this.ids.delete(n.$id)
    }
    if (this.layoutTouched.length > 0 || this.typedColls.length > 0) this.rollbackOpen()
    this.clearTouched()
    this.changed.clear()
    this.unresolved = []
    for (const a of this.pending) a.dispose()
    this.depth = 0
    this.doomed = false
    this.pending = []
  }

  /** `received`: a batch applied on a replica; it produces no batch of its own and is passed on as is. */
  rootStep(fn: (root: any) => any, received?: Batch, key?: string | number): any {
    this.begin(key)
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
        if (n.$v[prop] !== null) continue
        if (this.fieldOf(n, prop).kind === 'model' && this.pub(this.afterView, n)) {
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
    if (this.chansTouched.length > 0 && this.compLog.length === 0) {
      // a channel whose net content did not change gets its old stamp back (a computed that read it stays valid);
      // not when a computed value was recomputed inside the step: it may have read an intermediate state
      const changed = this.changed
      for (const ch of this.chansTouched) if (!changed.has(ch)) ch.stamp = ch.ostamp
      // a `custom` object replaced by one of the same state: not a change, but no computed keeps the replaced object
      for (const ch of this.keepStamp) ch.stamp = ++this.clock
    }
    let batch: Batch | null = received ?? null
    if (!received && (this.linkTouched.length > 0 || this.collsTouched.length > 0 || this.modelsTouched.length > 0)) {
      if (this.subscribers.length > 0 || this.alwaysEmit) {
        const patches = this.emit(this.beforeView, this.afterView)
        if (patches.length > 0) {
          batch = { id: this.batchId + 1, origin: this.origin, patches }
          if (this.inverse) batch.inverse = this.emit(this.afterView, this.beforeView)
          if (this.alwaysEmit) this.lastBatch = batch
        }
      } else if (this.hasNet(this.beforeView, this.afterView)) {
        // nobody listens: the number advances all the same, no patch is written
        this.net = true
      }
    }
    if (this.typedFields.length > 0 || this.typedColls.length > 0 || this.droppedColls.length > 0) this.settleOpen()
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
      } else if (v instanceof CRec) this.unsubscribeRec(v)
      else if (v instanceof ModelNode) this.kill(v)
      else if (v instanceof Coll) {
        this.release(v)
        for (let t = v.$head; t; t = t.next) if (t.v instanceof ModelNode) this.kill(t.v)
      }
    }
  }

  /** A node dies: its channels let go of their observers (O(channels of the node)). */
  release(o: { $chans: Map<string, Chan> | null; $kch?: Map<string, Chan> | null; $pch?: Map<number, Chan> | null }): void {
    const let_go = (ch: Chan): void => {
      // a computed value that read the node keeps the source: its stamp moves, so the next read recomputes and meets
      // the dead node (DEAD_INSTANCE) instead of returning the cached value; nobody is woken for that
      ch.stamp = ++this.clock
      if (this.compLog.length > 0) this.changed.delete(ch)
      if (ch.observers) {
        for (const ob of ch.observers) if (!(ob instanceof Computed)) ob.sources.delete(ch)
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
    // computed values with readers that were recomputed inside the step: their sources may be those of an
    // intermediate state, so their readers are woken as candidates and the values are revalidated on the net state
    if (this.compLog.length > 0) {
      // a read made in the step leaves a trace only if it was made on the net state: a cache that is not fresh
      // gets the state (and the sources) it had at the start of the step back; nothing is evaluated
      const memo = new Map<Computed, boolean>()
      for (const e of this.compLog) if (!e.comp.fresh(memo)) e.comp.restore(e)
    }
    this.clearTouched()
    if (changed.size > 0) this.changed = new Set()
    this.depth = 0
    if (pending.length > 0) this.pending = []
    if (batch) this.batchId = batch.id
    else if (this.net) {
      this.net = false
      this.batchId++
    }
    this.wake(batch, pending, changed)
  }

  wake(batch: Batch | null, pending: Autorun[], changed: Set<Chan>): void {
    const outer = this.waking
    if (batch === null && pending.length === 0 && changed.size === 0) {
      // nothing to tell and nobody to wake
      if (!outer) {
        if (this.queue.length > 0) this.drain()
        this.sweep()
      }
      return
    }
    // without an `onError`, the errors of this wake phase are kept and rethrown once everything has run
    const collect = !outer && !this.hasOnError && !this.draining && this.wakeErrors === null
    if (collect) this.wakeErrors = []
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
    const errors = collect ? this.wakeErrors : null
    if (collect) this.wakeErrors = null
    if (!outer) {
      this.drain()
      this.sweep()
    }
    if (errors !== null && errors.length > 0) {
      const Agg = (globalThis as any).AggregateError
      if (errors.length === 1) throw errors[0]
      if (Agg) throw new Agg(errors, 'several observers failed')
      throw Object.assign(new Error('several observers failed'), { errors })
    }
  }

  guard(fn: () => void): void {
    try {
      fn()
    } catch (e) {
      if (this.wakeErrors !== null) this.wakeErrors.push(e)
      else this.onError(e)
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

  // ---- computed --------------------------------------------------------------------------------------

  computed(fn: () => any, options?: unknown): Computed {
    return new Computed(this, fn, options === undefined ? false : contentOption(options))
  }

  /** Runs `fn` with the recording of reads switched off. */
  untracked<R>(fn: () => R): R {
    const prev = this.current
    this.current = null
    try {
      return fn()
    } finally {
      this.current = prev
    }
  }

  tracker(onInvalidate: () => void): TrackerObs {
    return new TrackerObs(this, onInvalidate)
  }
}

Object.assign(Core.prototype, EmitOps, ChangedOps, CollOps, BuildOps, ApplyOps, SlotOps, SnapshotOps, ReconcileOps, OpenOps)
