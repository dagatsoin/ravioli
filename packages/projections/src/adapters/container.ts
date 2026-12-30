/**
 * The container adapter (spec/VIEWS.md, section 15, AD1 to AD4): a collection defined by its path, each successor batch
 * fed, a snapshot before a flush while the container stands where the feed stands and holds no step; a batch the engine
 * refused is remembered, and a flush that comes first starts again from the container (ruling J1).
 */
import { pathOf } from '@warfog/crafter'
import type { Hydration, ReadonlyBatch } from '@warfog/crafter'
import { createEngine, ProjectionInternalError, wireAt } from '../core'
import type { Chain, Content, Divergence, Engine, EngineOptions, FlushReport, Link, Projection, Sink, Stage, Terminal } from '../core'
import { isCollectionWire } from '../core/wire'

export interface ContainerSurface {
  readonly batchId: number
  readonly epoch: number
  getHydration(): Hydration
  untracked<R>(fn: () => R): R
}

/** A link that names its collection as `define` names the main one (AD1). */
export interface CollectionLink {
  readonly name: string
  readonly source: object
  readonly key: Link['key']
  readonly by?: Link['by']
}
export interface CollectionChain {
  readonly head: readonly Stage[]
  readonly terminal: Terminal
  readonly links?: readonly CollectionLink[]
}

export interface ContainerFeed {
  readonly engine: Engine
  readonly fullThreshold: number
  define(collection: object, chain: Chain | CollectionChain, sink: Sink, context?: unknown, name?: string): Projection
  feed(batch: ReadonlyBatch): void
  reset(): void
  flush(date?: unknown): FlushReport
  recompute(projection: Projection, chain?: Chain): Content
  verify(projection: Projection, chain?: Chain): Divergence | null
}

function pathOfSource(collection: object): string {
  let path: string | undefined
  try {
    path = pathOf(collection)
  } catch {
    path = undefined
  }
  if (path === undefined) throw new ProjectionInternalError('bad-source', 'this has no path in the container')
  return path
}

/**
 * Is `value` an instance or a collection of a model, alive or removed? For the words of a refusal only: `pathOf` throws
 * `DEAD_INSTANCE` for a removed one, another code for what is no node (AR6).
 */
export function isOfModel(value: object): boolean {
  try {
    pathOf(value)
    return true
  } catch (e) {
    return (e as { code?: unknown } | null)?.code === 'DEAD_INSTANCE'
  }
}

/**
 * AD1: the chain the engine takes, each link that names a collection given its path. What has no such link, or is no
 * chain, goes as it is: the engine judges it.
 */
function pathChain(chain: Chain | CollectionChain): Chain {
  const links: unknown = (chain as { links?: unknown } | null | undefined)?.links
  if (!Array.isArray(links) || !links.every(l => l !== null && typeof l === 'object') || !links.some(l => l.source !== undefined)) {
    return chain as Chain
  }
  const { head, terminal } = chain
  return {
    head,
    terminal,
    // any other member of a link stays with it
    links: links.map(l => {
      if (l.source === undefined) return l
      const { source, ...rest } = l
      return { ...rest, path: pathOfSource(source) }
    }),
  }
}

