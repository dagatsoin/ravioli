/**
 * `observable()` and the MobX-like interface of Crafter (choice 57): objects without a schema, one container shared
 * by the process, `update`, `autorun`, `reaction`, `computed`, `untracked`. Everything is built on the engine: an
 * observable object is a model node whose descriptor is deduced from its value (infer.ts); the container's root is a
 * hidden model whose one list holds the top-level objects (`core.flat` hides it from the paths and the wire form).
 */
import { Computed as ComputedImpl, Core, epochOf, hydrationOf, ListNode, ModelNode, ReadonlyBatch } from './core'
import { CrafterError } from './schema'
import { CrafterDate } from './date'
import { DYN, normalize, Norm, ROOT_PROP, ROOT_T, rtOfWire } from './infer'
import type { List } from './types'

export type Observed<T> =
  T extends string | number | boolean | null | undefined ? T
  : T extends Date ? CrafterDate
  : T extends ReadonlyArray<infer U> ? List<Observed<U>>
  : T extends Map<infer K, infer V> ? Map<K, Observed<V>>
  : T extends Set<infer V> ? Set<V>
  : T extends object ? { [K in keyof T]: Observed<T[K]> }
  : never

type OptionalKeyOf<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T] & string

export interface Hydration { batch: number; epoch?: number; state: any }
export interface ObservableContainerOptions {
  origin?: string
  hydration?: Hydration
  inverse?: boolean
  alwaysEmit?: boolean
  onError?: (e: unknown) => void
}
export interface Computed<R> { get(): R }

export interface RootList extends Iterable<object> {
  readonly length: number
  at(index: number): object | undefined
  indexOf(obj: object): number
  getById(id: string): object | undefined
  toArray(): object[]
}

export interface ObservableContainer {
  readonly root: RootList
  readonly batchId: number
  readonly epoch: number
  readonly lastBatch: ReadonlyBatch | undefined
  observable: typeof observable
  update: typeof update
  autorun: typeof autorun
  reaction: typeof reaction
  computed: typeof computed
  untracked: typeof untracked
  tracker: typeof tracker
  transaction<R>(fn: () => R, options?: { key?: string | number }): R
  getSnapshot(): unknown[]
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  applyBatch(batch: ReadonlyBatch): void
}

class RootListImpl implements RootList {
  constructor(private readonly l: ListNode) {}
  get length(): number { return this.l.length }
  at(i: number): object | undefined { return this.l.at(i) }
  indexOf(o: object): number { return this.l.indexOf(o) }
  getById(id: string): object | undefined { return this.l.getById(id) }
  toArray(): object[] { return this.l.toArray() }
  [Symbol.iterator](): Iterator<object> { return this.l[Symbol.iterator]() }
}

const badWire = (m: string): never => {
  throw new CrafterError('BAD_PATCH', m)
}

class ObsContainer {
  core: Core
  private list: ListNode
  private holder: ModelNode
  readonly root: RootListImpl

  constructor(options: ObservableContainerOptions) {
    const core = (this.core = new Core(options))
    core.flat = true
    core.obs = this
    const holder = (this.holder = new (core.classOf(ROOT_T))() as ModelNode)
    holder.$c = core
    holder.$t = ROOT_T
    holder.$id = '$root'
    const list = (this.list = core.newColl(ROOT_T.props[ROOT_PROP], holder, ROOT_PROP) as ListNode)
    holder.$v[ROOT_PROP] = list
    core.root = holder
    this.root = new RootListImpl(list)
    const h = options.hydration
    if (h) {
      core.epoch = epochOf(h.epoch, 'a hydration')
      const items = h.state?.$list
      if (h.state === null || typeof h.state !== 'object' || !Array.isArray(items)) badWire('the state of an observable container is { $list: [...] }')
      for (const e of items) {
        const w = e?.value
        if (e === null || typeof e !== 'object' || typeof e.$id !== 'string' || w === null || typeof w !== 'object' || w.$id !== e.$id) badWire('bad root cell')
        if (list.$idx.has(e.$id)) badWire('duplicate id in the root')
        const node = core.fromWire(rtOfWire(w), w)
        node.$parent = list
        node.$pkey = e.$id
        core.rawPush(list, e.$id, node)
      }
      core.batchId = h.batch
    }
  }

  get batchId(): number { return this.core.batchId }
  get epoch(): number { return this.core.epoch }
  get lastBatch(): ReadonlyBatch | undefined { return this.core.lastBatch }

  transaction(fn: () => any, options?: { key?: string | number }): any { return this.core.transaction(fn, options) }
  getSnapshot(): unknown[] { return this.core.snapshot(this.list) }
  getHydration(): Hydration { return hydrationOf(this.core, this.list) }
  subscribe(listener: (b: ReadonlyBatch) => void): () => void {
    this.core.subscribers.push(listener)
    return () => {
      const i = this.core.subscribers.indexOf(listener)
      if (i >= 0) this.core.subscribers.splice(i, 1)
    }
  }
  applyBatch(batch: ReadonlyBatch): void { this.core.applyBatch(batch) }

