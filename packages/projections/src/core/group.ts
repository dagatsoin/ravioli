/**
 * `group`, with `count` and `sum` (spec/VIEWS.md, section 7: OP-G1 to OP-G6). Per group: a number of members, one
 * accumulator per `sum` aggregate, the row it last emitted and its sort key; no list of members (OP-G2). The rows of the
 * groups are handed out as those of a list, ordered by key.
 */
import { buildCut, cutAll, cutDirty, Raised, refused } from './cut'
import type { Count, Member, Pass } from './cut'
import { orderPatches } from './diff'
import type { Chain, Content, Delta, GroupKey, Key, Patch, SortKey, Terminal } from './index'
import { compareKeys, isSortKey, place, rowPath } from './order'
import type { Moves } from './order'
import { sameContent } from './same'
import type { Source } from './source'
import type { Changes, Held } from './state'
import { ExactSum } from './sum'

type GroupTerminal = Extract<Terminal, { kind: 'group' }>

interface Group {
  readonly key: GroupKey
  members: number
  /** one per `sum` aggregate, in the order of `aggs` */
  readonly sums: readonly ExactSum[]
  /** the row last emitted; `null` before the first one */
  row: readonly number[] | null
  /** the sort key kept with the row (OP-G6) */
  k: SortKey
}

const textOf = (g: Group): string => String(g.key)
const rowOf = (g: Group): unknown => g.row

/** The row of a group as its accumulators give it (OP-G5), frozen; a total that is not finite faults (OP-S2). */
function rowNow(terminal: GroupTerminal, group: Group): readonly number[] {
  let i = 0
  return Object.freeze(terminal.aggs.map(agg => {
    if (agg.kind === 'count') return group.members
    const value = group.sums[i++].value()
    if (!Number.isFinite(value)) throw refused('not-finite', 'terminal', null, 'the total is not finite')
    return value
  }))
}

/** The `sortKey` of a group runs on a group and on no item: its faults name no key (ruling U2). */
function sortKeyOf(terminal: GroupTerminal, key: GroupKey, row: readonly number[]): SortKey {
  const sortKey = terminal.sortKey
  if (sortKey === undefined) return key
  let k: unknown
  try {
    k = sortKey(key, row)
  } catch (e) {
    throw new Raised('threw', 'terminal', null, e)
  }
  if (!isSortKey(k)) throw refused('bad-sort-key', 'terminal', null, 'a sort key is a string or a number other than NaN')
  return k
}

/** OP-G6: by sort key and `dir`, equal ones by group key ascending; without `sortKey` the sort key is the group key. */
function byKey(terminal: GroupTerminal): (a: Group, b: Group) => number {
  const dir = terminal.dir === -1 ? -1 : 1
  return (a, b) => dir * compareKeys(a.k, b.k) || compareKeys(a.key, b.key)
}

export class GroupState implements Held {
  private readonly groups = new Map<GroupKey, Group>()
  private order: Group[] = []
  /** how many of the groups have a number as their key (OP-G1) */
  private numeric = 0

  private constructor(private readonly members: Map<Key, Member>) {}

  /** The accumulators are made from the members of the cut (RM5), then every group arrives. */
  static build(source: Source, chain: Chain, context: unknown, count: Count): GroupState {
    const state = new GroupState(buildCut(source, chain, context, count))
    const terminal = chain.terminal as GroupTerminal
    const touched = new Set<Group>()
    state.members.forEach(m => state.gain(terminal, m, touched))
    place(state.order, state.settle(terminal, touched, [], []), byKey(terminal), textOf, rowOf, [])
    return state
  }

  get size(): number {
    return this.members.size
  }

