/**
 * Observers: computed values and autoruns.
 *
 * A source is a channel (stamped at each net write) or a computed value. An observer keeps its sources in an array
 * (with the value seen of each computed one); the registration at the source is a separate matter:
 * - an autorun is registered at all its sources while it lives;
 * - a computed value is registered at its sources only while it has dependents (`active`); otherwise it is revalidated
 *   by timestamps (`stale`), and it is not retained by anybody. The channels it reads are only pinned (`watch`), so a
 *   key or position channel is not freed under it.
 */
import type { Core } from './core'
import { Chan } from './nodes'
import { CrafterError } from './schema'

/** Marks, in a reader's sources, a computed value that was failing when read. */
const FAILED = Symbol('failed')

/** Passed to `record` by a channel: it sees no value, so a repeated read keeps nothing. */
export const NOVAL: any = Symbol('noval')

const isPlainRec = (x: object): boolean => {
  const p = Object.getPrototypeOf(x)
  return p === Object.prototype || p === null
}

/**
 * Same content: arrays (same length, each element equal), plain objects (same own enumerable string keys in the same
 * order, each value equal); any other value is a leaf compared with `Object.is`, `0` and `-0` being the same value
 * (decision D8, choice 60). Runs no user code.
 */
export function sameContent(a: unknown, b: unknown): boolean {
  return same(a, b, 0)
}

/** Depth from which the objects on the path are remembered, to meet a cycle (a revisit counts as different). */
const PATH_DEPTH = 32
/** Objects of `a` on the path being compared, from depth `PATH_DEPTH` (balanced: empty between two calls). */
const path = new Set<object>()

