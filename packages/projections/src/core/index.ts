/**
 * The internal surface of the engine (spec/VIEWS.md, section 3). Nothing here imports anything outside core/ (AR1).
 *
 * Written by lot L2a: the equality, `wireAt`, and the copy of the sources. Lot L2b1: one `list` projection, built and
 * kept by deltas (`define`, `flush`, `recompute`, `stateOf`). What the later lots owe is still the INERT STUB of section
 * 19: it changes nothing, throws nothing and answers an empty value of its type.
 */
import { checkChain, copyContext } from './chain'
import { ProjectionInternalError } from './errors'
import { feedSources } from './feed'
import { ProjectionImpl } from './projection'
import type { Entry } from './projection'
import { recomputeList } from './recompute'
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

  return {
    fullThreshold: Infinity,

    define(path, chain, sink, context, name) {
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
      const projection = new ProjectionImpl(name ?? '', source, chain, held, sink, options)
      readers.get(source)!.push(projection)
      return projection
    },

    load(path, wire) {
      // the path is judged first: there is no source to judge a wire for (SR3)
      const source = sources.get(path)
      if (source === undefined) throw new ProjectionInternalError('lifecycle', `no projection reads "${path}"`)
      if (wire === null) return source.absent()
      const collection = readCollection(wire)
      if (collection === undefined) throw new ProjectionInternalError('bad-source', 'the wire is no collection that can be copied')
      source.install(collection, wire)
    },

    feed: batch => feedSources(walked, batch, options?.resolve),

    reset() {
      for (const source of walked) source.unload()
    },

    flush(date) {
      const projections: Entry[] = []
      const faults: Fault[] = []
      // FL2: sources in the order first read, projections in the order defined
      readers.forEach((defined, source) => {
        for (const projection of defined) {
          const entry = projection.turn(date, faults)
          if (entry !== null) projections.push(entry)
        }
        source.clearDirty()
      })
      return { projections, faults, stale: [] }
    },

    recompute(projection, chain) {
      const { source, context, chain: own } = projection as ProjectionImpl
      if (source.state !== 'present') throw new ProjectionInternalError('lifecycle', 'the source is not present')
      const ran = chain ?? own
      // the other terminals are lot L2b2's
      return ran.terminal.kind === 'list' ? recomputeList(source, ran, context) : { kind: 'list', entries: [] }
    },

    verify: () => null,
    sourceState: path => sources.get(path)?.state,
    sourceWire: path => sources.get(path)?.wire(),
  }
}
