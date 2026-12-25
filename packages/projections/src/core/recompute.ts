/**
 * The stateless recomputation of a list (spec/VIEWS.md, section 14, RC1 to RC4), written as a developer would write
 * it, apart from the engine's operators: with them it shares the copy of the source and the order of the sort keys.
 */
import type { Chain, Content, Terminal } from './index'
import { itemValue } from './item'
import { compareKeys, isSortKey } from './order'
import type { Source } from './source'

export function recomputeList(source: Source, chain: Chain, context: unknown): Content {
  const { sortKey, dir } = chain.terminal as Extract<Terminal, { kind: 'list' }>
  const members: Array<{ key: string; row: unknown; k: number | string }> = []
  for (let s = source.first; s !== null; s = s.next) {
    let x: unknown = itemValue(s.wire)
    let kept = true
    for (const stage of chain.head) {
      const fn = stage.fn
      const out = fn(x, context)
      if (stage.kind === 'keep') {
        if (!out) {
          kept = false
          break
        }
      } else {
        if (out === null || out === undefined) throw new TypeError('a shape gives a row, never null nor undefined')
        x = out
      }
    }
    if (!kept) continue
    const k = sortKey === undefined ? 0 : sortKey(x)
    if (!isSortKey(k)) throw new TypeError('a sort key is a string or a number other than NaN')
    members.push({ key: source.isMap ? (s.wire as { $id: string }).$id : s.id, row: x, k })
  }
  const sign = dir === -1 ? -1 : 1
  if (sortKey !== undefined) members.sort((a, b) => sign * compareKeys(a.k, b.k))
  return { kind: 'list', entries: members.map(({ key, row }) => ({ key, row })) }
}
