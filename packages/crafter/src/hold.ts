import { Batch, Cell, Chan, Coll, Core, ModelNode, ReadonlyBatch } from './core'
import type { Obs } from './core'
import { Autorun, Computed } from './observe'
import { CrafterError } from './schema'
import { isRefusal } from './refusal'

/**
 * A held step (spec/API.md section 3, "A held step"; choice 67, lots C67a and C67b). No engine file imports this one: it
 * drives the kernel through its public members (`begin`, `prepare`, `seal`, `rollback`, `computeChanged`, `wake`,
 * `subscribers`, `guard`, `drain`). Plainly: the undo WRITES kernel internals (it refills the lists that `clearTouched`
 * emptied, sets `depth`, `batchId`, `lastBatch`, `net`, `onError`, the stamps and `dead` of channels, `$why` and the old
 * links of nodes) and `Hold.letGo` DUPLICATES `Core.letGo` (private there), so a change of how a node lets go of its channels
 * must be made in both. `undoable` is true while no root transaction ran since the commit of the step (HS12).
 * @implements choice 67
 */
export interface HeldStep {
  readonly id: number
  readonly undoable: boolean
  release(): void
  undo(): boolean
}

/**
 * What the commit of the held step leaves for the undo (HS17): the lists that `clearTouched` emptied (the notebook itself,
 * on the slots, stays true until another root transaction writes them), the nodes the commit killed, the readers they had
 * before the hand-over. O(what the step touched). Nothing of it outlives the release or the undo.
 */
interface Journal {
  stepNo: number
  models: ModelNode[]
  colls: Coll[]
  cells: Cell[][]
  links: ModelNode[]
  born: ModelNode[]
  refs: any[]
  killed: ModelNode[]
  /** Every owner (node or collection) the commit released: all their channels were marked dead, readers or not. */
  owners: any[]
  /**
   * The step touched an open shape (layouts, typed fields or collections, dropped collections, owner log), which the journal
   * does not keep: it cannot be given back by halves, so it is not undoable. Unreachable today (`hold` is on `ContainerImpl`
   * only, and declared models never reach `open.ts`); a guard for a future `observable().hold`.
   */
  blind: boolean
  /** The channels the commit let go of, with their observers at the commit and the run each had then. */
  readers: Array<[Chan, Obs[]]>
  runIds: Map<Obs, number>
  prevLast: Batch | undefined
}

export class Hold {
  /** The step held now, if any. */
  held: HeldStep | undefined = undefined
  /** The real listeners of `subscribe`, while a step is held (the kernel holds the gate instead). */
  private real: Array<(b: ReadonlyBatch) => void> = []
  private gate: Array<(b: ReadonlyBatch) => void> = []
  private waiting: ReadonlyBatch[] = []
  private j: Journal | null = null
  private readonly gateFn = (b: ReadonlyBatch): void => { this.waiting.push(b) }

  constructor(private readonly core: Core) {}

