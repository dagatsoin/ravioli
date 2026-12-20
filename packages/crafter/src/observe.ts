/**
 * Observers: computed values and autoruns.
 *
 * A source is a channel (stamped at each net write) or a computed value. An observer keeps its sources in a map
 * (value seen); the registration at the source is a separate matter:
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

const isPlainRec = (x: object): boolean => {
  const p = Object.getPrototypeOf(x)
  return p === Object.prototype || p === null
}

/**
 * Same content: arrays (same length, each element equal), plain objects (same own enumerable string keys in the same
 * order, each value equal); any other value is a leaf compared with `Object.is`, `0` and `-0` being the same value
 * (decision D8, choice 60). Runs no user code.
 */
export function sameContent(a: any, b: any): boolean {
  if (Object.is(a, b) || (a === 0 && b === 0)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!sameContent(a[i], b[i])) return false
    return true
  }
  if (Array.isArray(b) || !isPlainRec(a) || !isPlainRec(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return false
  for (let i = 0; i < ka.length; i++) if (!sameContent(a[ka[i]], b[ka[i]])) return false
  return true
}

/** Reads the options of `computed(fn, options?)`: true for `{ compare: 'content' }`. */
export function contentOption(options: unknown): boolean {
  if (options === undefined) return false
  if (options === null || typeof options !== 'object' || Array.isArray(options) || !isPlainRec(options)) {
    throw new CrafterError('INVALID_VALUE', 'the options of computed() must be an object')
  }
  const cmp = (options as any).compare
  if (cmp === undefined || cmp === 'reference') return false
  if (cmp === 'content') return true
  throw new CrafterError('INVALID_VALUE', `computed(): compare must be 'reference' or 'content'`)
}

export interface Obs {
  sources: Map<Chan | Computed, any>
  dependents?: Set<Obs>
}

interface ComputedState {
  has: boolean
  value: any
  clock: number
  sources: Map<Chan | Computed, any>
  cstep: number
}

export class Computed implements Obs {
  sources = new Map<Chan | Computed, any>()
  dependents = new Set<Obs>()
  has = false
  value: any
  clock = 0
  cstep = -1
  /** Serial of the nested transaction in which the state of this value was last logged (0: never; see recompute). */
  clv = 0
  private computing = false
  constructor(private c: Core, private fn: () => any, private content = false) {}

  private stale(): boolean {
    if (!this.has) return true
    for (const [src, seen] of this.sources) {
      if (src instanceof Chan) {
        if (src.stamp > this.clock || !src.listed) return true
      } else {
        // a source that throws is stale (as in `Autorun.dirty`): the reader runs again and decides for itself
        try {
          if (!Object.is(src.peek(), seen)) return true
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
      for (const [src, seen] of this.sources) {
        if (src instanceof Chan ? src.stamp > this.clock || !src.listed : !src.fresh(memo) || !Object.is(src.value, seen)) {
          r = false
          break
        }
      }
    }
    memo.set(this, r)
    return r
  }

  /** Revalidates without tracking. */
  peek(): any {
    if (this.computing) throw new CrafterError('CYCLE', 'a computed value reads itself (directly or through other computed values)')
    if (this.stale()) this.recompute()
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
      if (o) o.sources.set(this, FAILED)
      throw e
    }
    if (o) o.sources.set(this, v)
    return v
  }

  private recompute(): void {
    const c = this.c
    if (c.lv !== 0 && this.clv !== c.lvSerial) {
      // first recomputation since the innermost nested transaction opened: its state is given back if that one is abandoned
      // (the map of sources is kept as it is: `recompute` replaces it and never writes to the old one)
      c.cmpLog.push(this, this.has, this.value, this.clock, this.sources, this.cstep, this.clv)
      this.clv = c.lvSerial
    }
    if (c.depth > 0 && this.cstep !== c.stepNo) {
      // first recomputation of the step: the old state is kept once (restored by Core.rollback)
      c.compLog.push({ comp: this, has: this.has, value: this.value, clock: this.clock, sources: new Map(this.sources), cstep: this.cstep })
      this.cstep = c.stepNo
    }
    const old = this.sources
    this.sources = new Map()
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
      for (const s of old.keys()) if (!this.sources.has(s)) this.unlink(s)
      for (const s of this.sources.keys()) if (!old.has(s)) this.link(s)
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
      for (const s of this.sources.keys()) {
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
      for (const s of this.sources.keys()) {
        if (s instanceof Chan) {
          if (s.owner !== null) this.c.unpin(s)
          this.c.delObs(s, this)
        } else s.removeDependent(this)
      }
    }
  }

  /** Rollback: gives back the sources and the value kept at the first recomputation of the step. */
  restore(s: ComputedState): void {
    this.restoreTo(s.has, s.value, s.clock, s.sources, s.cstep)
  }

  /** The same, from the fields (the log of a nested transaction keeps them flat). */
  restoreTo(has: boolean, value: any, clock: number, sources: Map<Chan | Computed, any>, cstep: number): void {
    this.has = has
    this.value = value
    this.clock = clock
    this.cstep = cstep
    const cur = this.sources
    this.sources = sources
    for (const k of cur.keys()) if (!sources.has(k)) this.unlink(k)
    for (const k of sources.keys()) if (!cur.has(k)) this.link(k)
  }
}

export class Autorun implements Obs {
  sources = new Map<Chan | Computed, any>()
  disposed = false
  constructor(protected c: Core, private fn: () => void, readonly seq: number) {}

  protected register(s: Chan | Computed): void {
    if (s instanceof Chan) this.c.addObs(s, this)
    else s.addDependent(this)
  }
  protected deregister(s: Chan | Computed): void {
    if (s instanceof Chan) this.c.delObs(s, this)
    else s.removeDependent(this)
  }

  unsubscribe(): void {
    for (const s of this.sources.keys()) this.deregister(s)
    this.sources = new Map()
  }

  /** Runs the function; only the sources that appear or disappear are (de)registered. */
  run(): void {
    const old = this.sources
    this.sources = new Map()
    const prev = this.c.current
    this.c.current = this
    let ok = false
    try {
      this.fn()
      ok = true
    } finally {
      this.c.current = prev
      // even when it throws, the sources read before the error stay subscribed; the others are released
      for (const s of old.keys()) if (!this.sources.has(s)) this.deregister(s)
      for (const s of this.sources.keys()) if (!old.has(s)) this.register(s)
    }
  }

  dirty(changed: Set<Chan>): boolean {
    for (const [s, seen] of this.sources) {
      if (s instanceof Chan) {
        if (changed.has(s)) return true
      } else {
        try {
          if (!Object.is(s.peek(), seen)) return true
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
    const old = this.sources
    this.sources = new Map()
    const prev = c.current
    c.current = this
    c.tracking++
    try {
      return fn()
    } finally {
      c.tracking--
      c.current = prev
      for (const s of old.keys()) if (!this.sources.has(s)) this.deregister(s)
      for (const s of this.sources.keys()) if (!old.has(s)) this.register(s)
    }
  }
}
