import { Batch, Cell, Coll, Core, ModelNode } from './core'
import { CrafterError } from './schema'
import { isRefusal } from './refusal'

/**
 * A held step (spec/API.md section 3, "A held step"; choice 67, lot C67a). No engine file imports this one: it drives
 * the kernel through its public members (`begin`, `prepare`, `seal`, `rollback`, `subscribers`, `guard`, `drain`).
 * `undoable` is always `false` and `undo()` returns `false` until lot C67b.
 * @implements choice 67
 */
export interface HeldStep {
  readonly id: number
  readonly undoable: boolean
  release(): void
  undo(): boolean
}

export class Hold {
  /** The step held now, if any. */
  held: HeldStep | undefined = undefined
  /** The real listeners of `subscribe`, while a step is held (the kernel holds the gate instead). */
  private real: Array<(b: Batch) => void> = []
  private gate: Array<(b: Batch) => void> = []
  private waiting: Batch[] = []
  private stepNo = -1
  private models: ModelNode[] = []
  private colls: Coll[] = []
  private cells: Cell[][] = []
  private readonly gateFn = (b: Batch): void => { this.waiting.push(b) }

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
      batch = k.prepare()
    } catch (e) {
      k.rollback()
      throw e
    }
    if (batch === null && !k.net) {
      k.seal(null)
      return result
    }
    // a net change: the step is held from its commit; the number advances and the observers wake, no listener is called
    const id = k.batchId + 1
    // the journal of the step (what the commit leaves on the slots until the next root transaction writes them): named
    // here, O(what the step touched), so that the release can let the old values go (HS9). The arrays of cells are the
    // ones the commit lets go of, not copies.
    this.stepNo = k.stepNo
    this.models = k.modelsTouched.slice()
    this.colls = k.collsTouched.slice()
    this.cells = this.colls.map(c => c.$cells)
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
    return {
      id,
      get undoable(): boolean { return false },
      release: (): void => {
        if (spent) return
        const k = this.core
        if (k.computing > 0 || k.waking || k.depth > 0) {
          throw new CrafterError('HOLD_NOT_AT_REST', 'release needs a container at rest: a transaction is open, observers are waking or a computed value is running')
        }
        spent = true
        this.release()
      },
      undo: (): boolean => false,
    }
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
    const s = this.stepNo
    for (const n of this.models) {
      if (n.$vstep !== s) continue
      const tl = n.$touched
      for (let i = n.$tn - 1; i > 0; i -= 2) tl[i] = undefined
    }
    for (let j = 0; j < this.colls.length; j++) {
      const c = this.colls[j]
      if (c.$hs === s) {
        c.$oh = null
        c.$ot = null
      }
      for (const t of this.cells[j]) {
        if (t.cs !== s) continue
        t.op = null
        t.on = null
        t.ov = undefined
      }
    }
    this.models = []
    this.colls = []
    this.cells = []
  }

  /** `subscribe` while a step is held (HS7): the listener joins the real list; the gate appears with the first one. */
  add(listener: (b: Batch) => void): void {
    this.real.push(listener)
    if (this.gate.length === 0) {
      // nothing was queueing: a number may have been taken with no batch (HS6). HS16 wins: a listener never receives a
      // number that is missing, so what waited before such a number is dropped (HS9 b)
      const w = this.waiting
      if (w.length > 0 && w[w.length - 1].id !== this.core.batchId) w.length = 0
      this.gate.push(this.gateFn)
    }
  }

  remove(listener: (b: Batch) => void): void {
    const i = this.real.indexOf(listener)
    if (i >= 0) this.real.splice(i, 1)
    // with `alwaysEmit` every batch is built: the gate stays, none is lost (HS6)
    if (this.real.length === 0 && !this.core.alwaysEmit) this.gate.length = 0
  }
}
