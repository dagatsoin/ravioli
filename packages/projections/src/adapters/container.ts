/**
 * The container adapter (spec/VIEWS.md, section 15, AD1 to AD4), on its plain course (lot L2b1): a collection defined
 * by its path, each successor batch fed, a snapshot before a flush while the container stands where the feed stands.
 * A batch that is not the successor, a held step and the exit of the wait are lot L2b4's.
 */
import { pathOf } from '@warfog/crafter'
import type { Batch, Hydration } from '@warfog/crafter'
import { createEngine, ProjectionInternalError, wireAt } from '../core'
import type { Chain, Content, Divergence, Engine, EngineOptions, FlushReport, Projection, Sink } from '../core'
import { isCollectionWire } from '../core/wire'

export interface ContainerSurface {
  readonly batchId: number
  readonly epoch: number
  getHydration(): Hydration
  untracked<R>(fn: () => R): R
}

export interface ContainerFeed {
  readonly engine: Engine
  readonly fullThreshold: number
  define(collection: object, chain: Chain, sink: Sink, context?: unknown, name?: string): Projection
  feed(batch: Batch): void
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

export function attachContainer(container: ContainerSurface, options?: EngineOptions): ContainerFeed {
  /** AD2: the number of the last batch fed */
  let fed = container.batchId
  const engine = createEngine({
    ...options,
    resolve: path => (container.batchId === fed ? wireAt(container.getHydration().state, path) : undefined),
  })
  /** the paths of the sources */
  const paths = new Set<string>()

  /** AD3: the sources that wait are loaded, only where the feed stands. */
  function snapshots(): void {
    if (container.batchId !== fed) return
    let state: unknown
    paths.forEach(path => {
      if (engine.sourceState(path) !== 'unloaded') return
      // one hydration for all of them: it builds the wire of the whole document
      if (state === undefined) state = container.getHydration().state
      const wire = wireAt(state, path)
      engine.load(path, isCollectionWire(wire) ? wire : null)
    })
  }

  return {
    engine,
    fullThreshold: engine.fullThreshold,

    define(collection, chain, sink, context, name) {
      const path = pathOfSource(collection)
      const projection = engine.define(path, chain, sink, context, name)
      paths.add(path)
      return projection
    },

    feed(batch) {
      fed = batch.id
      engine.feed(batch)
    },

    reset: () => engine.reset(),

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