  content(): Content {
    return { kind: 'list', entries: this.order.map(g => ({ key: g.key, row: g.row })) }
  }

  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    const terminal = chain.terminal as GroupTerminal
    const { cut, groups, patches, moves } = this.change(cutDirty, source, terminal, chain, context, count)
    place(this.order, moves, byKey(terminal), textOf, rowOf, patches)
    return { cut, groups, patches }
  }

  /** The same groups moved by the pass over the copy, then the order made again by one sort (OUT3, 5). */
  fold(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    const terminal = chain.terminal as GroupTerminal
    const { cut, groups, patches, moves: { out, into } } = this.change(cutAll, source, terminal, chain, context, count)
    const before = this.order
    const after = before.filter(g => g.members > 0)
    const arrived = new Set<Group>()
    for (const g of into) {
      if (out.has(g)) continue
      arrived.add(g)
      after.push(g)
    }
    this.order = after.sort(byKey(terminal))
    orderPatches(before, after, g => g.members === 0, g => arrived.has(g), textOf, rowOf, patches)
    return { cut, groups, patches }
  }

  /** The cut and the accumulators brought up to date by `pass`; the order is left to the caller. */
  private change(
    pass: Pass, source: Source, terminal: GroupTerminal, chain: Chain, context: unknown, count: Count,
  ) {
    const cut: Delta<unknown>[] = []
    const groups: Delta<unknown>[] = []
    const patches: Patch[] = []
    const touched = new Set<Group>()
    pass(source, chain, context, this.members, count, cut, (held, next, changed) => {
      if (!changed) return
      // OP-G3: the old side first, from what the cut holds
      if (held !== undefined) this.lose(held, touched)
      if (next !== null) this.gain(terminal, next, touched)
    })
    const moves = this.settle(terminal, touched, groups, patches)
    return { cut, groups, patches, moves }
  }

  private gain(terminal: GroupTerminal, member: Member, touched: Set<Group>): void {
    const key = member.k!
    let group = this.groups.get(key)
    if (group === undefined) {
      const sums: ExactSum[] = []
      for (const agg of terminal.aggs) if (agg.kind === 'sum') sums.push(new ExactSum())
      group = { key, members: 0, sums, row: null, k: key }
      this.groups.set(key, group)
      if (typeof key === 'number') this.numeric++
    }
    group.members++
    const c = member.c
    if (c !== undefined) for (let i = 0; i < c.length; i++) group.sums[i].add(c[i])
    touched.add(group)
  }

  private lose(member: Member, touched: Set<Group>): void {
    const group = this.groups.get(member.k!)!
    group.members--
    const c = member.c
    if (c !== undefined) for (let i = 0; i < c.length; i++) group.sums[i].add(-c[i])
    touched.add(group)
  }

  /**
   * Once every delta of the flush is in (OP-G4): at most one delta per touched group, its `remove` or its `replace`,
   * and what the order has to take out and put in.
   */
  private settle(terminal: GroupTerminal, touched: Set<Group>, deltas: Delta<unknown>[], patches: Patch[]): Moves<Group> {
    const out = new Set<Group>()
    const into: Group[] = []
    touched.forEach(group => {
      if (group.members > 0) return
      this.groups.delete(group.key)
      if (typeof group.key === 'number') this.numeric--
      if (group.row === null) return
      out.add(group)
      deltas.push({ key: group.key, old: group.row, cur: null })
      patches.push({ op: 'remove', path: rowPath(textOf(group)) })
    })
    if (this.numeric > 0 && this.numeric < this.groups.size) {
      throw refused('bad-group-key', 'terminal', null, 'the group keys are all numbers or all strings')
    }
    touched.forEach(group => {
      if (group.members === 0) return
      const row = rowNow(terminal, group)
      const old = group.row
      if (old !== null && sameContent(old, row)) return
      const k = sortKeyOf(terminal, group.key, row)
      deltas.push({ key: group.key, old, cur: row })
      if (old === null) into.push(group)
      else {
        patches.push({ op: 'replace', path: rowPath(textOf(group)), value: row })
        if (compareKeys(group.k, k) !== 0) {
          out.add(group)
          into.push(group)
        }
      }
      group.row = row
      group.k = k
    })
    return { out, into }
  }
}
