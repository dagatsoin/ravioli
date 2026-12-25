/** The wire form of a content (spec/VIEWS.md, OUT5): what `assign` receives, and what `load` accepts. */
import type { Content, State } from './index'

export function stateOf(content: Content): State {
  if (content.kind === 'scalar') return content.value
  return { $list: content.entries.map(e => ({ $id: String(e.key), value: e.row })) }
}
