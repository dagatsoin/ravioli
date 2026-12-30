import { Computed as ComputedImpl, Coll, Core, epochOf, hydrationOf, isModel, ModelNode, ReadonlyBatch, ReadonlyPatch } from './core'
import { CrafterError, resolve, RT } from './schema'
import { esc, isRec, leafType, RRec } from './leaf'
import type { RCtx } from './reconcile'
import { AtomImpl } from './atom'
import { Hold, HeldStep } from './hold'
import { fork, ForkOptions } from './fork'
import { seal, Shape } from './shape'
import { AnyType, IdentifiedType, InputOf, Instance, List, SnapshotOf } from './types'
import { CrafterDate } from './date'
import { FREE_T, newFreeState } from './free'
import { readStep, StepChanges } from './step-changes'

export * from './schema'
export * from './dsl'
export { CrafterDate } from './date'
export {
  BOOL, DATE, EXTERN, JSON_SLOT as JSON, LIST, LOCAL, MAP, NODE, NUM, REF, SET, shape, STR,
} from './shape'
export type { Field, FieldSpec, Shape } from './shape'
export * from './types'
export { sameContent } from './observe'
export { isRefusal, refuse } from './refusal'
export type { Refusal } from './refusal'
export type { Batch, Patch, ReadonlyBatch, ReadonlyPatch } from './core'
export type { HeldStep } from './hold'
export type { ForkOptions } from './fork'
export type { StepChanges, StepKind, StepList, StepMap, StepSet, StepSlot } from './step-changes'

/**
 * `epoch` is left out in epoch 0 (choice 73, A2-B5); absent is read as 0. `forkFrom` is the fork step of the epoch, on a
 * container with a schema that has one (choice 71, EP16).
 */
export interface Hydration { batch: number; epoch?: number; forkFrom?: number; state: any }

export interface ContainerOptions<M extends AnyType> {
  input?: InputOf<M>
  hydration?: Hydration
  origin?: string
  inverse?: boolean
  /** Build the batch of every step that changes something even with no subscriber; read it with `lastBatch`. */
  alwaysEmit?: boolean
  /** A custom signal while no transaction is open is refused with `WRITE_OUTSIDE_STEP` (choice 74); `true` or nothing. */
  owned?: boolean
  onError?: (e: unknown) => void
}

export interface Computed<R> { get(): R }

/** The key of a root transaction (ignored by a nested one): a string or a finite number (section 6, "Ids"). */
export type TransactionOptions = { key?: string | number }