function same(a: any, b: any, depth: number): boolean {
  if (Object.is(a, b) || (a === 0 && b === 0)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (depth < PATH_DEPTH) return sameIn(a, b, depth)
  if (path.has(a)) return false
  path.add(a)
  try {
    return sameIn(a, b, depth)
  } finally {
    path.delete(a)
  }
}

function sameIn(a: any, b: any, depth: number): boolean {
  const d = depth + 1
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!same(a[i], b[i], d)) return false
    return true
  }
  if (Array.isArray(b) || !isPlainRec(a) || !isPlainRec(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  const n = ka.length
  if (n !== kb.length) return false
  for (let i = 0; i < n; i++) if (ka[i] !== kb[i]) return false
  // One descriptor per key and side, and the value is taken from it: no second read, and no [[Get]] that could run user
  // code. An accessor makes the object a leaf, compared by identity (already known to differ): the answer is `false`
  // whether it comes before or after a difference, so the keys can be checked and compared in one pass.
  for (let i = 0; i < n; i++) {
    const k = ka[i]
    const da = Object.getOwnPropertyDescriptor(a, k)!
    const db = Object.getOwnPropertyDescriptor(b, k)!
    if (da.get !== undefined || da.set !== undefined || db.get !== undefined || db.set !== undefined) return false
    if (!same(da.value, db.value, d)) return false
  }
  return true
}

/** Reads the options of `computed(fn, options?)`: true for `{ compare: 'content' }`, the default; false for `'reference'`. */
export function contentOption(options: unknown): boolean {
  if (options === undefined) return true
  if (options === null || typeof options !== 'object' || Array.isArray(options) || !isPlainRec(options)) {
    throw new CrafterError('INVALID_VALUE', 'the options of computed() must be an object')
  }
  const cmp = (options as any).compare
  if (cmp === undefined || cmp === 'content') return true
  if (cmp === 'reference') return false
  throw new CrafterError('INVALID_VALUE', `computed(): compare must be 'reference' or 'content'`)
}

export type Src = Chan | Computed

/**
 * An observer keeps its sources in an array (`srcs`) and, at the same index, the value seen when it read a computed value
 * (`seen`; `undefined` for a channel). A source is recorded once per run (stamp `lastBy`); a nested run may leave a
 * duplicate, which `bind` removes at the end of the run.
 */
export interface Obs {
  srcs: Src[]
  seen: any[]
  /** Id of the run in progress (or of the last one). */
  runId: number
  dependents?: Set<Obs>
  /** Number of the walk in which this reader is a reader of a place (`pl`), is woken by the walk (`wk`) (descent.ts). */
  pl: number
  wk: number
}

/** Records a read in the run of `o`, once per run. */
export function record(o: Obs, s: Src, v: any): void {
  if (s.lastBy !== o.runId) {
    s.lastBy = o.runId
    s.lastIdx = o.srcs.length
    o.srcs.push(s)
    o.seen.push(v)
  } else if (v !== NOVAL && o.srcs[s.lastIdx] === s) {
    // a repeated read: the observer keeps the last value it saw (a channel passes `NOVAL`: nothing to keep; a computed
    // may well see `undefined`). The check on `srcs` guards a tracker whose `srcs` was replaced in the middle of a run.
    o.seen[s.lastIdx] = v
  }
}

/**
 * End of a run: removes the duplicates of `o.srcs` (the last value seen wins), then (de)registers only the sources that
 * appear or disappear against `old`, in three passes over arrays, with no hashing (the `diffValue` of MobX). `dv` is 0 on
 * every source at rest (`j + 1`, the place kept, in pass 1), and is given back to 0 even if `add` / `del` throw.
 */
function bind(o: Obs, old: Src[], add: (s: Src) => void, del: (s: Src) => void): void {
  const ns = o.srcs
  const nv = o.seen
  let j = 0
  for (let i = 0; i < ns.length; i++) {
    const s = ns[i]
    if (s.dv === 0) {
      s.dv = j + 1
      if (j !== i) {
        ns[j] = s
        nv[j] = nv[i]
      }
      j++
    } else nv[s.dv - 1] = nv[i]
  }
  if (j !== ns.length) {
    ns.length = j
    nv.length = j
  }
  try {
    for (let i = 0; i < old.length; i++) {
      const s = old[i]
      if (s.dv === 0) del(s)
      s.dv = 0
    }
    for (let i = 0; i < j; i++) {
      const s = ns[i]
      if (s.dv !== 0) {
        s.dv = 0
        add(s)
      }
    }
  } catch (e) {
    for (let i = 0; i < j; i++) ns[i].dv = 0
    for (let i = 0; i < old.length; i++) old[i].dv = 0
    throw e
  }
}

interface ComputedState {
  has: boolean
  value: any
  clock: number
  srcs: Src[]
  seen: any[]
  cstep: number
}

export class Computed implements Obs {
  srcs: Src[] = []
  seen: any[] = []
  runId = 0
  pl = 0
  wk = 0
  /** As a source: run id of the last observer that recorded it, and the flag of `bind`. */
  lastBy = 0
  /** Index in the sources of that observer (for a repeated read). */
  lastIdx = 0
  dv = 0
  dependents = new Set<Obs>()
  has = false
  value: any
  clock = 0
  cstep = -1
  /** The (clock, vtick) of the container at which this cache was last found valid (-1: never). */
  vclock = -1
  vtick = -1
  /** Serial of the nested transaction in which the state of this value was last logged (0: never; see recompute). */
  clv = 0
  private computing = false
  constructor(private c: Core, private fn: () => any, private content = true) {}

  private stale(): boolean {
    if (!this.has) return true
    const ss = this.srcs
    const sv = this.seen
    const clock = this.clock
    for (let i = 0; i < ss.length; i++) {
      const src = ss[i]
      if (src instanceof Chan) {
        if (src.stamp > clock || !src.listed) return true
      } else {
        // a source that throws is stale (as in `Autorun.dirty`): the reader runs again and decides for itself
        try {
          if (!Object.is(src.peek(), sv[i])) return true
        } catch {
          return true
        }
      }
    }
    return false
  }

  /**
   * True when the cache was computed on the present state: nothing it read was written or released since, and every
   * computed it read is in the same case, with the value seen then. Never runs a function (unlike `peek`).
   */
  fresh(memo: Map<Computed, boolean>): boolean {
    let r = memo.get(this)
    if (r !== undefined) return r
    r = this.has
    memo.set(this, false) // a cycle (a computed that reads itself) meets this entry: not fresh
    if (r) {
      const ss = this.srcs
      const sv = this.seen
      for (let i = 0; i < ss.length; i++) {
        const src = ss[i]
        if (src instanceof Chan ? src.stamp > this.clock || !src.listed : !src.fresh(memo) || !Object.is(src.value, sv[i])) {
          r = false
          break
        }
      }
    }
    memo.set(this, r)
    return r
  }

  /**
   * Revalidates without tracking. A validation is remembered with the clock and the `vtick` of the container: while neither
   * moves, nothing this value read can have changed (`stale` turns true only through a clock bump, a channel freed by
   * `sweep`, or a computed source given back, and the last two bump `vtick`), so the next call returns the cache at once.
   */
  peek(): any {
    if (this.computing) throw new CrafterError('CYCLE', 'a computed value reads itself (directly or through other computed values)')
    const c = this.c
    const k = c.clock
    const t = c.vtick
    if (this.has && this.vclock === k && this.vtick === t) return this.value
    if (this.stale()) this.recompute()
    // not remembered when the clock or `vtick` moved during the check
    if (this.has && c.clock === k && c.vtick === t) {
      this.vclock = k
      this.vtick = t
    }
    return this.value
  }

  /** Reads the value; the reader (autorun or computed) registers it as a source when it ends. */
  get(): any {
    const o = this.c.current
    let v: any
    try {
      v = this.peek()
    } catch (e) {
      // the reader keeps this failing value as a source: it runs again when the value can be computed again
      if (o) record(o, this, FAILED)
      throw e
    }
    if (o) record(o, this, v)
    return v
  }

  private recompute(): void {
    const c = this.c
    const old = this.srcs
    if (c.lv !== 0 && this.clv !== c.lvSerial) {
      // first recomputation since the innermost nested transaction opened: its state is given back if that one is abandoned
      // (the arrays of sources are kept as they are: `recompute` replaces them and never writes to the old ones)
      c.cmpLog.push(this, this.has, this.value, this.clock, old, this.seen, this.cstep, this.clv)
      this.clv = c.lvSerial
    }
    if (c.depth > 0 && this.cstep !== c.stepNo) {
      // first recomputation of the step: the old state is kept once (restored by Core.rollback)
      c.compLog.push({ comp: this, has: this.has, value: this.value, clock: this.clock, srcs: old, seen: this.seen, cstep: this.cstep })
      this.cstep = c.stepNo
    }
    this.srcs = []
    this.seen = []
    this.runId = ++c.runSeq
    const prev = c.current
    c.current = this
    this.clock = c.clock
    let ok = false
    this.computing = true
    c.computing++
    try {
      const nv = this.fn()
      // by content: equal content keeps the previous object (only when a previous value exists: `has`)
      if (this.content && this.has && !Object.is(nv, this.value) && sameContent(this.value, nv)) {
        // the previous object stays
      } else this.value = nv
      this.has = true
      ok = true
    } finally {
      this.computing = false
      c.computing--
      c.current = prev
      // a throwing function keeps no value (the next read computes again) but keeps the sources read before the
      // error, so an observer that depends on it is woken when one of them changes
      if (!ok) this.has = false
      bind(this, old, s => this.link(s), s => this.unlink(s))
    }
  }

  get active(): boolean {
    return this.dependents.size > 0
  }

  private link(src: Chan | Computed): void {
    if (src instanceof Chan) {
      // a key or position channel (it has an owner) is held only while somebody depends on this value: an idle value
      // revalidates a channel that was freed meanwhile as stale (see `stale`)
      if (src.owner === null || this.active) this.c.pin(src)
      if (this.active) this.c.addObs(src, this)
    } else if (this.active) src.addDependent(this)
  }
  private unlink(src: Chan | Computed): void {
    if (src instanceof Chan) {
      if (src.owner === null || this.active) this.c.unpin(src)
      if (this.active) this.c.delObs(src, this)
    } else if (this.active) src.removeDependent(this)
  }

  /** A dependent appears: the first one registers this value at its sources. */
  addDependent(d: Obs): void {
    const was = this.active
    this.dependents.add(d)
    if (!was) {
      const ss = this.srcs
      for (let i = 0; i < ss.length; i++) {
        const s = ss[i]
        if (s instanceof Chan) {
          if (s.owner !== null) this.c.pin(s)
          this.c.addObs(s, this)
        } else s.addDependent(this)
      }
    }
  }
  /** A dependent leaves: the last one unregisters this value from its sources. */
  removeDependent(d: Obs): void {
    if (this.dependents.delete(d) && this.dependents.size === 0) {
      const ss = this.srcs
      for (let i = 0; i < ss.length; i++) {
        const s = ss[i]
        if (s instanceof Chan) {
          if (s.owner !== null) this.c.unpin(s)
          this.c.delObs(s, this)
        } else s.removeDependent(this)
      }
    }
  }

  /**
   * The descent of an instance assignment (descent.ts), for a value that has dependents: a source of the old node becomes the
   * same thing of the new node. The cache is not trusted any more: the next `get()` runs `fn`, which throws DEAD_INSTANCE if
   * its closure still reaches the old node (H10).
   */
  handOver(_changed?: Set<Chan>): void {
    const ss = this.srcs
    const sv = this.seen
    let j = 0
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i]
      if (s instanceof Chan && s.to !== null) {
        const n = s.to
        this.c.unpin(s)
        // a source already listed is not listed twice: the entry goes (its pin was taken by the first one)
        if (n.observers !== null && n.observers.has(this)) continue
        this.c.pin(n)
        this.c.addObs(n, this)
        ss[j] = n
      } else ss[j] = s
      sv[j++] = sv[i]
    }
    if (j !== ss.length) {
      ss.length = j
      sv.length = j
    }
    this.clock = -1
    this.vclock = -1
  }

  /** Rollback: gives back the sources and the value kept at the first recomputation of the step. */
  restore(s: ComputedState): void {
    this.restoreTo(s.has, s.value, s.clock, s.srcs, s.seen, s.cstep)
  }

  /**
   * The same, from the fields (the log of a nested transaction keeps them flat). A value given back invalidates the checks
   * made against the one it replaces: `vtick` moves, and this value forgets its own.
   */
  restoreTo(has: boolean, value: any, clock: number, srcs: Src[], seen: any[], cstep: number): void {
    this.c.vtick++
    this.vclock = -1
    this.has = has
    this.value = value
    this.clock = clock
    this.cstep = cstep
    const cur = this.srcs
    this.srcs = srcs
    this.seen = seen
    // rare path (a refused transaction, or a cache read on an intermediate state): temporary sets
    const keep = new Set<Src>(srcs)
    for (const k of cur) if (!keep.has(k)) this.unlink(k)
    const had = new Set<Src>(cur)
    for (const k of srcs) if (!had.has(k)) this.link(k)
  }
}

