/**
 * A projection, its life and its turn in a flush (spec/VIEWS.md, sections 8, 10, 11 and 12). The check and the chain
 * swap are lot L2c's.
 */
import { KeyedLinkIndex, KeyedState } from './by'
import { checkContext, copyContext } from './chain'
import { Raised } from './cut'
import type { Count } from './cut'
import { ProjectionInternalError } from './errors'
import { GroupState } from './group'
import type { Chain, Content, EngineOptions, Fault, FlushReport, Projection, Sink } from './index'
import { LinkIndex } from './links'
import type { Linking } from './links'
import { ListState } from './list'
import { sameContent } from './same'
import { ScalarState } from './scalar'
import type { Source } from './source'
import { stateOf } from './state'
import type { Changes, Held } from './state'

export type Entry = FlushReport['projections'][number]

/** What a projection asks of its engine. */
export interface Host {
  /** throws `reentrant` while a flush or a feed runs (ruling W3) */
  idle(): void
  /** the projection leaves its source (LC7) */
  release(projection: ProjectionImpl): void
  /** calls an observer, `trace` or `onFault`: what it throws waits for the end of the flush (FL7) */
  observe(call: () => void): void
}

/** The state of the terminal of `chain` made anew from the copy (FB3). */
function buildState(source: Source, chain: Chain, context: unknown, count: Count): Held {
  switch (chain.terminal.kind) {
    case 'list':
      return ListState.build(source, chain, context, count)
    case 'group':
      return GroupState.build(source, chain, context, count)
    default:
      return ScalarState.build(source, chain, context, count)
  }
}

/** A sink that threw: a fault that names no stage and no item (ruling T3). */
const sinkFault = (error: unknown): Raised => new Raised('sink', null, null, error)

export class ProjectionImpl implements Projection {
  state: Projection['state'] = 'unbuilt'
  /** the whole state of the terminal (RM7); `null` unless `live` */
  private kept: Held | null = null
  /** LC5: the context changed since this projection's last fold or build that succeeded */
  private contextChanged = false
  /** LK5: made by the build, dropped with the state; `null` for a chain with no link */
  private index: LinkIndex | null = null
  readonly probation = 0

  constructor(
    readonly name: string,
    readonly source: Source,
    readonly chain: Chain,
    public context: unknown,
    private readonly sink: Sink,
    private readonly options: EngineOptions | undefined,
    private readonly host: Host,
    readonly linking: Linking | null,
  ) {}

  get path(): string {
    return this.source.path
  }

  get held(): number {
    return this.kept === null ? 0 : this.kept.size
  }

  content(): Content {
    if (this.kept === null) throw new ProjectionInternalError('lifecycle', 'content of a projection that is not live')
    return this.kept.content()
  }

  setContext(context: unknown): void {
    this.host.idle()
    if (this.state === 'disposed') throw new ProjectionInternalError('lifecycle', 'setContext on a disposed projection')
    if (this.linking !== null) checkContext(context, this.linking.names)
    if (sameContent(context, this.context)) return
    this.context = copyContext(context)
    this.contextChanged = true
  }

  // lot L2c: only the refusal of FL6 is in place for `rechain` (ruling X1)
  rechain(_chain: Chain): void {
    this.host.idle()
  }

  setCheck(_rate: number): void {}
  setProbe(_fn: Parameters<Projection['setProbe']>[0]): void {}

  dispose(): void {
    this.host.idle()
    if (this.state === 'disposed') return
    this.leave('disposed')
    this.host.release(this)
  }

  /** The one way out of `live`: the state is dropped. */
  private leave(state: 'invalid' | 'lost' | 'disposed'): void {
    this.kept = null
    this.index = null
    this.state = state
  }

  /**
   * Ruling V2: the copy this projection holds the rows of was replaced, or dropped (`unloaded`). Once dropped, the
   * engine does not know either that the path holds no collection: `lost` goes too (LC6, ruling X3).
   */
  copyGone(unloaded: boolean): void {
    if (this.state === 'live' || (unloaded && this.state === 'lost')) this.leave('invalid')
  }

