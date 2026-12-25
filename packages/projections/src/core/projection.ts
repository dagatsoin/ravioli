/**
 * A projection and its turn in a flush (spec/VIEWS.md, sections 8, 10 and 12), as far as lot L2b2: the build, the
 * delta path and the idle row of FL3. `wait`, `lost`, the context and the life beyond a fault are lot L2b3's, the check
 * and the chain swap L2c's.
 */
import { Raised } from './cut'
import type { Count } from './cut'
import { ProjectionInternalError } from './errors'
import { GroupState } from './group'
import type { Chain, Content, EngineOptions, Fault, FlushReport, Projection, Sink } from './index'
import { ListState } from './list'
import { ScalarState } from './scalar'
import type { Source } from './source'
import { stateOf } from './state'
import type { Held } from './state'

export type Entry = FlushReport['projections'][number]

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
  readonly probation = 0

  constructor(
    readonly name: string,
    readonly source: Source,
    readonly chain: Chain,
    readonly context: unknown,
    private readonly sink: Sink,
    private readonly options: EngineOptions | undefined,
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

  // lots L2b3 and L2c
  setContext(_context: unknown): void {}
  rechain(_chain: Chain): void {}
  setCheck(_rate: number): void {}
  setProbe(_fn: Parameters<Projection['setProbe']>[0]): void {}
  dispose(): void {}

  /** What this projection does in a flush; `null` when it has no line in the report. */
  turn(date: unknown, faults: Fault[]): Entry | null {
    const source = this.source
    if (source.state !== 'present') return null
    const count: Count = { derived: 0 }
    try {
      if (this.kept === null) return this.build(count, date)
      if (source.dirty.size === 0 && !source.reordered) return this.entry('idle', 0, 0)
      return this.delta(this.kept, count, date)
    } catch (e) {
      if (!(e instanceof Raised)) throw e
      return this.fault(e, count, faults)
    }
  }

  private entry(path: Entry['path'], derived: number, patches: number): Entry {
    return { projection: this, path, reranked: false, derived, patches }
  }

  private build(count: Count, date: unknown): Entry {
    const made = buildState(this.source, this.chain, this.context, count)
    // RC10: a second computation comes here, between the state made and the sink
    this.kept = made
    this.state = 'live'
    const handed = stateOf(this.content())
    try {
      this.sink.assign(handed, date)
    } catch (e) {
      throw sinkFault(e)
    }
    return this.entry('build', count.derived, 0)
  }

  private delta(kept: Held, count: Count, date: unknown): Entry {
    const { cut, groups, patches } = kept.delta(this.source, this.chain, this.context, count)
    // ruling U4: both traces when the result is whole, the cut first
    if (cut.length > 0) this.options?.trace?.({ projection: this, at: 'cut', deltas: cut })
    if (groups.length > 0) this.options?.trace?.({ projection: this, at: 'group', deltas: groups })
    if (patches.length > 0) {
      try {
        this.sink.patch(patches, date)
      } catch (e) {
        throw sinkFault(e)
      }
    }
    // RC9: the one place after the sink call of a projection that a flush changed
    return this.entry('delta', count.derived, patches.length)
  }

  /** AT3: the state is dropped, the fault is reported once. */
  private fault(raised: Raised, count: Count, faults: Fault[]): Entry {
    this.kept = null
    this.state = 'invalid'
    const fault: Fault = {
      projection: this,
      internal: false,
      swap: false,
      kind: raised.kind,
      stage: raised.stage,
      key: raised.key,
      error: raised.error,
    }
    faults.push(fault)
    this.options?.onFault?.(fault)
    return this.entry('fault', count.derived, 0)
  }
}
