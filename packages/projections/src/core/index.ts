/**
 * The internal surface of the engine (spec/VIEWS.md, section 3). Nothing here imports anything outside core/ (AR1).
 *
 * Written by lot L2a: the equality, `wireAt`, and the copy of the sources. Lots L2b1 to L2b3: the projections (`list`,
 * `count`, `sum`, `group`), built, kept by deltas, folded and re-ranked, and their life (`define`, `flush`, `setContext`,
 * `dispose`, `recompute`, `stateOf`). What lot L2c owes (`rechain`, `verify`, `setCheck`, `setProbe`) is still the INERT
 * STUB of section 19: it changes nothing and answers an empty value of its type; `rechain` and `verify` only refuse to
 * be called while a flush or a feed runs (FL6).
 */
import { checkChain, copyContext } from './chain'
import { ProjectionInternalError } from './errors'
import { feedSources } from './feed'
import { ProjectionImpl } from './projection'
import type { Entry, Host } from './projection'
import { recomputeContent } from './recompute'
import { readCollection, Source } from './source'

export { sameContent } from './same'
export { stateOf } from './state'
export { wireAt } from './wire'
export { ProjectionInternalError } from './errors'

export type Patch =
  | { readonly op: 'add'; readonly path: string; readonly value: unknown; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'remove'; readonly path: string }
  | { readonly op: 'replace'; readonly path: string; readonly value: unknown }
  | { readonly op: 'move'; readonly from: string; readonly path: string; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'reorder'; readonly path: string; readonly order: readonly string[] }
export interface FeedBatch { readonly patches: readonly Patch[] }

export type Key = string
export type SortKey = number | string
export type GroupKey = number | string

export interface Delta<R> { readonly key: Key | GroupKey; readonly old: R | null; readonly cur: R | null }

export type Stage =
  | { readonly kind: 'keep'; readonly fn: (input: any, context: any) => unknown; readonly name?: string }
  | { readonly kind: 'shape'; readonly fn: (input: any, context: any) => unknown; readonly name?: string }
export type Agg = { readonly kind: 'count' } | { readonly kind: 'sum'; readonly of: (x: any) => number }
export type Terminal =
  | { readonly kind: 'list'; readonly sortKey?: (row: any) => SortKey; readonly dir?: 1 | -1; readonly name?: string }
  | { readonly kind: 'count'; readonly name?: string }
  | { readonly kind: 'sum'; readonly of: (x: any) => number; readonly name?: string }
  | {
      readonly kind: 'group'; readonly by: (x: any) => GroupKey; readonly aggs: readonly Agg[]
      readonly sortKey?: (key: GroupKey, values: readonly number[]) => SortKey; readonly dir?: 1 | -1; readonly name?: string
    }
export interface Chain { readonly head: readonly Stage[]; readonly terminal: Terminal }

export type Content =
  | { readonly kind: 'list'; readonly entries: ReadonlyArray<{ readonly key: Key | GroupKey; readonly row: unknown }> }
  | { readonly kind: 'scalar'; readonly value: number }
export type State =
  | { readonly $list: ReadonlyArray<{ readonly $id: string; readonly value: unknown }> }
  | number
export interface Sink {
  assign(state: State, date?: unknown): void
  patch(patches: readonly Patch[], date?: unknown): void
}

export interface Fault {
  readonly projection: Projection
  readonly internal: boolean
  readonly swap: boolean
  readonly kind: string
  readonly stage: number | 'terminal' | null
  readonly key: Key | null
  readonly error: unknown
}
export type FlushPath = 'idle' | 'delta' | 'fold' | 'build' | 'swap' | 'fault' | 'lost' | 'wait'
export interface FlushReport {
  readonly projections: ReadonlyArray<{
    readonly projection: Projection
    readonly path: FlushPath
    readonly reranked: boolean
    readonly derived: number
    readonly patches: number
  }>
  readonly faults: readonly Fault[]
  readonly stale: readonly string[]
}
export interface Trace { readonly projection: Projection; readonly at: 'cut' | 'group'; readonly deltas: ReadonlyArray<Delta<unknown>> }
export interface ProbeEntry {
  readonly path: FlushPath
  readonly cause: 'first' | 'load' | 'reset' | 'fault' | 'diverged' | 'back' | null
  readonly reranked: boolean
  readonly derived: number
  readonly patches: number
  readonly check: { readonly ran: boolean; readonly ms: number | null; readonly diverged: boolean } | null
  readonly stages: null
}

export interface Divergence { readonly expected: Content; readonly obtained: Content }

export interface EngineOptions {
  onFault?: (fault: Fault) => void
  trace?: (t: Trace) => void
  resolve?: (path: string) => unknown
  check?: number
  probation?: number
  onDivergence?: (projection: Projection, divergence: Divergence) => void
}
export interface Engine {
  readonly fullThreshold: number
  define(path: string, chain: Chain, sink: Sink, context?: unknown, name?: string): Projection
  load(path: string, wire: unknown): void
  feed(batch: FeedBatch): void
  reset(): void
  flush(date?: unknown): FlushReport
  recompute(projection: Projection, chain?: Chain): Content
  verify(projection: Projection, chain?: Chain): Divergence | null
  sourceState(path: string): 'unloaded' | 'present' | 'absent' | undefined
  sourceWire(path: string): unknown
}
export interface Projection {
  readonly name: string
  readonly path: string
  readonly state: 'unbuilt' | 'live' | 'invalid' | 'lost' | 'disposed'
  readonly held: number
  readonly chain: Chain
  setContext(context: unknown): void
  rechain(chain: Chain): void
  readonly probation: number
  setCheck(rate: number): void
  setProbe(fn: ((entry: ProbeEntry, ms: number) => void) | null): void
  content(): Content
  dispose(): void
}