  /** What this projection does in a flush (FL3); `null` when it has no line in the report. */
  turn(date: unknown, faults: Fault[]): Entry | null {
    const source = this.source
    const state = this.linking === null ? source.state : this.sourcesState(this.linking)
    if (state === 'unloaded') return this.entry('wait', 0, 0)
    if (state === 'absent') {
      if (this.state === 'lost') return null
      this.leave('lost')
      return this.entry('lost', 0, 0)
    }
    const count: Count = { derived: 0, links: this.index }
    try {
      const kept = this.kept
      if (kept === null) return this.build(count, date)
      if (this.contextChanged) return this.advance('fold', kept.fold(source, this.chain, this.context, count), count, date)
      if (source.dirty.size === 0 && !source.reordered && (this.index === null || !this.index.touched())) {
        return this.entry('idle', 0, 0)
      }
      return this.advance('delta', kept.delta(source, this.chain, this.context, count), count, date)
    } catch (e) {
      if (!(e instanceof Raised)) throw e
      this.leave('invalid')
      this.report(faults, false, e.kind, e.stage, e.key, e.error, e.link, e.target)
      return this.entry('fault', count.derived, 0)
    }
  }

  /** FL3 over every source: one `unloaded` first, else one `absent`, else `present`. */
  private sourcesState({ others }: Linking): Source['state'] {
    let state = this.source.state
    for (const source of others) {
      if (source.state === 'unloaded') return 'unloaded'
      if (source.state === 'absent' && state === 'present') state = 'absent'
    }
    return state
  }

  /** A fault of this projection, to the report and to `onFault` (AT3, ruling W1). */
  report(
    faults: Fault[], internal: boolean, kind: string, stage: Fault['stage'], key: Fault['key'], error: unknown,
    link?: number, target?: string,
  ): void {
    const made: Fault = { projection: this, internal, swap: false, kind, stage, key, error }
    // AT3: no other fault has the members, not even as `undefined`
    const fault: Fault = link === undefined ? made : target === undefined ? { ...made, link } : { ...made, link, target }
    faults.push(fault)
    this.host.observe(() => this.options?.onFault?.(fault))
  }

  private entry(path: Entry['path'], derived: number, patches: number, reranked = false): Entry {
    return { projection: this, path, reranked, derived, patches }
  }

  private build(count: Count, date: unknown): Entry {
    const linking = this.linking
    if (linking !== null) {
      // FB3, LK3: judged before any element is derived
      const map = linking.sources.findIndex(s => s.isMap)
      if (map >= 0) throw new Raised('bad-link-source', 'link', null, new TypeError('a linked source is a map: only a list can be linked'), map)
      if (linking.bys === null) {
        this.index = count.links = new LinkIndex(linking, this.source)
        this.kept = buildState(this.source, this.chain, this.context, count)
      } else {
        const index = new KeyedLinkIndex(linking, this.source)
        this.index = count.links = index
        this.kept = new KeyedState(buildState(this.source, this.chain, this.context, count), index)
      }
    } else this.kept = buildState(this.source, this.chain, this.context, count)
    // RC10: a second computation comes here, between the state made and the sink
    this.state = 'live'
    const handed = stateOf(this.content())
    try {
      this.sink.assign(handed, date)
    } catch (e) {
      throw sinkFault(e)
    }
    this.contextChanged = false
    return this.entry('build', count.derived, 0)
  }

  /** What a delta path or a fold made of the state, handed out. */
  private advance(path: 'delta' | 'fold', changes: Changes, count: Count, date: unknown): Entry {
    const { cut, groups, patches } = changes
    // ruling U4: both traces when the result is whole, the cut first
    if (cut.length > 0) this.host.observe(() => this.options?.trace?.({ projection: this, at: 'cut', deltas: cut }))
    if (groups.length > 0) this.host.observe(() => this.options?.trace?.({ projection: this, at: 'group', deltas: groups }))
    if (patches.length > 0) {
      try {
        this.sink.patch(patches, date)
      } catch (e) {
        throw sinkFault(e)
      }
    }
    // RC9: the one place after the sink call of a projection that a flush changed
    if (path === 'fold') this.contextChanged = false
    // ruling W2: the order of a `list` was made again for a reordered source
    const reranked = path === 'delta' && this.source.reordered && this.chain.terminal.kind === 'list'
    return this.entry(path, count.derived, patches.length, reranked)
  }
}
