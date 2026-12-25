/**
 * The container adapter (spec/VIEWS.md, section 15, AD1 to AD4), as an INERT STUB (section 19): it reads nothing of
 * the container and changes nothing. Lot L2b replaces it.
 */
import type { Batch, Hydration } from '@warfog/crafter'
import { createEngine } from '../core'
import type { Chain, Content, Divergence, Engine, EngineOptions, FlushReport, Projection, Sink } from '../core'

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

export function attachContainer(_container: ContainerSurface, options?: EngineOptions): ContainerFeed {
  const engine = createEngine(options)
  return {
    engine,
    fullThreshold: engine.fullThreshold,
    define: (_collection, chain, sink, context, name) => engine.define('', chain, sink, context, name),
    feed: () => undefined,
    reset: () => undefined,
    flush: () => ({ projections: [], faults: [], stale: [] }),
    recompute: projection => engine.recompute(projection),
    verify: () => null,
  }
}