export function attachContainer(container: ContainerSurface, options?: EngineOptions): ContainerFeed {
  /** AD2, TV18: the pair the feed stands on, that of the last batch fed: its number here, its epoch in `fedEpoch` */
  let fed = container.batchId
  let fedEpoch = container.epoch
  /**
   * Ruling J1: the batch the engine refused, which the copy therefore does not hold. Its number is NaN, which no batch
   * bears, once two different batches were refused: then none of them can be taken alone. `highest` is the highest
   * number refused among the batches of the container's epoch `of` (ruling J4).
   */
  let refused:
    | { readonly id: number; readonly epoch: number | undefined; readonly highest: number; readonly of: number }
    | undefined

  /** J4: `-Infinity` when no batch of the container's epoch is remembered as refused. */
  function highestRefused(): number {
    return refused !== undefined && refused.of === container.epoch ? refused.highest : -Infinity
  }

  /** The document as the container stands; `undefined` while a step is held: no hydration then, to be waited for. */
  function stateNow(): unknown {
    try {
      return container.getHydration().state
    } catch (e) {
      if ((e as { code?: unknown } | null)?.code === 'STEP_HELD') return undefined
      throw e
    }
  }

  const engine = createEngine({
    ...options,
    resolve: path => (container.batchId === fed && container.epoch === fedEpoch ? wireAt(stateNow(), path) : undefined),
  })
  /** the paths of the sources */
  const paths = new Set<string>()

  /** From the container as it stands: the copy holds nothing of any batch. A refused `reset` changes nothing. */
  function restart(): void {
    engine.reset()
    fed = container.batchId
    fedEpoch = container.epoch
    refused = undefined
  }

  /**
   * TV18: the successor that is a fork batch. The epoch moves before the engine reads it, as the number does, since the
   * resolver judges by the pair; a refused call gives it back.
   */
  function feedFork(batch: ReadonlyBatch): void {
    const before = fedEpoch
    fedEpoch = batch.epoch ?? 0
    try {
      engine.feed(batch)
    } catch (e) {
      if (e instanceof ProjectionInternalError && e.kind === 'reentrant') fedEpoch = before
      throw e
    }
  }

  /** AD3: the sources that wait are loaded, only where the feed stands. */
  function snapshots(): void {
    // a refused batch with nothing given after it (J1); or the exit of the wait: a container in another epoch than the
    // feed's (TV18), or a number given back, by an undone step, is one whose batch will never come
    if (refused !== undefined || container.epoch !== fedEpoch || container.batchId < fed) restart()
    if (container.batchId !== fed) return
    let state: unknown
    for (const path of Array.from(paths)) {
      if (engine.sourceState(path) !== 'unloaded') continue
      // one hydration for all of them: it builds the wire of the whole document
      if (state === undefined) state = stateNow()
      if (state === undefined) return
      const wire = wireAt(state, path)
      engine.load(path, isCollectionWire(wire) ? wire : null)
    }
  }

  return {
    engine,
    fullThreshold: engine.fullThreshold,

    define(collection, chain, sink, context, name) {
      const path = pathOfSource(collection)
      const projection = engine.define(path, pathChain(chain), sink, context, name)
      paths.add(path)
      const links = projection.chain.links
      if (links !== undefined) for (const link of links) paths.add(link.path)
      return projection
    },

    feed(batch) {
      const again = refused === undefined || (batch.id === refused.id && batch.epoch === refused.epoch)
      const before = fed
      try {
        // AD2: what is not the successor is not applied; every source then waits for its snapshot. TV18: a fork batch
        // is judged by its `base` alone, never by its number
        const forkFrom = batch.forkFrom
        if (!again || (forkFrom === undefined
          ? batch.id !== before + 1 || (batch.epoch ?? 0) !== fedEpoch
          : batch.base?.epoch !== fedEpoch || batch.base.id !== before)) {
          engine.reset()
          // J4: a refused batch was given, so it is no batch still to come
          fed = Math.max(batch.id, highestRefused())
          fedEpoch = batch.epoch ?? 0
        } else {
          fed = batch.id // the resolver reads it while the batch is fed
          if (forkFrom === undefined) engine.feed(batch)
          else feedFork(batch)
        }
      } catch (e) {
        // a refused call (FL6) applied nothing: the feed stands where it stood, and the batch is remembered. The
        // adapter's resolver calls nothing of the engine, so a `reentrant` error that leaves here is the refusal.
        // Any other error leaves every copy dropped (FD0): the number is taken
        if (e instanceof ProjectionInternalError && e.kind === 'reentrant') {
          fed = before
          const counted = (batch.epoch ?? 0) === container.epoch ? batch.id : -Infinity
          const highest = Math.max(highestRefused(), counted)
          refused = { id: again ? batch.id : NaN, epoch: batch.epoch, highest, of: container.epoch }
        } else refused = undefined
        throw e
      }
      refused = undefined
    },

    reset: restart,

    // AD4: nothing the flush or a developer function reads is tracked
    flush: date =>
      container.untracked(() => {
        snapshots()
        return engine.flush(date)
      }),

    recompute: (projection, chain) => engine.recompute(projection, chain),
    verify: (projection, chain) => engine.verify(projection, chain),
  }
}
