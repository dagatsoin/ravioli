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
import { Cell, Chan, Coll, isModel, ListNode, MapNode, ModelNode, Node, SetNode, SlotIdx, touchedAt } from './nodes'
import { Autorun, Computed, contentOption, NOVAL, Obs, record, TrackerObs } from './observe'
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
import { DescentOps } from './descent'
import { FreeOps } from './free'
import type { FreeState } from './free'
import { isRefusal } from './refusal'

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
/** `epoch` is left out when it is 0 (choice 73, A2-B3); read an absent one as 0 (A2-B4). */
export interface Batch {
  id: number
  epoch?: number
  origin: string
  patches: Patch[]
  inverse?: Patch[]
  /** On a fork batch only: the fork step, equal to `id` (choice 71, EP10). */
  forkFrom?: number
  /** On a fork batch only: the pair the patches apply on. */
  base?: { epoch: number; id: number }
  /** Reserved for a signed hash: never written nor read by Crafter (EP22). */
  hash?: string
}

/**
 * A patch as a received batch hands it out: no field can be written. A write inside `value` is not refused by the types,
 * so that a read keeps the type it has.
 */
export type ReadonlyPatch =
  | { readonly op: 'add'; readonly path: string; readonly value: any; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'remove'; readonly path: string }
  | { readonly op: 'replace'; readonly path: string; readonly value: any }
  | { readonly op: 'move'; readonly from: string; readonly path: string; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'reorder'; readonly path: string; readonly order: ReadonlyArray<string> }
/** A `Batch` read only, by the types alone; a `Batch` is one. */
export interface ReadonlyBatch {
  readonly id: number
  readonly epoch?: number
  readonly origin: string
  readonly patches: ReadonlyArray<ReadonlyPatch>
  readonly inverse?: ReadonlyArray<ReadonlyPatch>
  readonly forkFrom?: number
  readonly base?: { readonly epoch: number; readonly id: number }
  readonly hash?: string
}

/** The epoch of a batch or of a hydration: absent (or `undefined`) is 0; present, a non-negative safe integer or `BAD_PATCH` (A2-B4). */
export function epochOf(v: unknown, what: string): number {
  if (v === undefined) return 0
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) {
    throw new CrafterError('BAD_PATCH', `the epoch of ${what} is a non-negative safe integer`)
  }
  return v
}

/** `{ batch, state }` in epoch 0 (the alpha's, to the character), `{ batch, epoch, state }` above (A2-B5). */
export function hydrationOf(core: Core, root: any): { batch: number; epoch?: number; state: any } {
  return core.epoch === 0
    ? { batch: core.batchId, state: core.wireOf(root) }
    : { batch: core.batchId, epoch: core.epoch, state: core.wireOf(root) }
}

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
  next(t: Cell): Cell | null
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
  next: t => t.next,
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
    if (n.$vstep !== this.k.stepNo) return n.$v[prop]
    const i = touchedAt(n, prop)
    return i < 0 ? n.$v[prop] : n.$touched[i + 1]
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
  next(t: Cell): Cell | null {
    return t.cs === this.k.stepNo ? t.on : t.next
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
  /** Choice 74: a custom signal with no open transaction is refused (`WRITE_OUTSIDE_STEP`), never a root step. */
  owned?: boolean
}

/**
 * A nested transaction in progress (a savepoint): the length of every undo log when it opened, and what it must give
 * back. Pooled per depth (`Core.levels`): an open allocates nothing once the depth has been reached.
 */
export class Level {
  /** Number that tells this level's entries from the other levels' (never reused): the flag of cells, headers and computed values. */
  serial = 0
  outerSerial = 0
  outerDoomed = false
  idRank = 0
  fMark = 0
  cMark = 0
  hMark = 0
  lkMark = 0
  layMark = 0
  dropMark = 0
  fixMark = 0
  cmpMark = 0
  refMark = 0
  compMark = 0
  linkMark = 0
  bornMark = 0
  pendMark = 0
  opnMark = 0
  tfMark = 0
  tcMark = 0
  dcMark = 0
  ocMark = 0
  /** Open nodes whose layout this level already cloned (once per level). */
  lay: Set<ModelNode> | null = null
}

/** A store of an undo log longer than this (in words) is dropped when the last level closes. */
const KEEP_WORDS = 4096

/** Clears the words `from..to` of a log store (the entries above its top retain nothing). */
function clearWords(log: any[], from: number, to: number): void {
  for (let i = from; i < to; i++) log[i] = undefined
}

/** The store to keep for a log closed at the root: a fresh one when it grew past `KEEP_WORDS` (whatever its top), else itself with the words below `top` cleared. */
function emptiedStore(log: any[], top: number): any[] {
  if (log.length > KEEP_WORDS) return []
  if (top > 0) clearWords(log, 0, top)
  return log
}

export interface Core extends EmitOps, ChangedOps, CollOps, BuildOps, ApplyOps, SlotOps, SnapshotOps, ReconcileOps, OpenOps, DescentOps, FreeOps {}

