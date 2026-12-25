/**
 * The internal surface of the engine (spec/VIEWS.md, section 3). Nothing here imports anything outside core/ (AR1).
 *
 * Written by lot L2a: the equality, `wireAt`, and the copy of the sources (`define` as far as it registers a source,
 * `load`, `feed`, `reset`, `sourceState`, `sourceWire`). The rest is still the INERT STUB of section 19: it changes
 * nothing, throws nothing and answers an empty value of its type, until lots L2b and L2c.
 */
import { ProjectionInternalError } from './errors'
import { feedSources } from './feed'
import { readCollection, Source } from './source'

export { sameContent } from './same'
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

const noContent = (): Content => ({ kind: 'list', entries: [] })

/** A projection as L2a knows it: registered on its source, `unbuilt`. The rest is inert (L2b, L2c). */
const unbuiltProjection = (path: string, chain: Chain, name: string): Projection => ({
  name,
  path,
  state: 'unbuilt',
  held: 0,
  chain,
  setContext: () => undefined,
  rechain: () => undefined,
  probation: 0,
  setCheck: () => undefined,
  setProbe: () => undefined,
  content: noContent,
  dispose: () => undefined,
})

export function createEngine(options?: EngineOptions): Engine {
  /** by path, in the order first read (FL2) */
  const sources = new Map<string, Source>()
  /** the same sources as an array, made again when one is added: a batch walks it as it is */
  let walked: readonly Source[] = []

  return {
    fullThreshold: 0,

    define(path, chain, _sink, _context, name) {
      if (typeof path !== 'string' || (path !== '' && path[0] !== '/')) {
        throw new ProjectionInternalError('bad-source', 'the path is not a JSON Pointer')
      }
      if (!sources.has(path)) {
        sources.set(path, new Source(path))
        walked = Array.from(sources.values())
      }
      return unbuiltProjection(path, chain, name ?? '')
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

    flush: () => ({ projections: [], faults: [], stale: [] }),
    recompute: noContent,
    verify: () => null,
    sourceState: path => sources.get(path)?.state,
    sourceWire: path => sources.get(path)?.wire(),
  }
}

export function stateOf(_content: Content): State {
  return { $list: [] }
}
