/**
 * The `list` terminal (spec/VIEWS.md, section 7: OP-L1 to OP-L6): the members of the cut in one order, made at the
 * build (FB3) and kept on the delta path, with what a list hands out there (OUT2, OUT3). The state of a list is one
 * object (RM7).
 */
import { buildCut, cutDirty } from './cut'
import type { Count, Member } from './cut'
import type { Chain, Content, Delta, Key, Patch, Terminal } from './index'
import { compareKeys, place, rowPath } from './order'
import type { Source } from './source'
import type { Changes, Held } from './state'

type ListTerminal = Extract<Terminal, { kind: 'list' }>

const keyOf = (m: Member): string => m.key
const rowOf = (m: Member): unknown => m.x

/** `dir * compareKeys`: equal sort keys answer 0 whatever `dir`, and are then read in source order (OP-L2). */
function byKey(terminal: ListTerminal): (a: Member, b: Member) => number {
  const dir = terminal.dir === -1 ? -1 : 1
  return (a, b) => dir * compareKeys(a.k!, b.k!)
}

export class ListState implements Held {
  private constructor(private readonly members: Map<Key, Member>, private readonly order: Member[]) {}

  /** The head over the slots fills the cut, then the order is made (OP-L6). */
  static build(source: Source, chain: Chain, context: unknown, count: Count): ListState {
    const members = buildCut(source, chain, context, count)
    const order = Array.from(members.values())
    const terminal = chain.terminal as ListTerminal
    // the sort is stable and the members are in source order, so no position is asked
    if (terminal.sortKey !== undefined) order.sort(byKey(terminal))
    return new ListState(members, order)
  }

  get size(): number {
    return this.members.size
  }

  content(): Content {
    return { kind: 'list', entries: this.order.map(m => ({ key: m.key, row: m.x })) }
  }

  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    const terminal = chain.terminal as ListTerminal
    const cut: Delta<unknown>[] = []
    const patches: Patch[] = []
    const out = new Set<Member>()
    const into: Member[] = []

    cutDirty(source, chain, context, this.members, count, cut, (held, next, changed, moved) => {
      if (held === undefined) {
        into.push(next!)
        return
      }
      if (next === null) {
        out.add(held)
        patches.push({ op: 'remove', path: rowPath(held.key) })
        return
      }
      // OP-L4: a member whose rank is dirty, or whose sort key changed, is re-placed
      let replace = moved
      if (changed) {
        patches.push({ op: 'replace', path: rowPath(held.key), value: next.x })
        if (terminal.sortKey !== undefined && compareKeys(held.k!, next.k!) !== 0) replace = true
      }
      if (replace) {
        out.add(held)
        into.push(held)
      }
    })

    const inSource = (a: Member, b: Member): number => source.rank(a.slot) - source.rank(b.slot)
    let compare = inSource
    if (terminal.sortKey !== undefined) {
      const keys = byKey(terminal)
      compare = (a, b) => keys(a, b) || inSource(a, b)
    }
    place(this.order, { out, into }, compare, keyOf, rowOf, patches)
    return { cut, groups: [], patches }
  }
}