export class Core {
  root!: ModelNode
  /** An observable container: the root is a hidden model whose one list holds the top-level objects, paths start at them. */
  flat = false
  /**
   * A free container (free.ts, choice 68): `flat` too, since its objects are open, but its root is one object, written whole by
   * its owner. `null` on any other container; on a free one, what it keeps to describe keys (its table of layouts, LY1).
   */
  free: FreeState | null = null
  /** The observable container that owns this core (`observable()`), or null. */
  obs: any = null
  readonly origin: string
  inverse: boolean
  /** Option `alwaysEmit`: the batch is built even with no subscriber (read once per commit). */
  alwaysEmit: boolean
  /** Option `owned` (choice 74): read only when a custom signal arrives with no open transaction. */
  readonly owned: boolean
  /** Last batch built by this container (never one received by `applyBatch`); only kept with `alwaysEmit`. */
  lastBatch: Batch | undefined = undefined
  onError: (e: unknown) => void
  /** The caller gave an `onError`; without one, the errors of the observers of a step are rethrown to its caller. */
  hasOnError: boolean
  /** Errors of the observers of the wake phase in progress (only without `onError`). */
  wakeErrors: unknown[] | null = null
  /**
   * Key of the root step in progress (the tree built at construction is minted with key 0); `undefined`: the default
   * one, built by `newId` at the first id of the step (EP19).
   */
  stepKey: string | number | undefined = 0
  /**
   * True while the function of a fork given no key runs (written by fork.ts alone): the key it handed to `begin` is a
   * default one. Read only when a minted id is already held (`freeRank`; FREE-RANK.md, FR9).
   */
  landing = false
  idPrefix: string | null = null
  idRank = 0
  /**
   * `<escaped origin>:<epoch>.`, what comes before the batch number in the prefix of a default key above epoch 0
   * (NEWID-BYTES.md, NB1, NB2), and the epoch it was built for. Built by `buildIdHead` at the first such id of an epoch; no
   * writer of `epoch` clears it, `newId` compares.
   */
  idHead = ''
  idHeadEpoch = 0
  batchId = 0
  /** The epoch of the container: the one it was born with (0, or its hydration's); only a fork moves it (EP3). */
  epoch = 0
  /** The fork step of the epoch the container is in; `undefined` in epoch 0 (EP6, EP17). */
  forkFrom: number | undefined = undefined
  /** The step in progress has a net change but nobody listens: the number advances, no batch is built. */
  net = false
  clock = 0
  /**
   * Moves when a validation of a computed value can be undone without the clock moving: a rollback, an abandoned level,
   * a computed value given back (`restore`), a channel freed by `sweep`. A computed value remembers the (clock, vtick)
   * at which it was last found valid (observe.ts, `peek`).
   */
  vtick = 0
  /** Last run id given to an observer (observe.ts, `record`). */
  runSeq = 0
  stepNo = 0
  depth = 0
  /** The innermost open transaction is doomed (a failed write may have left it half done): it cannot be kept. */
  doomed = false
  /** The root transaction is doomed by something else than its own writes (a `hydrate` that threw while an abandon was undone). */
  rootDoomed = false
  /** Number of nested transactions open (0: the root level, nothing is logged). */
  lv = 0
  /** Serial of the innermost open nested transaction (0 at the root level). */
  lvSerial = 0
  lvCounter = 0
  levels: Level[] = []
  /** Number of computed functions running: `transaction` from there is an error (T27). */
  computing = 0
  /**
   * Undo logs of the nested transactions (flat, one mark per level in `Level`): written only while `lv !== 0`, emptied
   * when the last level closes and at every commit and rollback. The root notebook is untouched.
   * `fLog`: (node, prop, old value, first write of the prop in the step); `cLog`: (coll, cell, prev, next, v, live, ord, first
   * touch of the cell in the step); `hLog`: (coll, head, tail, len, plo, phi, pre, punt, first touch of the header);
   * `lkLog`: (node, parent, key); `layLog`: (node, layout, first clone in the step); `dropLog`, `fixLog`: (coll, old `$bs` / `$fixK`);
   * `cmpLog`: (computed, has, value, clock, srcs, seen, cstep, clv).
   */
  fLog: any[] = []
  cLog: any[] = []
  hLog: any[] = []
  lkLog: any[] = []
  /**
   * The four hot logs keep their stores across levels and steps: the entries are those below the top (`fTop`, ... in words),
   * the marks of `Level` are tops, the words above a top are cleared (memory only) when it goes down, and a store that grew
   * past `KEEP_WORDS` is dropped at the root close. `fBase` is the `fMark` of the innermost level (0 at the root level).
   */
  fTop = 0
  cTop = 0
  hTop = 0
  lkTop = 0
  fBase = 0
  layLog: any[] = []
  dropLog: any[] = []
  /** (coll, old `$owner`, old `$prop`): a collection that `openPut` re-parented (a replica move); kept to the end of the step like `droppedColls`. */
  ownLog: any[] = []
  fixLog: any[] = []
  cmpLog: any[] = []
  /**
   * Compaction of `fLog` (guard 4): when the part of the innermost level passes `fLimit` entries it keeps the oldest entry of
   * each slot; `fLimit` doubles when more than half survives, and is reset when the logs are emptied. `lkLog` has no such
   * bound (a documented gap): 3 words per link change inside nested transactions, until the outermost one closes.
   */
  fLimit = 4096
  /** A nested transaction was opened in this step: the logs are emptied at its end (the single test of `clearTouched`). */
  lvUsed = false
  waking = false
  draining = false
  current: Obs | null = null
  /** Number of `track` calls in progress (an `observable()` made inside one is not refused while waking). */
  tracking = 0
  /**
   * The notebook of the step: each slot keeps its own old state at its first write (`$touched` pairs, `o*` fields of the cells,
   * collection header, `$oldParent`, `Chan.ostamp`); these arrays list what was touched, so a rollback costs
   * O(slots touched). All are emptied at commit and after a rollback.
   */
  chansTouched: Chan[] = []
  /**
   * Flat log of the inverse-index changes: (target, slot, added) triples. A store kept from step to step, as `modelsTouched`
   * is: its entries are the `refN` first words (never read its `length`), the words above are cleared.
   */
  refLog: any[] = []
  refN = 0
  compLog: Array<{ comp: Computed; has: boolean; value: any; clock: number; srcs: Array<Chan | Computed>; seen: any[]; cstep: number }> = []
  keepStamp: Chan[] = []
  linkTouched: ModelNode[] = []
  collsTouched: Coll[] = []
  /** A store: its entries are the `modelsN` first (never read its `length`), the words above are cleared. */
  modelsTouched: ModelNode[] = []
  modelsN = 0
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
  subscribers: Array<(b: ReadonlyBatch) => void> = []
  autorunSeq = 0
  changed = new Set<Chan>()
  afterView: View
  beforeView: View

