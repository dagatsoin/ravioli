/** What a terminal keeps between two flushes, and the wire form of a content (spec/VIEWS.md, OUT5). */
import type { Count } from './cut'
import type { Chain, Content, Delta, Patch, State } from './index'
import type { Source } from './source'

/** What a delta path or a fold gives, whole before anything of it leaves (AT1). */
export interface Changes {
  /** the deltas that leave the cut */
  readonly cut: ReadonlyArray<Delta<unknown>>
  /** those that leave the `group` operator */
  readonly groups: ReadonlyArray<Delta<unknown>>
  readonly patches: readonly Patch[]
}

/** The state of a terminal, one object (RM7), which reads as a content (RM6). */
export interface Held {
  /** the members of the cut */
  readonly size: number
  content(): Content
  /** the delta path over the dirty keys of `source`; written in place, dropped on a fault (AT3) */
  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes
  /** the fold, one pass over the copy (FB1); written in place too */
  fold(source: Source, chain: Chain, context: unknown, count: Count): Changes
}

/** What `assign` receives, and what `load` accepts. */
export function stateOf(content: Content): State {
  if (content.kind === 'scalar') return content.value
  return { $list: content.entries.map(e => ({ $id: String(e.key), value: e.row })) }
}