export interface Container<M extends AnyType> {
  readonly root: Instance<M>
  readonly batchId: number
  /** The epoch of the container, beside `batchId` the pair (epoch, step); a plain read (choice 73, A2-B1). */
  readonly epoch: number
  /** The fork step of the epoch the container is in; `undefined` in epoch 0. A plain read (choice 71). */
  readonly forkFrom: number | undefined
  /** Last batch this container built (`undefined` before the first, and always without `alwaysEmit`). */
  readonly lastBatch: ReadonlyBatch | undefined
  /**
   * A root transaction that opens an epoch and lands on (epoch + 1, `options.step`), also when nothing differs; its batch
   * is the fork batch (EP4 to EP9). Only at rest: `FORK_NOT_AT_REST`, `STEP_HELD`.
   * @implements choice 71
   */
  fork<R>(fn: (root: Instance<M>) => R, options: ForkOptions): R
  /** The atomic unit: a root transaction, or a nested one (a savepoint) when called inside another. Returns what `fn` returns. */
  transaction<R>(fn: (root: Instance<M>) => R, options?: TransactionOptions): R
  /**
   * A root transaction whose batch is withheld from the listeners of `subscribe` until `release()` (HS1 to HS17; lots C67a and
   * C67b: `held.undo()` gives the state of before back while `undoable`). Throws `STEP_HELD`, `HOLD_NOT_AT_REST`.
   * @implements choice 67
   */
  hold<R>(fn: (root: Instance<M>) => R, options?: TransactionOptions): R
  /** The step that is held, if any. */
  readonly held: HeldStep | undefined
  /**
   * Where the container is: what `transaction(fn)` called now would do (AC1 to AC4; lot C67c). A read without effect.
   * @implements choice 70
   */
  readonly activity: 'rest' | 'computed' | 'waking' | 'transaction'
  create<T extends AnyType>(type: T, input: InputOf<T>): Instance<T>
  getSnapshot(): SnapshotOf<M>
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  applyBatch(batch: ReadonlyBatch): void
  /**
   * Writes a list of patches in the open transaction, as `applyBatch` applies those of a batch, with no pair to check
   * (AP1 to AP8): `WRITE_OUTSIDE_STEP` outside one; all or nothing, `BAD_PATCH`.
   * @implements choice 72
   */
  applyPatches(patches: ReadonlyArray<ReadonlyPatch>): void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>
  untracked<R>(fn: () => R): R
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void }
  /**
   * Has the open root transaction a net change so far (NC1 to NC6): `false` outside any transaction. Since the lot C66a.
   * @implements choice 66
   */
  hasNetChange(): boolean
  /**
   * What the open root transaction wrote so far, every kind of field and every list, map and set (S1 to S7; it raises
   * nothing): `undefined` with none open. A new plain object per call, not a tracked read, no effect on the step.
   */
  stepChanges(): StepChanges | undefined
  /**
   * A source with no value, outside the tree and the batches (AT1 to AT9): `reportObserved()` is its tracked read,
   * `reportChanged()` its write, undone with the transaction and no net change. Since the lot C66b.
   * @implements choice 66
   */
  createAtom(name: string): Atom
  /**
   * The root takes the content of the entry, by the rules of "Assigning an entry" (RC1 to RC10; lot C68a): a write of the
   * transaction it is called in, `WRITE_OUTSIDE_STEP` outside one. A wire form (`getHydration().state`, typed `any`) is an
   * entry too.
   * @implements choice 68
   */
  reconcile(entry: InputOf<M> | SnapshotOf<M>): void
}

/** A source with no value (see `Container.createAtom`). */
export interface Atom {
  readonly name: string
  reportObserved(): void
  reportChanged(): void
}

/** The order `transaction` judges a call (AC1), over three fields the kernel already keeps: both containers read it. */
const activityOf = (k: Core): Container<any>['activity'] =>
  k.computing > 0 ? 'computed' : k.waking ? 'waking' : k.depth > 0 ? 'transaction' : 'rest'

/** The fork step of a hydration (EP17): absent, or an index of an epoch above 0, not above `batch`. */
function forkFromOf(h: Hydration, epoch: number): number | undefined {
  const v = h.forkFrom
  if (v !== undefined && !(Number.isSafeInteger(v) && v >= 0 && v <= h.batch && epoch !== 0)) {
    throw new CrafterError('BAD_PATCH', 'the forkFrom of a hydration is a non-negative safe integer, at most its batch, in an epoch above 0')
  }
  return v
}