  constructor(options: CoreOptions) {
    this.origin = options.origin ?? 'o'
    this.inverse = options.inverse ?? false
    this.alwaysEmit = options.alwaysEmit === true
    this.owned = options.owned === true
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
    // the default key is the pair the step would produce (EP19); `batchId` does not move before the last id of a step
    if (p === null) {
      // above epoch 0 that pair is `<epoch>.<n>`, which needs no escape: the head holds all of it but `<n>` (NB1)
      if (this.stepKey === undefined && this.epoch !== 0) p = (this.idHeadEpoch === this.epoch ? this.idHead : this.buildIdHead()) + (this.batchId + 1) + ':'
      else p = `${escapeId(this.origin)}:${escapeId(String(this.stepKey ?? this.batchId + 1))}:`
      this.idPrefix = p
    }
    return p + this.idRank++
  }

  /** The head of the epoch the container is in, built and kept (NEWID-BYTES.md, NB2). Out of line: the rebuild stays out of `newId`. */
  buildIdHead(): string {
    const head = `${escapeId(this.origin)}:${this.epoch}.`
    this.idHead = head
    this.idHeadEpoch = this.epoch
    return head
  }

  /**
   * The id just minted is already held. Under a key given by the caller: `DUPLICATE_ID` (FREE-RANK.md, FR5). With no key,
   * the next rank whose id is free in `held` and is not a name of the entry in hand (FR1, FR11); the counter is left one
   * above it (FR2). Out of line on purpose: the places that mint keep their shape.
   */
  freeRank(id: string, held: { has(id: string): boolean }, holder: 'container' | 'list', named: Set<string> | null = null): string {
    if (this.stepKey !== undefined && !this.landing) this.fail('DUPLICATE_ID', `id "${id}" is already held by the ${holder}`)
    let next = this.newId()
    while (held.has(next) || (named !== null && named.has(next))) next = this.newId()
    return next
  }

  // ---- channels --------------------------------------------------------------------------------------

  chanOf(owner: { $chans: Map<string, Chan> | null }, name: string): Chan {
    const m = (owner.$chans ||= new Map())
    let ch = m.get(name)
    if (!ch) m.set(name, (ch = new Chan()))
    return ch
  }

  /**
   * The reader registers the source; it is registered at the source when the observer ends (see observe.ts). Same as
   * `record` for a channel (which passes `NOVAL`: no value to overwrite on a repeated read, so no `lastIdx` kept
   * here); keep in sync.
   */
  track(owner: { $chans: Map<string, Chan> | null }, name: string): void {
    const o = this.current
    if (o) {
      const ch = this.chanOf(owner, name)
      if (ch.lastBy !== o.runId) {
        ch.lastBy = o.runId
        o.srcs.push(ch)
        o.seen.push(undefined)
      }
    }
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
    record(o, ch, NOVAL)
  }

  /** Reads the presence of a key (`has` of a map): a channel of its own, which a value replaced at the key does not wake. */
  trackHas(c: Coll, key: string): void {
    const o = this.current
    if (!o) return
    const m = (c.$hch ||= new Map())
    let ch = m.get(key)
    if (!ch) {
      m.set(key, (ch = new Chan()))
      ch.owner = c
      ch.kind = 3
      ch.hkey = key
    }
    record(o, ch, NOVAL)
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
    record(o, ch, NOVAL)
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
    let dropped = false
    for (const ch of cand) {
      if (ch.listed && ch.watch === 0 && (!ch.observers || ch.observers.size === 0)) {
        ch.owner!.$drop(ch)
        dropped = true
      }
    }
    // a computed value that read a freed channel is stale now, with no move of the clock
    if (dropped) this.vtick++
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
    if (this.lv !== 0) {
      const t = this.lkTop
      const lk = this.lkLog
      lk[t] = n
      lk[t + 1] = n.$parent
      lk[t + 2] = n.$pkey
      this.lkTop = t + 3
    }
    n.$parent = parent
    n.$pkey = key
  }

  // ---- state of the references and of the custom objects (the methods are in slots.ts) --------------

  /** Index id -> live instance (identities only). Entries are added at creation and removed at death or rollback. */
  ids = new SlotIdx<ModelNode>()
  /** References received in the batch being applied, resolved once the whole batch is placed. */
  unresolved: Array<{ n: ModelNode; prop: string; rec: RRec }> = []

  hydrating = 0

  // ---- steps -----------------------------------------------------------------------------------------

