import { Batch, Computed as ComputedImpl, Coll, Core, isModel, ModelNode } from './core'
import { CrafterError, resolve, RT } from './schema'
import { AnyType, IdentifiedType, InputOf, Instance, SnapshotOf } from './types'

export * from './schema'
export * from './types'
export type { Batch, Patch } from './core'

export interface Hydration { batch: number; state: any }

export interface ContainerOptions<M extends AnyType> {
  input?: InputOf<M>
  hydration?: Hydration
  origin?: string
  inverse?: boolean
  /** Build the batch of every step that changes something even with no subscriber; read it with `lastBatch`. */
  alwaysEmit?: boolean
  onError?: (e: unknown) => void
}

export interface Computed<R> { get(): R }

export interface Container<M extends AnyType> {
  readonly root: Instance<M>
  readonly batchId: number
  /** Last batch this container built (`undefined` before the first, and always without `alwaysEmit`). */
  readonly lastBatch: Batch | undefined
  step<R>(fn: (root: Instance<M>) => R, options?: { key?: string | number }): R
  create<T extends AnyType>(type: T, input: InputOf<T>): Instance<T>
  getSnapshot(): SnapshotOf<M>
  getHydration(): Hydration
  subscribe(listener: (batch: Batch) => void): () => void
  applyBatch(batch: Batch): void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R): Computed<R>
}

class ContainerImpl {
  core: Core
  constructor(schema: RT, options: ContainerOptions<any>) {
    const core = (this.core = new Core(options))
    const t = resolve(schema)
    if (t.kind !== 'model') throw new CrafterError('SCHEMA_ERROR', 'the root of a container must be a model')
    validate(t, new Set())
    if (options.hydration) {
      core.root = core.fromWire(t, options.hydration.state)
      core.resolveRefs(false)
      core.batchId = options.hydration.batch
    } else {
      core.root = core.fromInput(t, options.input ?? {}, -1)
    }
  }
  get root(): any { return this.core.root }
  get batchId(): number { return this.core.batchId }
  get lastBatch(): Batch | undefined { return this.core.lastBatch }
  step(fn: (root: any) => any, options?: { key?: string | number }): any { return this.core.step(fn, options) }
  create(type: RT, input: any): any { return this.core.create(type, input) }
  getSnapshot(): any { return this.core.snapshot(this.core.root) }
  getHydration(): Hydration { return { batch: this.core.batchId, state: this.core.wireOf(this.core.root) } }
  subscribe(listener: (b: Batch) => void): () => void {
    this.core.subscribers.push(listener)
    return () => {
      const i = this.core.subscribers.indexOf(listener)
      if (i >= 0) this.core.subscribers.splice(i, 1)
    }
  }
  applyBatch(batch: Batch): void { this.core.applyBatch(batch) }
  autorun(fn: () => void): () => void { return this.core.autorun(fn) }
  computed(fn: () => any): ComputedImpl { return this.core.computed(fn) }
}

function validate(t: RT, seen: Set<RT>): void {
  t = resolve(t)
  if (seen.has(t)) return
  seen.add(t)
  switch (t.kind) {
    case 'model':
      for (const k of t.keys as string[]) {
        const f = resolve(t.props[k])
        if (f.kind === 'custom' && f.cls.length > 0 && !f.options?.create) {
          throw new CrafterError('SCHEMA_ERROR', `custom "${k}": its class needs constructor arguments, give \`create\` or make it nullable`)
        }
        validate(t.props[k], seen)
      }
      break
    case 'nullable':
      validate(t.inner, seen)
      break
    case 'reference':
      if (resolve(t.target).kind !== 'model') throw new CrafterError('SCHEMA_ERROR', 'a reference targets a model')
      break
    case 'list': case 'map': {
      const item = resolve(t.item)
      if (item.kind !== 'str' && item.kind !== 'num' && item.kind !== 'bool' && item.kind !== 'model') {
        throw new CrafterError('SCHEMA_ERROR', 'collection items must be primitives or models')
      }
      validate(item, seen)
      break
    }
  }
}

export function createContainer<M extends IdentifiedType<any, any, any>>(
  schema: M,
  options: ContainerOptions<M> = {},
): Container<M> {
  return new ContainerImpl(schema as unknown as RT, options) as unknown as Container<M>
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
  return node.$id
}
export function isAlive(node: any): boolean {
  return (node instanceof ModelNode || node instanceof Coll) && node.$live
}

export { CrafterError } from './schema'
