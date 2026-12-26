/**
 * The `list` terminal (spec/VIEWS.md, section 7: OP-L1 to OP-L6): the members of the cut in one order, made at the
 * build (FB3) and kept on the delta path, with what a list hands out there (OUT2, OUT3); the fold and the re-rank make
 * the order again (FB1, FB2). The state of a list is one object (RM7).
 */
import { buildCut, cutAll, cutDirty, inSourceOrder } from './cut'
import type { Count, Member, Pass, Visit } from './cut'
import { orderPatches } from './diff'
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

/** The members, given in source order, put in the order of the list: the sort is stable, so no position is asked. */
function sorted(terminal: ListTerminal, inSource: Member[]): Member[] {
  if (terminal.sortKey !== undefined) inSource.sort(byKey(terminal))
  return inSource
}

/**
 * What a pass fills when the whole order is made again after it; `met` is `null` on the re-rank. At a fold it is `[]`,
 * not `null`, even when the pass meets no member: the pass visits every member it keeps, in source order, so what it
 * fills is the order to sort, while `null` asks `remake` for a walk of the source.
 */
interface Remade {
  readonly patches: Patch[]
  readonly left: Set<Member>
  readonly arrived: Set<Member>
  readonly met: Member[] | null
}

const remade: Visit<Remade> = (into, held, next, changed) => {
  if (next === null) {
    into.left.add(held!)
    into.patches.push({ op: 'remove', path: rowPath(held!.key) })
    return
  }
  if (held === undefined) into.arrived.add(next)
  else if (changed) into.patches.push({ op: 'replace', path: rowPath(held.key), value: next.x })
  if (into.met !== null) into.met.push(held ?? next)
}

/** What the delta path fills: the patches of the rows, and who is taken out of the order and put in. */
interface Placed {
  readonly terminal: ListTerminal
  readonly patches: Patch[]
  readonly out: Set<Member>
  readonly into: Member[]
}

const placed: Visit<Placed> = (placing, held, next, changed, moved) => {
  if (held === undefined) {
    placing.into.push(next!)
    return
  }
  if (next === null) {
    placing.out.add(held)
    placing.patches.push({ op: 'remove', path: rowPath(held.key) })
    return
  }
  // OP-L4: a member whose rank is dirty, or whose sort key changed, is re-placed
  let replace = moved
  if (changed) {
    placing.patches.push({ op: 'replace', path: rowPath(held.key), value: next.x })
    if (placing.terminal.sortKey !== undefined && compareKeys(held.k!, next.k!) !== 0) replace = true
  }
  if (replace) {
    placing.out.add(held)
    placing.into.push(held)
  }
}

export class ListState implements Held {
  private constructor(private readonly members: Map<Key, Member>, private order: Member[]) {}

  /** The head over the slots fills the cut, then the order is made (OP-L6). */
  static build(source: Source, chain: Chain, context: unknown, count: Count): ListState {
    const members = buildCut(source, chain, context, count)
    return new ListState(members, sorted(chain.terminal as ListTerminal, Array.from(members.values())))
  }

  get size(): number {
    return this.members.size
  }

  content(): Content {
    return { kind: 'list', entries: this.order.map(m => ({ key: m.key, row: m.x })) }
  }

  fold(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    // the pass meets the members in source order: the new order is filled as it goes (OP-L6)
    return this.remake(cutAll, source, chain, context, count, [])
  }

  /**
   * The cut brought up to date by `pass` and the whole order made again, from the members in source order: those the
   * pass visits, with which `met` is filled, or with no `met` those a walk of the source finds once the pass is over.
   */
  private remake(pass: Pass, source: Source, chain: Chain, context: unknown, count: Count, met: Member[] | null): Changes {
    const cut: Delta<unknown>[] = []
    const patches: Patch[] = []
    const left = new Set<Member>()
    const arrived = new Set<Member>()
    pass(source, chain, context, this.members, count, cut, remade, { patches, left, arrived, met })
    const before = this.order
    this.order = sorted(chain.terminal as ListTerminal, met ?? inSourceOrder(source, this.members))
    orderPatches(before, this.order, m => left.has(m), m => arrived.has(m), keyOf, rowOf, patches)
    return { cut, groups: [], patches }
  }

  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    // the re-rank (FB2): the dirty keys as here, then the order of the whole projection
    if (source.reordered) return this.remake(cutDirty, source, chain, context, count, null)
    const terminal = chain.terminal as ListTerminal
    const cut: Delta<unknown>[] = []
    const patches: Patch[] = []
    const out = new Set<Member>()
    const into: Member[] = []

    cutDirty(source, chain, context, this.members, count, cut, placed, { terminal, patches, out, into })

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