  /** HS1 to HS4: a root transaction whose batch, if it commits a net change, is withheld. */
  hold(fn: (root: any) => any, options?: { key?: string | number }): any {
    const k = this.core
    if (k.computing > 0) throw new CrafterError('TRANSACTION_IN_COMPUTED', 'a transaction cannot be opened from the function of a computed value')
    const key = options?.key
    if (key !== undefined && k.depth === 0 && !(typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)))) {
      throw new CrafterError('INVALID_VALUE', 'a transaction key is a string or a finite number')
    }
    if (k.waking) {
      k.queue.push(() => this.step(fn, key))
      return undefined
    }
    if (k.depth > 0) throw new CrafterError('HOLD_NOT_AT_REST', 'hold is a root transaction: a transaction of this container is open')
    return this.step(fn, key)
  }

  private step(fn: (root: any) => any, key: string | number | undefined): any {
    const k = this.core
    if (this.held !== undefined) throw new CrafterError('STEP_HELD', 'a step is held: release it first')
    const prevLast = k.lastBatch
    k.begin(key)
    let result: any
    let batch: Batch | null = null
    try {
      result = fn(k.root)
      if (isRefusal(result)) {
        k.rollback()
        return result
      }
      if (k.doomed || k.rootDoomed) throw new CrafterError('TRANSACTION_DOOMED', 'a write failed in this transaction (or an object could not be given its state back): it is refused')
      // the nodes the commit kills keep a marker in `ids` (see `Core.kill`): their undo gives the key back with no hole in the Map
      k.markIds = true
      batch = k.prepare()
      k.markIds = false
    } catch (e) {
      k.markIds = false
      k.rollback()
      throw e
    }
    if (batch === null && !k.net) {
      for (let i = 0; i < k.killN; i++) this.dropMark(k.killed[i])
      k.seal(null)
      return result
    }
    // a net change: the step is held from its commit; the number advances and the observers wake, no listener is called
    const id = k.batchId + 1
    // the journal of the step (what the commit leaves on the slots until the next root transaction writes them): named
    // here, O(what the step touched), so that the release can let the old values go (HS9) and the undo can give them
    // back (HS13). The journal keeps copies of the touched-cell arrays: the live arrays are emptied in place at the end
    // of each transaction, and the copy is what the undo puts back and what the release clears.
    const colls = k.collsTouched.slice()
    // the readers of the channels the commit lets go of, before `seal` hands them over or lets them go (HS13 g)
    const readers: Array<[Chan, Obs[]]> = []
    const runIds = new Map<Obs, number>()
    const seen = new Set<Chan>()
    for (let i = 0; i < k.relN; i++) {
      const o: any = k.toRelease[i]
      for (const m of [o.$chans, o.$kch, o.$hch, o.$pch]) {
        if (!m) continue
        for (const ch of m.values() as Iterable<Chan>) {
          if (seen.has(ch) || ch.observers === null || ch.observers.size === 0) continue
          seen.add(ch)
          const obs = Array.from(ch.observers)
          readers.push([ch, obs])
          for (const x of obs) runIds.set(x, x.runId)
        }
      }
    }
    this.j = {
      stepNo: k.stepNo,
      models: k.modelsTouched.slice(0, k.modelsN),
      colls,
      cells: colls.map(c => c.$cells.slice()), // a copy: `clearTouched` empties the live arrays in place
      links: k.linkTouched.slice(),
      born: k.born.slice(),
      refs: k.refLog.slice(0, k.refN),
      killed: k.killed.slice(0, k.killN),
      owners: k.toRelease.slice(0, k.relN),
      blind: k.layoutTouched.length > 0 || k.opn.length > 0 || k.typedFields.length > 0 || k.typedColls.length > 0 ||
        k.droppedColls.length > 0 || k.ownLog.length > 0,
      readers,
      runIds,
      prevLast,
    }
    this.real = k.subscribers
    this.gate = this.real.length > 0 || k.alwaysEmit ? [this.gateFn] : []
    k.subscribers = this.gate
    if (batch !== null) this.waiting.push(batch)
    k.net = true
    this.held = this.handle(id)
    k.seal(null)
    return result
  }

  private handle(id: number): HeldStep {
    let spent = false
    const k = this.core
    const stepNo = this.j!.stepNo
    const blind = this.j!.blind
    return {
      id,
      // HS12: no root transaction ran since the commit (`begin` moves `stepNo` for every one, refused ones included)
      get undoable(): boolean { return !spent && !blind && k.stepNo === stepNo },
      release: (): void => {
        if (spent) return
        const k = this.core
        if (k.computing > 0 || k.waking || k.depth > 0) {
          throw new CrafterError('HOLD_NOT_AT_REST', 'release needs a container at rest: a transaction is open, observers are waking or a computed value is running')
        }
        spent = true
        this.release()
      },
      undo: (): boolean => {
        if (spent || blind) return false
        if (k.computing > 0 || k.waking || k.depth > 0) {
          throw new CrafterError('HOLD_NOT_AT_REST', 'undo needs a container at rest: a transaction is open, observers are waking or a computed value is running')
        }
        if (k.stepNo !== stepNo) return false
        spent = true
        this.undo(id)
        return true
      },
    }
  }

  /** HS13: the state of before the held step, in one act; then the observers wake once (HS13 f, g, i). */
  private undo(id: number): void {
    const k = this.core
    const j = this.j!
    this.j = null
    // the step is not held any more, no listener will ever receive its batch (HS13 e)
    k.subscribers = this.real
    this.real = []
    this.gate = []
    this.waiting = []
    this.held = undefined
    // the journal goes back to the lists of the kernel, where `rollback` reads it (the commit emptied them)
    for (const n of j.models) k.modelsTouched[k.modelsN++] = n
    for (let i = 0; i < j.colls.length; i++) {
      j.colls[i].$cells = j.cells[i]
      k.collsTouched.push(j.colls[i])
    }
    for (const n of j.links) k.linkTouched.push(n)
    for (const n of j.born) k.born.push(n)
    for (const x of j.refs) k.refLog[k.refN++] = x
    for (const n of j.killed) k.killed[k.killN++] = n
    // HS13 d: an undo is never cut. An `onError` that rethrows is called through a wrapper that keeps what it throws; the
    // undo runs to its end (state given back, at rest, observers woken) and the error(s) come out after
    const errors: unknown[] = []
    const userOnError = k.onError
    k.onError = (e: unknown): void => {
      try {
        userOnError.call(k, e)
      } catch (x) {
        errors.push(x)
      }
    }
    try {
      this.giveBack(j, id, errors)
    } finally {
      k.onError = userOnError
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) {
      const Agg = (globalThis as any).AggregateError
      if (Agg) throw new Agg(errors, 'several errors during the undo')
      throw Object.assign(new Error('several errors during the undo'), { errors })
    }
  }

  private giveBack(j: Journal, id: number, errors: unknown[]): void {
    const k = this.core
    // the net change of the undo is the net change of the step read the other way (the notebook still says what it said)
    const changed = new Set<Chan>()
    k.changed = changed
    k.computeChanged()
    k.changed = new Set()
    const keepers = k.keepStamp.slice()
    // the collections the step put on a node that survives: `rollback` kills them without releasing their channels
    const lost: Coll[] = []
    for (const n of j.models) {
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const cur = n.$v[tl[i] as string]
        if (cur instanceof Coll && cur !== tl[i + 1]) lost.push(cur)
      }
    }
    // the state, the tree, the references, the custom objects: what a refused step gives back
    k.depth = 1
    try {
      k.rollback()
    } catch (e) {
      errors.push(e)
    } finally {
      k.depth = 0
    }
    // the nodes and collections the commit released come back alive: their channels are no longer dead, readers or not
    for (const o of j.owners) {
      for (const m of [o.$chans, o.$kch, o.$hch, o.$pch]) {
        if (!m) continue
        for (const ch of m.values() as Iterable<Chan>) ch.dead = false
      }
    }
    // what the journal left on the nodes goes: a node that comes back has no place to be named, a link before is let go
    for (const n of j.killed) n.$why = null
    for (const n of j.links) {
      if (n.$live) {
        n.$oldParent = null
        n.$oldPkey = null
      }
    }
    // a death that was undone is no death: the channels come back with their readers (those that ran since registered
    // themselves again; the others are put back where they listed the channel); what the step created is released
    for (const [ch, obs] of j.readers) {
      ch.dead = false
      ch.stamp = ++k.clock
      for (const o of obs) {
        if (o instanceof Autorun && o.disposed) continue
        // a computed value that lost its dependents since the commit is idle: nothing registers it at its sources
        if (o instanceof Computed && !o.active) continue
        if (o.srcs.includes(ch)) k.addObs(ch, o)
      }
    }
    // what the step created and the undo kills: on a surviving node (a list filled in the step) or on a node that dies
    for (const c of lost) {
      if (c.$owner.$v[c.$prop] !== c) this.letGo(c)
    }
    for (const n of j.born) {
      this.letGo(n)
      for (const prop of n.$t.keys as string[]) {
        const v = n.$v[prop]
        if (v instanceof Coll) this.letGo(v)
      }
    }
    // HS13 g: the readers of what comes back, and those handed over at the commit, that have not run since
    const woken = new Set<Obs>()
    for (const [, obs] of j.readers) {
      for (const o of obs) {
        if (j.runIds.get(o) !== o.runId || o.srcs.length === 0) continue
        if (o instanceof Autorun && o.disposed) continue
        if (o instanceof Computed && !o.active) continue
        woken.add(o)
      }
    }
    for (const ch of changed) ch.stamp = ++k.clock
    for (const ch of keepers) ch.stamp = ++k.clock
    if (woken.size > 0) {
      // one source that every reader woken lists and that the undo says has changed (as `endWalk` does)
      const f = new Chan()
      f.observers = woken
      for (const o of woken) {
        if (o instanceof Autorun) {
          o.srcs.push(f)
          o.seen.push(undefined)
        }
      }
      changed.add(f)
    }
    k.vtick++
    // HS13 e, i: the number is given back; the observers wake with `held` undefined and `batchId` at `id - 1`
    k.batchId = id - 1
    k.lastBatch = j.prevLast
    k.net = false
    try {
      k.wake(null, [], changed)
    } catch (e) {
      errors.push(e)
    }
  }

  /** What a node that dies lets go of: its channels stay in the owner, dead, with no observer (`Core.letGo`). */
  private letGo(o: any): void {
    const k = this.core
    for (const m of [o.$chans, o.$kch, o.$hch, o.$pch]) {
      if (!m) continue
      for (const ch of m.values() as Iterable<Chan>) {
        ch.stamp = ++k.clock
        ch.dead = true
        if (ch.observers) ch.observers.clear()
      }
    }
  }

  /** The marker a node killed in the held commit left in `ids` goes (the key is free again, as for any other killed node). */
  private dropMark(n: ModelNode): void {
    const ids = this.core.ids
    if (!ids.has(n.$id)) ids.drop(n.$id)
  }

  private release(): void {
    const k = this.core
    const waiting = this.waiting
    k.subscribers = this.real
    this.real = []
    this.gate = []
    this.waiting = []
    this.held = undefined
    this.dropJournal()
    const collect = !k.hasOnError && !k.draining && k.wakeErrors === null
    if (collect) k.wakeErrors = []
    // HS9 e: a release is never cut. What an `onError` that throws threw is kept; every listener is called for every batch
    const thrown: unknown[] = []
    k.waking = true
    try {
      for (const b of waiting) {
        for (const s of k.subscribers.slice()) {
          try {
            k.guard(() => s(b))
          } catch (e) {
            thrown.push(e)
          }
        }
      }
    } finally {
      k.waking = false
    }
    const collected = collect ? k.wakeErrors : null
    if (collect) k.wakeErrors = null
    try {
      k.drain()
    } catch (e) {
      thrown.push(e)
    }
    k.sweep()
    const errors = collected === null ? thrown : thrown.concat(collected)
    if (errors.length > 0) {
      const Agg = (globalThis as any).AggregateError
      if (errors.length === 1) throw errors[0]
      if (Agg) throw new Agg(errors, 'several listeners failed')
      throw Object.assign(new Error('several listeners failed'), { errors })
    }
  }

  /**
   * HS9: the old values the step left on the slots are let go (a removed instance, a replaced value are garbage once
   * nothing else holds them). Only what is still the state of the held step is touched: a slot that a later step wrote
   * has been given another notebook, and the old values are read only while their step is the one in progress.
   */
  private dropJournal(): void {
    const g = this.j
    if (g === null) return
    this.j = null
    const s = g.stepNo
    for (const n of g.killed) this.dropMark(n)
    for (const n of g.models) {
      if (n.$vstep !== s) continue
      const tl = n.$touched
      for (let i = n.$tn - 1; i > 0; i -= 2) tl[i] = undefined
    }
    for (let j = 0; j < g.colls.length; j++) {
      const c = g.colls[j]
      if (c.$hs === s) {
        c.$oh = null
        c.$ot = null
      }
      for (const t of g.cells[j]) {
        if (t.cs !== s) continue
        t.op = null
        t.on = null
        t.ov = undefined
      }
    }
    // HS17: the link before of a node moved by the step and alive is let go (a dead node keeps its own: `whyOf` reads it); not
    // one that a step run while held linked again, whose link before is that step's
    for (const n of g.links) {
      if (n.$live && n.$linkStep === s) {
        n.$oldParent = null
        n.$oldPkey = null
      }
    }
  }

  /** `subscribe` while a step is held (HS7): the listener joins the real list; the gate appears with the first one. */
  add(listener: (b: ReadonlyBatch) => void): void {
    this.real.push(listener)
    if (this.gate.length === 0) {
      // nothing was queueing: a number may have been taken with no batch (HS6). HS16 wins: a listener never receives a
      // number that is missing, so what waited before such a number is dropped (HS9 b)
      const w = this.waiting
      const last = w[w.length - 1]
      if (last !== undefined && (last.id !== this.core.batchId || (last.epoch ?? 0) !== this.core.epoch)) w.length = 0
      this.gate.push(this.gateFn)
    }
  }

  remove(listener: (b: ReadonlyBatch) => void): void {
    const i = this.real.indexOf(listener)
    if (i >= 0) this.real.splice(i, 1)
    // with `alwaysEmit` every batch is built: the gate stays, none is lost (HS6)
    if (this.real.length === 0 && !this.core.alwaysEmit) this.gate.length = 0
  }
}