export function createEngine(options?: EngineOptions): Engine {
  /** by path, in the order first read (FL2) */
  const sources = new Map<string, Source>()
  /** the same sources as an array, made again when one is added: a batch walks it as it is */
  let walked: readonly Source[] = []
  /** the projections of each source, in the order they were defined */
  const readers = new Map<Source, ProjectionImpl[]>()
  /** by path, how many projections were ever defined on it: the rank of a derived name (RP4) */
  const ranks = new Map<string, number>()
  /** a flush or a feed runs: a developer function, a sink or a resolver may be the caller */
  let running = false
  /** FL7: the first value an observer threw in the flush that runs */
  let observed: { readonly value: unknown } | null = null

  const host: Host = {
    observe(call) {
      try {
        call()
      } catch (value) {
        if (observed === null) observed = { value }
      }
    },
    idle() {
      if (running) throw new ProjectionInternalError('reentrant', 'a call while a flush or a feed runs')
    },
    release(projection) {
      const { source } = projection
      const defined = readers.get(source)!
      defined.splice(defined.indexOf(projection), 1)
      if (defined.length > 0) return
      // a source that nothing reads goes with its copy (LC7)
      source.unload()
      readers.delete(source)
      sources.delete(source.path)
      walked = Array.from(sources.values())
    },
  }

  /** Ruling V2: what `load`, `feed` and `reset` installed or dropped is told to the projections before they return. */
  function tellCopies(): void {
    readers.forEach((defined, source) => {
      if (!source.replaced) return
      source.replaced = false
      for (const projection of defined) projection.copyGone(source.state === 'unloaded')
    })
  }

  return {
    fullThreshold: Infinity,

    define(path, chain, sink, context, name) {
      host.idle()
      // the path is judged first, then the chain; a define that throws registers nothing (LC2)
      if (typeof path !== 'string' || (path !== '' && path[0] !== '/')) {
        throw new ProjectionInternalError('bad-source', 'the path is not a JSON Pointer')
      }
      checkChain(chain)
      const held = copyContext(context)
      let source = sources.get(path)
      if (source === undefined) {
        source = new Source(path)
        sources.set(path, source)
        walked = Array.from(sources.values())
        readers.set(source, [])
      }
      const rank = ranks.get(path) ?? 0
      ranks.set(path, rank + 1)
      const projection = new ProjectionImpl(name ?? `${path}#${rank}`, source, chain, held, sink, options, host)
      readers.get(source)!.push(projection)
      return projection
    },

    load(path, wire) {
      host.idle()
      // the path is judged first: there is no source to judge a wire for (SR3)
      const source = sources.get(path)
      if (source === undefined) throw new ProjectionInternalError('lifecycle', `no projection reads "${path}"`)
      if (wire === null) return source.absent()
      const collection = readCollection(wire)
      if (collection === undefined) throw new ProjectionInternalError('bad-source', 'the wire is no collection that can be copied')
      source.install(collection, wire)
      tellCopies()
    },

    feed(batch) {
      host.idle()
      running = true
      try {
        feedSources(walked, batch, options?.resolve)
      } finally {
        running = false
        tellCopies()
      }
    },

    reset() {
      host.idle()
      for (const source of walked) source.unload()
      tellCopies()
    },

    flush(date) {
      host.idle()
      const projections: Entry[] = []
      const faults: Fault[] = []
      const stale: string[] = []
      running = true
      observed = null
      try {
        // FL2: sources in the order first read, projections in the order defined
        readers.forEach((defined, source) => {
          const failure = source.failure
          source.failure = null
          for (const projection of defined) {
            // ruling W1: told whatever its state; its line says what it does now
            if (failure !== null) projection.report(faults, true, failure.kind, null, null, failure.error)
            const entry = projection.turn(date, faults)
            if (entry !== null) projections.push(entry)
          }
          source.clearDirty()
          if (source.state === 'unloaded') stale.push(source.path)
        })
      } finally {
        running = false
      }
      // FL7: thrown once the flush is over, in place of the report
      const thrown = observed as { readonly value: unknown } | null
      observed = null
      if (thrown !== null) throw thrown.value
      return { projections, faults, stale }
    },

    recompute(projection, chain) {
      const { state, source, context, chain: own } = projection as ProjectionImpl
      if (state === 'disposed') throw new ProjectionInternalError('lifecycle', 'recompute of a disposed projection')
      if (source.state !== 'present') throw new ProjectionInternalError('lifecycle', 'the source is not present')
      return recomputeContent(source, chain ?? own, context)
    },

    // lot L2c: only the refusal of FL6 is in place (ruling X1)
    verify() {
      host.idle()
      return null
    },

    sourceState: path => sources.get(path)?.state,
    sourceWire: path => sources.get(path)?.wire(),
  }
}