  /**
   * The one atomic unit (spec section 4, "Transactions and nesting"): a root transaction when none is open, a nested one
   * (a savepoint) otherwise. Returns what `fn` returns, a refusal included.
   */
  transaction(fn: (root: any) => any, options?: { key?: string | number }): any {
    if (this.computing > 0) throw new CrafterError('TRANSACTION_IN_COMPUTED', 'a transaction cannot be opened from the function of a computed value')
    // the key of a nested transaction is ignored; the key of a root transaction is checked before `fn` runs
    const key = options?.key
    if (key !== undefined && this.depth === 0 && !(typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)))) {
      throw new CrafterError('INVALID_VALUE', 'a transaction key is a string or a finite number')
    }
    if (this.waking) {
      this.queue.push(() => this.rootStep(fn, undefined, key))
      return undefined
    }
    if (this.depth > 0) return this.nested(fn)
    return this.rootStep(fn, undefined, key)
  }

  /** A nested transaction: its savepoint is the length of the undo logs; abandoned (refused, failed, doomed) it gives them back. */
  nested(fn: (root: any) => any): any {
    const f = this.openLevel()
    let result: any
    try {
      result = fn(this.root)
    } catch (e) {
      this.abandon(f)
      throw e
    }
    if (isRefusal(result)) {
      this.abandon(f)
      return result
    }
    if (this.doomed) {
      this.abandon(f)
      throw new CrafterError('TRANSACTION_DOOMED', 'a write failed in this transaction: it cannot be kept')
    }
    this.keepLevel(f)
    return result
  }

  openLevel(): Level {
    let f = this.levels[this.lv]
    if (f === undefined) f = this.levels[this.lv] = new Level()
    f.outerSerial = this.lvSerial
    f.outerDoomed = this.doomed
    f.serial = ++this.lvCounter
    f.idRank = this.idRank
    f.fMark = this.fBase = this.fTop
    f.cMark = this.cTop
    f.hMark = this.hTop
    f.lkMark = this.lkTop
    f.layMark = this.layLog.length
    f.dropMark = this.dropLog.length
    f.fixMark = this.fixLog.length
    f.cmpMark = this.cmpLog.length
    f.refMark = this.refN
    f.compMark = this.compLog.length
    f.linkMark = this.linkTouched.length
    f.bornMark = this.born.length
    f.pendMark = this.pending.length
    f.opnMark = this.opn.length
    f.tfMark = this.typedFields.length
    f.tcMark = this.typedColls.length
    f.dcMark = this.droppedColls.length
    f.ocMark = this.ownLog.length
    f.lay = null
    this.lvUsed = true
    this.lv++
    this.lvSerial = f.serial
    this.doomed = false
    return f
  }

  /** Keeping merges into the enclosing level: its entries stay in the logs, above the mark of the level that encloses it. */
  keepLevel(f: Level): void {
    this.lv--
    this.lvSerial = f.outerSerial
    this.doomed = f.outerDoomed
    if (f.lay !== null) f.lay = null
    if (this.lv === 0) this.clearLevelLogs()
    else {
      this.fBase = this.levels[this.lv - 1].fMark
      if (this.fTop - this.fBase > 4 * this.fLimit) this.compactFields()
    }
  }

  /** Keeps, in the part of the innermost level, the oldest entry of each (node, prop): all an abandon reads (the `first` entries are the oldest, so they stay, in order). */
  compactFields(): void {
    const log = this.fLog
    const mark = this.fBase
    const len = this.fTop
    const seen = new Map<ModelNode, Set<string>>()
    let w = mark
    for (let r = mark; r < len; r += 4) {
      const n: ModelNode = log[r]
      const prop: string = log[r + 1]
      let s = seen.get(n)
      if (s === undefined) seen.set(n, (s = new Set()))
      if (s.has(prop)) continue
      s.add(prop)
      if (w !== r) {
        log[w] = n
        log[w + 1] = prop
        log[w + 2] = log[r + 2]
        log[w + 3] = log[r + 3]
      }
      w += 4
    }
    clearWords(log, w, len)
    this.fTop = w
    if ((w - mark) > 2 * this.fLimit) this.fLimit *= 2
  }

  clearLevelLogs(): void {
    this.fLimit = 4096
    this.fBase = 0
    // a log the level did not write (top 0) and that did not grow is left alone
    if (this.fTop > 0 || this.fLog.length > KEEP_WORDS) this.fLog = emptiedStore(this.fLog, this.fTop)
    this.fTop = 0
    if (this.cTop > 0 || this.cLog.length > KEEP_WORDS) this.cLog = emptiedStore(this.cLog, this.cTop)
    this.cTop = 0
    if (this.hTop > 0 || this.hLog.length > KEEP_WORDS) this.hLog = emptiedStore(this.hLog, this.hTop)
    this.hTop = 0
    if (this.lkTop > 0 || this.lkLog.length > KEEP_WORDS) this.lkLog = emptiedStore(this.lkLog, this.lkTop)
    this.lkTop = 0
    if (this.layLog.length > 0) this.layLog.length = 0
    if (this.dropLog.length > 0) this.dropLog.length = 0
    if (this.fixLog.length > 0) this.fixLog.length = 0
    if (this.cmpLog.length > 0) this.cmpLog.length = 0
  }

  /**
   * Gives the container the state it had when the level opened: the logs are replayed backwards down to its marks (a
   * duplicate entry is harmless: the oldest wins), what the level first touched leaves the root notebook (so the commit
   * sees what it would have seen without the level), then the computed values, births and autoruns of the level; the
   * `custom` hand-over and `hydrate`, which are user code, run last, once the level is closed.
   */
  abandon(f: Level): void {
    let custom: any[] | null = null
    let lost: Coll[] | null = null
    // inverse index of the references
    const refLog = this.refLog
    for (let i = this.refN - 3; i >= f.refMark; i -= 3) {
      if (refLog[i + 2]) refLog[i].$refs.delete(refLog[i + 1])
      else refLog[i].$refs.add(refLog[i + 1])
    }
    if (this.refN > f.refMark) {
      clearWords(refLog, f.refMark, this.refN)
      this.refN = f.refMark
    }
    // fields
    const fl = this.fLog
    for (let i = this.fTop - 4; i >= f.fMark; i -= 4) {
      const n: ModelNode = fl[i]
      const prop: string = fl[i + 1]
      const old = fl[i + 2]
      const cur = n.$v[prop]
      if (cur !== old && (cur instanceof CRec || old instanceof CRec)) (custom ||= []).push(n, prop, cur, old)
      // a collection the refused level created leaves its slot: dead after the abandon (rollback path only)
      if (cur !== old && cur instanceof Coll) (lost ||= []).push(cur)
      n.$v[prop] = old
      if (fl[i + 3] === true) {
        // first write of the prop in the step: it leaves the notebook (the order of the patches is the oracle's)
        n.$tn -= 2
        n.$touched[n.$tn + 1] = undefined
        if (n.$tn === 0) {
          n.$vstep = -1
          ;(this.modelsTouched as any[])[--this.modelsN] = undefined
        }
      }
    }
    if (this.fTop > f.fMark) {
      clearWords(fl, f.fMark, this.fTop)
      this.fTop = f.fMark
    }
    // cells, then headers
    const cl = this.cLog
    for (let i = this.cTop - 8; i >= f.cMark; i -= 8) {
      const c: Coll = cl[i]
      const t: Cell = cl[i + 1]
      const wasLive = t.live
      t.prev = cl[i + 2]
      t.next = cl[i + 3]
      t.v = cl[i + 4]
      t.live = cl[i + 5]
      t.ord = cl[i + 6]
      // a touched cell that is not live is in `$gone` under its key, a live one in `$idx`: only a cell that changes side moves
      if (t.live !== wasLive) {
        if (t.live) {
          c.$idx.set(t.key, t)
          if (c.$gone.get(t.key) === t) c.$gone.delete(t.key)
        } else {
          if (c.$idx.get(t.key) === t) c.$idx.delete(t.key)
          // first touched in the level while not live: the level created it, nothing to park
          if (cl[i + 7] !== true) c.$gone.set(t.key, t)
        }
      }
      if (cl[i + 7] === true) {
        c.$cells.pop()
        t.cs = -1
      }
    }
    if (this.cTop > f.cMark) {
      clearWords(cl, f.cMark, this.cTop)
      this.cTop = f.cMark
    }
    const hl = this.hLog
    for (let i = this.hTop - 9; i >= f.hMark; i -= 9) {
      const c: Coll = hl[i]
      c.$head = hl[i + 1]
      c.$tail = hl[i + 2]
      c.$len = hl[i + 3]
      c.$plo = hl[i + 4]
      c.$phi = hl[i + 5]
      c.$pre = hl[i + 6]
      c.$punt = hl[i + 7]
      c.$pos = null
      if (hl[i + 8] === true) {
        c.$cells = []
        if (c.$gone.size > 0) c.$gone.clear()
        c.$hs = -1
        this.collsTouched.pop()
      }
    }
    if (this.hTop > f.hMark) {
      clearWords(hl, f.hMark, this.hTop)
      this.hTop = f.hMark
    }
    // links
    const lk = this.lkLog
    for (let i = this.lkTop - 3; i >= f.lkMark; i -= 3) {
      const n: ModelNode = lk[i]
      n.$parent = lk[i + 1]
      n.$pkey = lk[i + 2]
    }
    if (this.lkTop > f.lkMark) {
      clearWords(lk, f.lkMark, this.lkTop)
      this.lkTop = f.lkMark
    }
    const lt = this.linkTouched
    for (let i = lt.length - 1; i >= f.linkMark; i--) lt[i].$linkStep = -1
    if (lt.length > f.linkMark) lt.length = f.linkMark
    // open shape: layouts, pending types, kinds of keys, dropped collections, changed keys
    if (this.layLog.length > f.layMark || this.typedColls.length > f.tcMark || this.dropLog.length > f.dropMark || this.fixLog.length > f.fixMark || this.ownLog.length > f.ocMark) this.abandonOpen(f)
    if (this.opn.length > f.opnMark) this.opn.length = f.opnMark
    if (this.typedFields.length > f.tfMark) this.typedFields.length = f.tfMark
    // computed values recomputed since the level opened get their cache, clock, sources and registrations back (B1)
    const cm = this.cmpLog
    for (let i = cm.length - 8; i >= f.cmpMark; i -= 8) {
      const comp: Computed = cm[i]
      comp.restoreTo(cm[i + 1], cm[i + 2], cm[i + 3], cm[i + 4], cm[i + 5], cm[i + 6])
      comp.clv = cm[i + 7]
    }
    if (cm.length > f.cmpMark) cm.length = f.cmpMark
    if (this.compLog.length > f.compMark) this.compLog.length = f.compMark
    // the validations made inside the abandoned level are void (rule B1)
    this.vtick++
    // births: dead as soon as the level is abandoned; their ranks are given back
    let dead: ModelNode[] | null = null
    const born = this.born
    for (let i = born.length - 1; i >= f.bornMark; i--) {
      const n = born[i]
      n.$live = false
      if (this.ids.get(n.$id) === n) this.ids.delete(n.$id)
      ;(dead ||= []).push(n)
    }
    if (born.length > f.bornMark) born.length = f.bornMark
    this.idRank = f.idRank
    // autoruns and reactions created in the level never run
    const pend = this.pending
    for (let i = pend.length - 1; i >= f.pendMark; i--) pend[i].dispose()
    if (pend.length > f.pendMark) pend.length = f.pendMark
    // the level is closed; what follows is user code, and what it writes belongs to the enclosing transaction
    this.lv--
    this.lvSerial = f.outerSerial
    this.doomed = f.outerDoomed
    if (f.lay !== null) f.lay = null
    if (this.lv === 0) this.clearLevelLogs()
    else this.fBase = this.levels[this.lv - 1].fMark
    // hand the subscriptions back first (a record held by a dead node may hold R1's), then release the births' (B1)
    if (custom !== null) this.giveBackCustom(custom)
    if (lost !== null) this.killLostColls(lost, true)
    if (dead !== null) {
      for (const n of dead) {
        for (const prop of n.$t.keys as string[]) {
          const v = n.$v[prop]
          if (v instanceof CRec) this.unsubscribeRec(v)
        }
      }
    }
  }

  /**
   * An abandon gives each `custom` field the record it held: the object that replaced it is released, the one it held is
   * subscribed again (unless it kept its subscription through a hand-over) and hydrated with the state it had. A
   * `hydrate` that throws goes to `onError` and dooms the root transaction (T21).
   */
  giveBackCustom(list: any[]): void {
    for (let i = 0; i < list.length; i += 4) {
      const cur = list[i + 2]
      if (cur instanceof CRec) this.handOver(cur, list[i + 3])
    }
    const done = new Map<ModelNode, Set<string>>()
    for (let i = 0; i < list.length; i += 4) {
      const n: ModelNode = list[i]
      const prop: string = list[i + 1]
      let props = done.get(n)
      if (props === undefined) done.set(n, (props = new Set()))
      if (props.has(prop)) continue
      props.add(prop)
      if (!n.$live) continue
      const rec = n.$v[prop]
      if (!(rec instanceof CRec)) continue
      if (rec.unsub === null) {
        try {
          this.subscribeRec(rec, n, prop)
        } catch (e) {
          this.onError(e)
        }
      }
      try {
        this.hydrate(rec.obj, rec.copy())
      } catch (e) {
        this.onError(e)
        this.rootDoomed = true
      }
      // a computed value read by `hydrate` saw a half-restored state: the field moves again, so it recomputes once
      this.bump(n, prop)
    }
  }

  begin(key?: string | number): void {
    this.stepNo++
    this.stepKey = key
    this.idPrefix = null
    this.idRank = 0
    this.depth = 1
    this.doomed = false
    this.rootDoomed = false
    this.net = false
    // never carried over from a rollback that threw
    this.emptyKills()
    if (this.pairN > 0 || this.replN > 0 || this.handMoved !== null) this.forgetPlaces()
    if (this.pending.length > 0) this.pending = []
    if (this.unresolved.length > 0) this.unresolved = []
  }

  /** Places that changed occupant in the commit in progress (descent.ts): triples old node, new node, place; collections that lost an element. */
  pairs: any[] = []
  pairN = 0
  /** The collections that lost an element: a store kept from step to step (`replN` entries in use), a collection noted once per step (`$rstep`). */
  replColls: Coll[] = []
  replN = 0
  /** Number of the walk in progress (the stamps `pl` and `wk` of the readers, descent.ts). */
  walkNo = 0
  /** The nodes and collections that died in the commit in progress and have channels, or hold such under them (`kill`; descent.ts). */
  hot: Set<ModelNode | Coll> | null = null
  /** For each marked node that has marked children: the props that hold them (`kill`), so `descend` reads those fields only. */
  hotKids: Map<ModelNode, string[]> | null = null
  /** The readers to hand over and the channels that name their new source (gathered before `letGo`, applied at the end of `seal`). */
  handMoved: Set<Obs> | null = null
  handChans: Chan[] | null = null

  /** Empties the lists of what the step touched (commit and rollback), so nothing is retained until the next step. */
  private clearTouched(): void {
    if (this.collsTouched.length > 0) {
      for (const c of this.collsTouched) {
        // in place: no allocation per step (a held step's journal owns a copy, hold.ts)
        if (c.$cells.length > 0) c.$cells.length = 0
        if (c.$gone.size > 0) c.$gone.clear()
      }
      this.collsTouched.length = 0
    }
    if (this.linkTouched.length > 0) this.linkTouched.length = 0
    // kept stores (`emptiedStore`): an abandon may leave one long with no entry, so its length is looked at too
    if (this.modelsN > 0 || this.modelsTouched.length > KEEP_WORDS) {
      this.modelsTouched = emptiedStore(this.modelsTouched, this.modelsN)
      this.modelsN = 0
    }
    if (this.born.length > 0) this.born.length = 0
    if (this.chansTouched.length > 0) this.chansTouched.length = 0
    if (this.refN > 0 || this.refLog.length > KEEP_WORDS) {
      this.refLog = emptiedStore(this.refLog, this.refN)
      this.refN = 0
    }
    if (this.compLog.length > 0) this.compLog.length = 0
    if (this.keepStamp.length > 0) this.keepStamp.length = 0
    if (this.lvUsed) {
      this.lvUsed = false
      this.lv = 0
      this.lvSerial = 0
      this.clearLevelLogs()
    }
    if (this.layoutTouched.length > 0 || this.opn.length > 0 || this.typedFields.length > 0 || this.typedColls.length > 0 || this.droppedColls.length > 0 || this.ownLog.length > 0) this.clearOpen()
  }

  /** Gives every slot its old state, from what it kept at its first write: O(slots touched). */
  rollback(): void {
    const refLog = this.refLog
    for (let i = this.refN - 3; i >= 0; i -= 3) {
      if (refLog[i + 2]) refLog[i].$refs.delete(refLog[i + 1])
      else refLog[i].$refs.add(refLog[i + 1])
    }
    this.vtick++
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
    let lost: Coll[] | null = null
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const cur = n.$v[prop]
        const old = tl[i + 1]
        if (cur instanceof CRec) this.handOver(cur, old)
        else if (cur !== old && cur instanceof Coll) (lost ||= []).push(cur)
        n.$v[prop] = old
      }
      n.$vstep = -1
    }
    if (this.ownLog.length > 0) this.restoreOwners(0)
    if (lost !== null) this.killLostColls(lost, false)
    if (this.droppedColls.length > 0) this.killDroppedAbandoned(0, false)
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
    // a commit that failed while it killed nodes: they live again before any user code runs (`hydrate` may read them;
    // the births among them die further down), their custom objects subscribed again, their channels untouched
    // (`release` is deferred to `seal`)
    this.emptyRelease()
    if (this.killN > 0) {
      for (let i = this.killN - 1; i >= 0; i--) {
        const n = this.killed[i]
        n.$live = true
        if (!this.ids.has(n.$id)) this.ids.set(n.$id, n)
      }
      for (let i = this.killN - 1; i >= 0; i--) {
        const n = this.killed[i]
        if (bornSet !== null && bornSet.has(n)) continue
        for (const prop of n.$t.keys as string[]) {
          const v = n.$v[prop]
          if (v instanceof CRec && v.unsub === null) {
            try {
              this.subscribeRec(v, n, prop)
            } catch (e) {
              this.onError(e)
            }
          }
        }
      }
      this.emptyKilled()
    }
    // No bump of the stamps of the custom fields after `hydrate` here (unlike an abandoned nested level, see
    // `giveBackCustom`): a refused root step must leave every computed as it was (the replay oracle "a computed was
    // recomputed after a refused step"), and the caches given back above are not touched by a recomputation in `hydrate`.
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      if (bornSet !== null && bornSet.has(n)) continue
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const old = tl[i + 1]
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
    this.rootDoomed = false
    this.pending = []
  }

  /** `received`: a batch applied on a replica; it produces no batch of its own and is passed on as is. */
  rootStep(fn: (root: any) => any, received?: ReadonlyBatch, key?: string | number): any {
    this.begin(key)
    let result: any
    let batch: ReadonlyBatch | null = null
    try {
      result = fn(this.root)
      if (received === undefined && isRefusal(result)) {
        // a refusal is returned: undone as a failure is, nothing thrown
        this.rollback()
        return result
      }
      if (this.doomed || this.rootDoomed) throw new CrafterError('TRANSACTION_DOOMED', 'a write failed in this transaction (or an object could not be given its state back): it is refused')
      batch = this.prepare(received)
    } catch (e) {
      this.rollback()
      throw e
    }
    this.seal(batch)
    return result
  }

  prepare(): Batch | null
  prepare<B extends ReadonlyBatch>(received: B | undefined): B | Batch | null
  /** Commit checks, emission, deaths. May throw: the caller rolls back. */
  prepare<B extends ReadonlyBatch>(received?: B): B | Batch | null {
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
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
    let batch: B | Batch | null = received ?? null
    if (!received && (this.linkTouched.length > 0 || this.collsTouched.length > 0 || this.modelsN > 0)) {
      if (this.subscribers.length > 0 || this.alwaysEmit) {
        const patches = this.emit(this.beforeView, this.afterView)
        if (patches.length > 0) {
          const id = this.batchId + 1
          const origin = this.origin
          const epoch = this.epoch
          // one literal per kind of batch: a field added after a literal gives the batch another hidden class (M-fork-3)
          if (this.inverse) {
            const inverse = this.emit(this.afterView, this.beforeView)
            batch = epoch === 0 ? { id, origin, patches, inverse } : { id, origin, patches, epoch, inverse }
          } else batch = epoch === 0 ? { id, origin, patches } : { id, origin, patches, epoch }
          if (this.alwaysEmit) this.lastBatch = batch
        }
      } else if (this.hasNet(this.beforeView, this.afterView)) {
        // nobody listens: the number advances all the same, no patch is written
        this.net = true
      }
    }
    if (this.typedFields.length > 0 || this.typedColls.length > 0 || this.droppedColls.length > 0) this.settleOpen()
    for (const n of this.linkTouched) {
      if (n.$live && !this.pub(this.afterView, n)) {
        this.kill(n)
        // a node that held a place and dies: a place that changes occupant is settled at `seal` (descent.ts)
        if (n.$oldParent !== null) this.notePlace(n)
      }
    }
    return batch
  }

  /** Nodes killed by the commit in progress (given back to life if it is rolled back), and the owners to release at `seal`. */
  killed: ModelNode[] = []
  toRelease: any[] = []
  /** Entries in use in `killed` and `toRelease`: the stores are kept from step to step (emptied by `emptyKilled` / `emptyRelease`). */
  killN = 0
  relN = 0
  /** True while `Hold.step` commits: `kill` leaves a marker in `ids` instead of dropping the key (`Hold.dropMark` drops it). */
  markIds = false

  emptyKilled(): void {
    if (this.hot !== null) this.hot = null
    if (this.hotKids !== null) this.hotKids = null
    if (this.killN > 0) {
      clearWords(this.killed, 0, this.killN)
      this.killN = 0
    }
  }

  emptyRelease(): void {
    if (this.relN > 0) {
      clearWords(this.toRelease, 0, this.relN)
      this.relN = 0
    }
  }

  emptyKills(): void {
    this.emptyKilled()
    this.emptyRelease()
  }

  /**
   * Kills a node and what it holds. Returns whether this node, or a node under it, has channels (it is then marked in `hot`,
   * O(1) per node): the descent of an instance assignment enters only the marked branches (descent.ts).
   */
  kill(n: ModelNode): boolean {
    // dead earlier in this commit: it was marked then, and its ancestor must learn it
    // (channels made on it since, by a tracked read of a snapshot that reaches it, are released here: `letGo` is idempotent)
    if (!n.$live) {
      if (n.$chans !== null) this.release(n)
      return this.hot !== null && this.hot.has(n)
    }
    n.$live = false
    if (this.ids.get(n.$id) === n) {
      // a held step (hold.ts) leaves a marker: its undo gives the id back, and a key dropped then set again leaves a hole in
      // the chain of V8's Map that every look-up of the key walks (the undo of a removal cost 103 us at 50 000 nodes)
      if (this.markIds) this.ids.delete(n.$id)
      else this.ids.drop(n.$id)
    }
    this.killed[this.killN++] = n
    let hot = n.$chans !== null
    if (hot) this.release(n)
    // the props that hold a marked child: noted for `descend` (one push per marked child, an array only if there is one)
    let kids: string[] | null = null
    for (const prop of n.$t.keys as string[]) {
      const v = n.$v[prop]
      if (v instanceof RRec) {
        if (v.target) this.unlinkRef(n, prop, v.target)
      } else if (v instanceof CRec) this.unsubscribeRec(v)
      else if (v instanceof ModelNode) {
        if (this.kill(v)) {
          hot = true
          if (kids === null) kids = []
          kids.push(prop)
        }
      } else if (v instanceof Coll) {
        let h = v.$chans !== null || v.$kch !== null || v.$hch !== null || v.$pch !== null
        if (h) this.release(v)
        for (let t = v.$head; t; t = t.next) if (t.v instanceof ModelNode && this.kill(t.v)) h = true
        if (h) {
          ;(this.hot ||= new Set()).add(v)
          hot = true
          if (kids === null) kids = []
          kids.push(prop)
        }
      }
    }
    if (kids !== null) (this.hotKids ||= new Map()).set(n, kids)
    if (hot) (this.hot ||= new Set()).add(n)
    return hot
  }

  /**
   * A node dies: its channels let go of their observers (O(channels of the node)). The commit can still fail after
   * this (a user `onError` that rethrows), so nothing is done here: `seal` does it (`letGo`), a rollback forgets it.
   */
  release(o: { $chans: Map<string, Chan> | null; $kch?: Map<string, Chan> | null; $hch?: Map<string, Chan> | null; $pch?: Map<number, Chan> | null }): void {
    this.toRelease[this.relN++] = o
  }

  private letGo(o: { $chans: Map<string, Chan> | null; $kch?: Map<string, Chan> | null; $hch?: Map<string, Chan> | null; $pch?: Map<number, Chan> | null }): void {
    if (o.$chans) for (const ch of o.$chans.values()) this.letGoChan(ch)
    if (o.$kch) for (const ch of o.$kch.values()) this.letGoChan(ch)
    if (o.$hch) for (const ch of o.$hch.values()) this.letGoChan(ch)
    if (o.$pch) for (const ch of o.$pch.values()) this.letGoChan(ch)
  }

  private letGoChan(ch: Chan): void {
    // a computed value that read the node keeps the source: its stamp moves, so the next read recomputes and meets
    // the dead node (DEAD_INSTANCE) instead of returning the cached value; nobody is woken for that
    ch.stamp = ++this.clock
    // an autorun keeps the dead channel among its sources (no search in its sources: O(1) per channel); `dead` makes
    // its `dirty` ignore it, and its next run lets it go (`delObs` on a channel that has no observer is a no-op)
    ch.dead = true
    if (this.compLog.length > 0) this.changed.delete(ch)
    if (ch.observers) ch.observers.clear()
  }

  seal(batch: ReadonlyBatch | null): void {
    const pending = this.pending
    const changed = this.changed
    // the commit cannot fail any more: the places that changed occupant are settled (the readers that hold the old node are
    // woken or handed over to the new one. The readers to move are gathered now, before the nodes that died let go of their
    // channels, and moved after the computed check below, which would undo a hand-over made before it
    if (this.pairN > 0 || this.replN > 0) this.settlePlaces(changed)
    for (let i = 0; i < this.relN; i++) this.letGo(this.toRelease[i])
    this.emptyKills()
    // computed values with readers that were recomputed inside the step: their sources may be those of an
    // intermediate state, so their readers are woken as candidates and the values are revalidated on the net state
    if (this.compLog.length > 0) {
      // a read made in the step leaves a trace only if it was made on the net state: a cache that is not fresh
      // gets the state (and the sources) it had at the start of the step back; nothing is evaluated
      const memo = new Map<Computed, boolean>()
      for (const e of this.compLog) if (!e.comp.fresh(memo)) e.comp.restore(e)
    }
    if (this.handMoved !== null) this.finishHandOver(changed)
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

  wake(batch: ReadonlyBatch | null, pending: Autorun[], changed: Set<Chan>): void {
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
        if (!outer) {
          this.drain()
          this.sweep()
        }
      }
    }
    return () => a.dispose()
  }

  // ---- computed --------------------------------------------------------------------------------------

  computed(fn: () => any, options?: unknown): Computed {
    return new Computed(this, fn, contentOption(options))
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

Object.assign(Core.prototype, EmitOps, ChangedOps, CollOps, BuildOps, ApplyOps, SlotOps, SnapshotOps, ReconcileOps, OpenOps, DescentOps, FreeOps)