class ContainerImpl {
  core: Core
  /** The held step (src/hold.ts), made at the first `hold`: a container that never holds carries `null`. */
  private hs: Hold | null = null
  constructor(schema: RT, options: ContainerOptions<any>) {
    const core = (this.core = new Core(options))
    const t = schema
    seal(t) // SCHEMA_ERROR for anything that is not a shape (null, undefined, a lazy type, a field...)
    if (options.hydration) {
      core.epoch = epochOf(options.hydration.epoch, 'a hydration')
      core.forkFrom = forkFromOf(options.hydration, core.epoch)
      core.root = core.fromWire(t, options.hydration.state)
      core.resolveRefs(false)
      core.batchId = options.hydration.batch
    } else {
      core.root = core.fromInput(t, options.input ?? {}, -1)
    }
  }
  get root(): any { return this.core.root }
  get batchId(): number { return this.core.batchId }
  get epoch(): number { return this.core.epoch }
  get forkFrom(): number | undefined { return this.core.forkFrom }
  get lastBatch(): ReadonlyBatch | undefined { return this.core.lastBatch }
  transaction(fn: (root: any) => any, options?: TransactionOptions): any { return this.core.transaction(fn, options) }
  /** @implements choice 71 */
  fork(fn: (root: any) => any, options: ForkOptions): any { return fork(this.core, this.hs, fn, options) }
  create(type: RT, input: any): any {
    if (type == null || type.$sealed !== true) this.sealInStep(type)
    return this.core.create(type, input)
  }
  /** Choice 54: the step is checked first (nothing is sealed outside one); a schema error then dooms the step. */
  private sealInStep(type: RT): void {
    this.core.assertStep()
    try {
      seal(type)
    } catch (e) {
      if (e instanceof CrafterError) this.core.doomed = true
      throw e
    }
  }
  getSnapshot(): any { return this.core.snapshot(this.core.root) }
  getHydration(): Hydration {
    if (this.hs !== null && this.hs.held !== undefined) throw new CrafterError('STEP_HELD', 'a step is held: a hydration would carry a step that may be undone')
    const h: Hydration = hydrationOf(this.core, this.core.root)
    // here and not in `hydrationOf`: the containers without schema never carry `forkFrom` (EP18)
    if (this.core.forkFrom !== undefined) h.forkFrom = this.core.forkFrom
    return h
  }
  subscribe(listener: (b: ReadonlyBatch) => void): () => void {
    const hs = this.hs
    if (hs !== null && hs.held !== undefined) hs.add(listener)
    else this.core.subscribers.push(listener)
    return () => {
      const h = this.hs
      if (h !== null && h.held !== undefined) return h.remove(listener)
      const i = this.core.subscribers.indexOf(listener)
      if (i >= 0) this.core.subscribers.splice(i, 1)
    }
  }
  /** @implements choice 67 (lot C67a) */
  hold(fn: (root: any) => any, options?: TransactionOptions): any { return (this.hs ??= new Hold(this.core)).hold(fn, options) }
  get held(): HeldStep | undefined { return this.hs === null ? undefined : this.hs.held }
  /** @implements choice 70 (lot C67c): the order `transaction` judges a call, over three fields the kernel already keeps. */
  get activity(): 'rest' | 'computed' | 'waking' | 'transaction' { return activityOf(this.core) }
  applyBatch(batch: ReadonlyBatch): void { this.core.applyBatch(batch) }
  /**
   * The kernel's own `applyPatches` in a nested transaction, so that a list that fails leaves nothing behind (AP4).
   * @implements choice 72 (lot C72)
   */
  applyPatches(patches: ReadonlyArray<ReadonlyPatch>): void {
    const k = this.core
    if (k.computing > 0) throw new CrafterError('TRANSACTION_IN_COMPUTED', 'a transaction cannot be opened from the function of a computed value')
    k.assertStep()
    if (!Array.isArray(patches)) throw new CrafterError('INVALID_VALUE', 'applyPatches takes a list of patches')
    if (patches.length === 0) return
    // the references the open transaction has still to resolve: a list that fails takes back its own only
    const unresolved = k.unresolved
    const pending = unresolved.length
    try {
      k.nested(() => {
        const from = k.born.length
        k.applyPatches(patches)
        // the nodes born in the call are judged here: the commit makes this check for a received batch only
        for (let i = from; i < k.born.length; i++) {
          const n = k.born[i]
          if (!k.pub(k.afterView, n)) continue
          for (const prop of n.$t.keys as string[]) {
            if (n.$v[prop] === null && resolve(n.$t.props[prop]).kind === 'model') {
              throw new CrafterError('BAD_PATCH', `required field "${prop}" is empty at the end of the list`)
            }
          }
        }
      })
    } catch (e) {
      unresolved.length = pending
      k.unresolved = unresolved
      if (e instanceof CrafterError && e.code === 'BAD_PATCH') throw e
      throw new CrafterError('BAD_PATCH', e instanceof Error ? e.message : String(e))
    }
  }
  autorun(fn: () => void): () => void { return this.core.autorun(fn) }
  computed(fn: () => any, options?: { compare?: 'reference' | 'content' }): ComputedImpl { return this.core.computed(fn, options) }
  untracked<R>(fn: () => R): R { return this.core.untracked(fn) }
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void } { return this.core.tracker(onInvalidate) }
  createAtom(name: string): Atom { return new AtomImpl(this.core, name) }
  /**
   * The root takes the content of the entry (RC1 to RC9): `assignEntry` without a field. A write of the transaction it is
   * called in; no engine file is touched, the kernel's own reconciliation does the walk.
   * @implements choice 68 (lot C68a)
   */
  reconcile(entry: any): void {
    const k = this.core
    k.assertStep()
    const root: ModelNode = k.root
    if (isModel(entry)) {
      if (entry === root) return
      k.fail('INVALID_VALUE', 'an instance other than the root is not an entry of the root')
    }
    if (entry === null || typeof entry !== 'object' || !isRec(entry)) k.fail('INVALID_VALUE', 'an entry is plain data')
    const id = entry.$id
    if (id !== undefined && id !== root.$id) {
      k.fail('INVALID_VALUE', typeof id === 'string' && id !== '' ? `the $id "${id}" is not the id of the root` : 'a $id is a non-empty string')
    }
    if (k.rcSame(root, entry)) return
    // the same keys in the same order as the kernel's own context (`newCtx` of reconcile.ts, not exported)
    const ctx: RCtx = { named: null, refs: null, fresh: false, content: false, snap: null }
    k.rcNames(ctx, root.$t, entry)
    // the root named below, the top not naming it: it would be its own descendant
    if (id === undefined && ctx.named !== null && ctx.named.has(root.$id)) k.fail('CYCLE', 'the root is named below itself')
    k.rcKept(ctx, root, entry)
    if (ctx.refs !== null) k.rcRefs(ctx)
  }
  /**
   * The commit's own count mode (`hasNet`), asked earlier and only when called; nothing is open at depth 0. The one write
   * a commit adds, a `nullify` reference set back to `null` (NC1), is discounted without being made: no judgement, no mark.
   */
  hasNetChange(): boolean {
    const k = this.core
    if (k.depth === 0) return false
    const D = k.beforeView
    const A = k.afterView
    if (!k.hasNet(D, A)) return false
    if (k.linkTouched.length === 0) return true
    // slots the commit will write back to null: a nullify field of a carrier in the tree before and after, null before,
    // holding a node that is out of the tree at the call
    let count = 0
    for (let m = 0; m < k.modelsN; m++) {
      const n = k.modelsTouched[m]
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        if (leafType(n.$t.props[prop]).options?.onDelete !== 'nullify') continue
        if (D.leaf(n, prop) !== null) continue
        const rec = A.leaf(n, prop)
        const t = rec instanceof RRec ? rec.target : null
        if (t === null || k.pub(A, t)) continue
        if (k.pub(D, n) && k.pub(A, n)) count++
      }
    }
    return count === 0 || k.emit(D, A).length > count
  }
  stepChanges(): StepChanges | undefined {
    const k = this.core
    return k.depth === 0 ? undefined : readStep(k)
  }
}