  observable(value: any): any {
    const core = this.core
    if (value instanceof ModelNode) {
      if (value.$c !== core) throw new CrafterError('CROSS_CONTAINER_MOVE', 'an object of another container')
      value.$check()
      return value
    }
    let nm: Norm
    try {
      nm = normalize(value, core)
    } catch (e) {
      if (core.depth > 0) core.doomed = true
      throw e
    }
    if (core.depth > 0) return this.add(nm)
    if (core.waking && core.tracking === 0) throw new CrafterError('CREATE_WHILE_WAKING', 'observable() while observers are waking: create it before, or in an action')
    return core.transaction(() => this.add(nm))
  }

  private add(nm: Norm): ModelNode {
    const core = this.core
    const list = this.list
    try {
      const node = core.fromInput(nm.rt, nm.v, core.stepNo)
      core.attach(node, list, node.$id, this.holder)
      core.insertCell(list, node.$id, node, list.$tail)
      return node
    } catch (e) {
      core.doomed = true
      throw e
    }
  }

  destroy(obj: any): void {
    const core = this.core
    if (!(obj instanceof ModelNode) || obj.$c !== core) throw new CrafterError('INVALID_VALUE', 'destroy() takes an observable object of this container')
    core.assertStep()
    obj.$check()
    if (obj.$parent !== this.list) core.fail('INVALID_VALUE', 'destroy() takes a top-level object')
    const cell = this.list.$idx.get(obj.$id)
    if (!cell) core.fail('INVALID_VALUE', 'destroy() takes a top-level object')
    core.removeCell(this.list, cell!)
    core.setLink(obj, null, null)
  }

  update<F extends (...args: any[]) => any>(fn: F): F {
    const core = this.core
    return function (this: any, ...args: any[]) {
      return core.transaction(() => fn.apply(this, args))
    } as unknown as F
  }
  autorun(fn: () => void): () => void { return this.core.autorun(fn) }
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R> { return this.core.computed(fn, options) as ComputedImpl }
  untracked<R>(fn: () => R): R { return this.core.untracked(fn) }
  tracker(onInvalidate: () => void): Tracker { return this.core.tracker(onInvalidate) }
  reaction<T>(expression: () => T, effect: (value: T, previous: T) => void): () => void {
    let first = true
    let kept: T
    return this.core.autorun(() => {
      const v = expression()
      if (first) {
        first = false
        kept = v
        return
      }
      if (Object.is(v, kept)) return
      const previous = kept
      kept = v
      this.untracked(() => effect(v, previous))
    })
  }
}

let shared: ObsContainer | null = null
const sh = (): ObsContainer => shared ?? (shared = new ObsContainer({}))
const asApi = (c: ObsContainer): ObservableContainer => c as unknown as ObservableContainer

export function sharedContainer(): ObservableContainer { return asApi(sh()) }
export function resetShared(options: ObservableContainerOptions = {}): ObservableContainer {
  shared = new ObsContainer(options)
  return asApi(shared)
}
export function createObservableContainer(options: ObservableContainerOptions = {}): ObservableContainer {
  return asApi(new ObsContainer(options))
}

export function observable<T extends object>(value: T): Observed<T> { return sh().observable(value) }
export function update<F extends (...args: any[]) => any>(fn: F): F {
  return function (this: any, ...args: any[]) {
    return sh().core.transaction(() => fn.apply(this, args))
  } as unknown as F
}
export function autorun(fn: () => void): () => void { return sh().autorun(fn) }
export function reaction<T>(expression: () => T, effect: (value: T, previous: T) => void): () => void { return sh().reaction(expression, effect) }
export function computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R> { return sh().computed(fn, options) }
export function untracked<R>(fn: () => R): R { return sh().untracked(fn) }

const modelOrFail = (obj: unknown, what: string, takes = 'an observable object'): ModelNode => {
  if (!(obj instanceof ModelNode)) throw new CrafterError('INVALID_VALUE', `${what} takes ${takes}`)
  obj.$check()
  return obj
}

/**
 * The fields of the layout in order (the added keys follow them: open shape). On an instance of a declared model, its
 * fields in declaration order (S9): that set never changes, so there is nothing to track.
 */
export function keys(obj: object): string[] {
  const n = modelOrFail(obj, 'keys()', 'an observable object or a declared model instance')
  if (n.$t.open === true) n.$c.track(n, '$keys')
  return (n.$t.keys as string[]).slice()
}
export function remove<T extends object>(obj: T, key: OptionalKeyOf<T>): boolean {
  const n = modelOrFail(obj, 'remove()')
  if (n.$t.open !== true) throw new CrafterError('INVALID_VALUE', 'remove() takes an observable object')
  n.$c.assertStep()
  if (typeof key !== 'string') n.$c.fail('INVALID_VALUE', 'the key of remove() is a string')
  return n.$c.removeKey(n, key as string)
}
export interface Tracker { track<R>(fn: () => R): R; dispose(): void }
export function tracker(onInvalidate: () => void): Tracker { return sh().tracker(onInvalidate) }
export function destroy(obj: object): void {
  const n = modelOrFail(obj, 'destroy()')
  const owner: ObsContainer | null = n.$c.obs
  if (owner === null) throw new CrafterError('INVALID_VALUE', 'destroy() takes an observable object')
  owner.destroy(n)
}

export { DYN }
