/**
 * The read facade of an instance (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", A2-F1 to A2-F5): what `instance.container` is. The
 * reads and the observers of the Crafter container, unchanged; the members that write (`transaction`, `hold`, `held`,
 * `applyBatch`, `applyPatches`, `reconcile`, `fork`) are not in the type and throw `CONTAINER_READ_ONLY` at run time.
 */
import { getSnapshot } from '@warfog/crafter'
import type { AnyType, Atom, Computed, Container, Hydration, InputOf, Instance, ReadonlyBatch, SnapshotOf, StepChanges } from '@warfog/crafter'
import { RavioliCode, ravioliError } from './errors'

/** What `instance.container` is: the reads and the observers of a Crafter container, and no write. A Crafter `Container<M>` is one. */
export interface ReadContainer<M extends AnyType> {
  readonly root: Instance<M>
  readonly batchId: number
  /** Beside `batchId`, the pair (epoch, step) of the batches (API.md, A2-B1). */
  readonly epoch: number
  /** The fork step of the epoch the container is in, `undefined` in epoch 0 (TL20); a plain read. */
  readonly forkFrom: number | undefined
  /**
   * A received batch is read-only by the types alone; a write inside a patch value is not refused by them.
   * Writing into a received batch past the types (a cast, plain JavaScript) corrupts the history, with no error.
   */
  readonly lastBatch: ReadonlyBatch | undefined
  readonly activity: 'rest' | 'computed' | 'waking' | 'transaction'
  getSnapshot(): SnapshotOf<M>
  getHydration(): Hydration
  /**
   * A received batch is read-only by the types alone; a write inside a patch value is not refused by them.
   * Writing into a received batch past the types (a cast, plain JavaScript) corrupts the history, with no error.
   */
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>
  untracked<R>(fn: () => R): R
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void }
  hasNetChange(): boolean
  /** What the open step wrote so far (API.md, "The public reading of a step"); `undefined` outside a step. */
  stepChanges(): StepChanges | undefined
  createAtom(name: string): Atom
  create<T extends AnyType>(type: T, input: InputOf<T>): Instance<T>
}

/** The member that is refused and the way to do it now (the migration table of the contract). */
const REFUSED: ReadonlyArray<readonly [string, string]> = [
  ['transaction', 'declare an acceptor and call an action (`await instance.actions.x(payload)`); several writes that hold together go in `all(...)`'],
  ['hold', 'declare an `awaited` step reaction: Ravioli holds the step itself'],
  ['applyBatch', 'build a mirror (a Crafter container made from `getHydration()` and fed by `subscribe`), or use `restore` to put the instance on a received state'],
  ['reconcile', 'use `instance.restore({ data, controlStates })` or `instance.reset(entry)`'],
  ['held', 'the held step is Ravioli\'s: use an `awaited` step reaction; to know whether a step is held, `getHydration()` throws `STEP_HELD`'],
  ['applyPatches', 'declare an acceptor and call an action; to see a step of the past, `instance.rewindTo(step)` (`history` on at `create`)'],
  ['fork', 'use `instance.fork()` to make the position the head of a new epoch (`history` on at `create`), or `instance.restore` to land on a given state'],
]

const readOnly = (member: string, instead: string): never => {
  throw ravioliError(RavioliCode.containerReadOnly, `\`instance.container.${member}\` is closed, the container of an instance is read-only (CONTAINER_READ_ONLY): ${instead}`)
}

/**
 * The one frozen facade of a Crafter container: the same for the life of the instance (A2-F1). `model` is given when the
 * history is on: `root` and `getSnapshot` then show the model, not the root model (TL25).
 */
export function readFacade<M extends AnyType>(raw: Container<any>, model?: unknown): ReadContainer<M> {
  const facade: any = {
    get root() { return raw.root },
    get batchId() { return raw.batchId },
    get epoch() { return raw.epoch },
    get forkFrom() { return raw.forkFrom },
    get lastBatch() { return raw.lastBatch },
    get activity() { return raw.activity },
    getSnapshot: () => raw.getSnapshot(),
    getHydration: () => raw.getHydration(),
    subscribe: (listener: (batch: ReadonlyBatch) => void) => raw.subscribe(listener),
    autorun: (fn: () => void) => raw.autorun(fn),
    computed: (fn: () => any, options?: any) => raw.computed(fn, options),
    untracked: (fn: () => any) => raw.untracked(fn),
    tracker: (onInvalidate: () => void) => raw.tracker(onInvalidate),
    hasNetChange: () => raw.hasNetChange(),
    stepChanges: () => raw.stepChanges(),
    createAtom: (name: string) => raw.createAtom(name),
    create: (type: any, input: any) => raw.create(type, input),
  }
  if (model !== undefined) {
    Object.defineProperty(facade, 'root', { enumerable: true, get: () => model })
    Object.defineProperty(facade, 'getSnapshot', { enumerable: true, value: () => getSnapshot(model) })
  }
  for (const [member, instead] of REFUSED) {
    // not enumerable: printing or comparing the facade calls none of them
    if (member === 'held') Object.defineProperty(facade, member, { get: () => readOnly(member, instead), enumerable: false })
    else Object.defineProperty(facade, member, { value: () => readOnly(member, instead), enumerable: false })
  }
  return Object.freeze(facade)
}