// ---- the free container (choice 68, lot C68b) -----------------------------------------------------------------------

export interface FreeContainerOptions<T> {
  /** The first content, an entry (RC14); default: an object without a key. */
  input?: T
  /** Or the hydration of a free container (ids kept); not both. */
  hydration?: Hydration
  origin?: string
  inverse?: boolean
  alwaysEmit?: boolean
  onError?: (e: unknown) => void
}

/** What the creator keeps: the only way to write a free container (RC12). */
export interface FreeOwner<T> {
  readonly container: FreeContainer<T>
  /** One root transaction: the root takes the content of the entry (RC13). */
  reconcile(entry: T): void
  applyBatch(batch: ReadonlyBatch): void
  /** One root transaction: the patches, then the root takes the content of what `entry` answers (RC31). */
  writeStep(patches: ReadonlyBatch['patches'], entry: () => T): void
}

/** What the creator may hand out: reads and observers, no write. */
export interface FreeContainer<T> {
  readonly root: Free<T>
  readonly batchId: number
  readonly epoch: number
  readonly lastBatch: ReadonlyBatch | undefined
  /**
   * Where the container is, as on `Container` (AC1 to AC4): what `reconcile` or `writeStep` of the owner called now would
   * do (`'waking'`: queued, as `applyBatch` is too). A read without effect. Since 2.0, provisional.
   * @implements choice 70
   */
  readonly activity: Container<any>['activity']
  getSnapshot(): unknown
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>
  untracked<R>(fn: () => R): R
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void }
}