export class Autorun implements Obs {
  srcs: Src[] = []
  seen: any[] = []
  runId = 0
  pl = 0
  wk = 0
  disposed = false
  /** Channels that handed-over readers list and that the commit says changed, though what this one saw did not (see `handOver`). */
  deaf: Set<Chan> | null = null
  constructor(protected c: Core, private fn: () => void, readonly seq: number) {}

  protected register(s: Src): void {
    if (s instanceof Chan) this.c.addObs(s, this)
    else s.addDependent(this)
  }
  protected deregister(s: Src): void {
    if (s instanceof Chan) this.c.delObs(s, this)
    else s.removeDependent(this)
  }

  unsubscribe(): void {
    const ss = this.srcs
    for (let i = 0; i < ss.length; i++) this.deregister(ss[i])
    this.srcs = []
    this.seen = []
    this.deaf = null
  }

  /** Runs the function; only the sources that appear or disappear are (de)registered. */
  run(): void {
    const old = this.srcs
    this.srcs = []
    this.seen = []
    this.runId = ++this.c.runSeq
    const prev = this.c.current
    this.c.current = this
    try {
      this.fn()
    } finally {
      this.c.current = prev
      // even when it throws, the sources read before the error stay subscribed; the others are released
      bind(this, old, s => { if (!this.disposed) this.register(s) }, s => this.deregister(s))
      // disposed inside its own run: what it read after the disposal must not stay registered
      if (this.disposed) this.unsubscribe()
    }
  }