/** `Observed<T>` (choice 57), read-only, without the keys that start with `$`. */
export type Free<T> =
  T extends string | number | boolean | null | undefined ? T
  : T extends Date ? CrafterDate
  : T extends ReadonlyArray<infer U> ? List<Free<U>>
  : T extends Map<infer K, infer V> ? Map<K, Free<V>>
  : T extends Set<infer V> ? Set<V>
  : T extends object ? { readonly [K in keyof T as K extends `$${string}` ? never : K]: Free<T[K]> }
  : never

/**
 * The kernel of a free container, held outside the object that is handed out (RC12): no field of the container or of its
 * owner reaches it, neither in the types nor at run time.
 */
const freeCores = new WeakMap<object, Core>()

class FreeContainerImpl {
  constructor(core: Core) {
    freeCores.set(this, core)
  }
  get root(): any { return freeCores.get(this)!.root }
  get batchId(): number { return freeCores.get(this)!.batchId }
  get epoch(): number { return freeCores.get(this)!.epoch }
  get lastBatch(): ReadonlyBatch | undefined { return freeCores.get(this)!.lastBatch }
  get activity(): Container<any>['activity'] { return activityOf(freeCores.get(this)!) }
  getSnapshot(): any {
    const core = freeCores.get(this)!
    return core.snapshot(core.root)
  }
  getHydration(): Hydration {
    const core = freeCores.get(this)!
    return hydrationOf(core, core.root)
  }
  subscribe(listener: (b: ReadonlyBatch) => void): () => void {
    const subscribers = freeCores.get(this)!.subscribers
    subscribers.push(listener)
    return () => {
      const i = subscribers.indexOf(listener)
      if (i >= 0) subscribers.splice(i, 1)
    }
  }
  autorun(fn: () => void): () => void { return freeCores.get(this)!.autorun(fn) }
  computed(fn: () => any, options?: { compare?: 'reference' | 'content' }): ComputedImpl { return freeCores.get(this)!.computed(fn, options) }
  untracked<R>(fn: () => R): R { return freeCores.get(this)!.untracked(fn) }
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void } { return freeCores.get(this)!.tracker(onInvalidate) }
}

class FreeOwnerImpl {
  readonly container: FreeContainerImpl
  constructor(core: Core) {
    freeCores.set(this, core)
    this.container = new FreeContainerImpl(core)
  }
  reconcile(entry: any): void {
    const core = freeCores.get(this)!
    core.transaction(() => {
      core.freeReconcile(entry)
    })
  }
  applyBatch(batch: ReadonlyBatch): void { freeCores.get(this)!.applyBatch(batch) }
  writeStep(patches: ReadonlyBatch['patches'], entry: () => any): void {
    const core = freeCores.get(this)!
    core.transaction(() => {
      // the wrap is around the patches alone: what `entry` throws, and the refusal of its content, come out as they are
      try {
        if (!Array.isArray(patches)) throw new CrafterError('BAD_PATCH', 'the patches of a step are an array')
        core.applyPatches(patches)
      } catch (e) {
        if (e instanceof CrafterError && e.code === 'BAD_PATCH') throw e
        throw new CrafterError('BAD_PATCH', e instanceof Error ? e.message : String(e))
      }
      core.freeReconcile(entry())
    })
  }
}

/**
 * A container without schema whose root is one object, written whole by its owner only (RC11 to RC30): the objects have no
 * layout, a key comes and goes and may change kind, `$id` is the identity of an object, `null` is a value.
 * @implements choice 68 (lot C68b)
 */
export function createFreeContainer<T extends object = Record<string, unknown>>(options?: FreeContainerOptions<T>): FreeOwner<T>
export function createFreeContainer(options: any = {}): any {
  if (options.input !== undefined && options.hydration !== undefined) {
    throw new CrafterError('INVALID_VALUE', 'a free container is made from an input or from a hydration, not from both')
  }
  const input = options.input
  if (input !== undefined && !isRec(input)) throw new CrafterError('INVALID_VALUE', 'the input of a free container is a plain object')
  const core = new Core({ origin: options.origin, onError: options.onError })
  core.flat = true
  core.free = newFreeState()
  const h = options.hydration
  if (h !== undefined) {
    if (h === null || typeof h !== 'object') throw new CrafterError('BAD_PATCH', 'a hydration is { batch, state }')
    if (typeof h.batch !== 'number' || !Number.isFinite(h.batch)) throw new CrafterError('BAD_PATCH', 'the batch of a hydration is a number')
    core.epoch = epochOf(h.epoch, 'a hydration')
    core.root = core.fromWire(FREE_T, h.state)
    core.batchId = h.batch
  } else {
    // the first content is a step like another (key 0), whose batch is not built and whose number is not kept
    core.transaction(() => {
      core.freeCreate(input === undefined ? {} : input)
    }, { key: 0 })
    core.batchId = 0
    core.lastBatch = undefined
  }
  core.inverse = options.inverse === true
  core.alwaysEmit = options.alwaysEmit === true
  return new FreeOwnerImpl(core)
}

/** A shape declared with `shape()` is untyped: its container is loosely typed (typing is the DSL's job). */
export function createContainer(schema: Shape, options?: ContainerOptions<any>): Container<any>
export function createContainer<M extends IdentifiedType<any, any, any>>(
  schema: M,
  options?: ContainerOptions<M>,
): Container<M>
export function createContainer(schema: any, options: ContainerOptions<any> = {}): Container<any> {
  return new ContainerImpl(schema as RT, options) as unknown as Container<any>
}

const live = (n: any): any => {
  if (n instanceof ModelNode || n instanceof Coll) n.$check()
  return n
}

export function getSnapshot(node: any): any {
  live(node)
  const n = node instanceof ModelNode ? node : node
  return (n.$c as Core).snapshot(n)
}
export function idOf(node: any): string {
  if (!isModel(node)) throw new CrafterError('INVALID_VALUE', 'idOf expects a model instance')
  node.$check()
  // a reader that holds the node says it uses the very node: the descent wakes it at a replacement (H11)
  if ((node.$c as Core).current !== null) (node.$c as Core).track(node, '$id')
  return node.$id
}
/**
 * The place of a node: the path the patches of its container carry for it (spec/API.md section 6, choice 65). One walk
 * up to the root with the emitter's own `path`; `undefined` for a node that is alive and sits nowhere (a transaction
 * only). Not a tracked read: it reads the links, never a signal.
 */
export function pathOf(node: unknown): string | undefined {
  if (!(node instanceof ModelNode || node instanceof Coll)) throw new CrafterError('INVALID_VALUE', 'pathOf expects a node')
  node.$check()
  const core = node.$c as Core
  // one walk, the links read as `AFTER_VIEW.link` does; a collection out of its slot (dropped in the step) has no place
  let s = ''
  let cur: any = node
  while (cur !== core.root) {
    let p: any
    let k: string | null
    if (cur instanceof Coll) {
      p = cur.$owner
      k = cur.$prop
      if (p.$v[k] !== cur) return undefined
    } else {
      p = cur.$parent
      k = cur.$pkey
      if (p === null) return undefined
    }
    if (!core.flat || core.free || p !== core.root) s = '/' + esc(k!) + s
    cur = p
  }
  return s
}
/** Is `node` a model instance or a collection still in its model? Never throws. */
export function isAlive(node: any): boolean {
  return isNode(node) && node.$live
}
/** Is `v` a model instance or a collection of a Crafter container, alive or dead (S8)? Never throws. */
export function isNode(v: unknown): boolean {
  // `instanceof` reads the prototype, which a proxy may refuse (revoked, or a throwing trap)
  try {
    return v instanceof ModelNode || v instanceof Coll
  } catch {
    return false
  }
}

export { CrafterError } from './schema'
export {
  update, autorun, computed, createObservableContainer, destroy, keys, observable, reaction, remove, resetShared,
  sharedContainer, tracker, untracked,
} from './observable'
export type { ObservableContainer, ObservableContainerOptions, Observed, RootList, Tracker } from './observable'