  /**
   * The descent of an instance assignment (descent.ts): a source of the old node becomes the same thing of the new node. A
   * source this observer already lists is not listed twice (the entry is removed). A new source that the commit says has
   * changed does not wake it (`deaf`, until the next `dirty`): the thing it saw on the old node equals the thing of the new one.
   */
  handOver(changed: Set<Chan>): void {
    const ss = this.srcs
    const sv = this.seen
    let j = 0
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i]
      if (s instanceof Chan && s.to !== null) {
        const n = s.to
        if (n.observers !== null && n.observers.has(this)) continue
        this.c.addObs(n, this)
        if (changed.has(n)) (this.deaf ||= new Set()).add(n)
        ss[j] = n
      } else ss[j] = s
      sv[j++] = sv[i]
    }
    if (j !== ss.length) {
      ss.length = j
      sv.length = j
    }
  }

  dirty(changed: Set<Chan>): boolean {
    const ss = this.srcs
    const sv = this.seen
    const deaf = this.deaf
    if (deaf !== null) this.deaf = null
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i]
      if (s instanceof Chan) {
        // a channel of a node that died is no source any more (see Core.release)
        if (changed.has(s) && !s.dead && (deaf === null || !deaf.has(s))) return true
      } else {
        try {
          if (!Object.is(s.peek(), sv[i])) return true
        } catch {
          return true
        }
      }
    }
    return false
  }

  dispose(): void {
    this.disposed = true
    this.unsubscribe()
    this.c.sweepIfIdle()
  }
}

/**
 * An observer driven from outside (choice 57): `track(fn)` records what `fn` reads; after a commit that changes it,
 * `onInvalidate` is called once and the tracker holds nothing until the next `track`. It is woken as an autorun is
 * (same candidates, same order), but never runs `fn` again.
 */
export class TrackerObs extends Autorun {
  constructor(c: Core, private readonly onInvalidate: () => void) {
    super(c, () => {}, ++c.autorunSeq)
  }

  /** Called by the wake phase: the sources are out of date. */
  run(): void {
    this.unsubscribe()
    this.onInvalidate()
  }

  track<R>(fn: () => R): R {
    const c = this.c
    if (this.disposed) {
      const prev = c.current
      c.current = null
      try {
        return fn()
      } finally {
        c.current = prev
      }
    }
    const old = this.srcs
    this.srcs = []
    this.seen = []
    this.runId = ++c.runSeq
    const prev = c.current
    c.current = this
    c.tracking++
    try {
      return fn()
    } finally {
      c.tracking--
      c.current = prev
      bind(this, old, s => { if (!this.disposed) this.register(s) }, s => this.deregister(s))
      if (this.disposed) this.unsubscribe()
    }
  }
}
