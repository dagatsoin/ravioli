/**
 * `group`, with `count` and `sum` (spec/VIEWS.md, section 7: OP-G1 to OP-G6). Per group: a number of members, one
 * accumulator per `sum` aggregate, the row it last emitted and its sort key; no list of members (OP-G2). The rows of the
 * groups are handed out as those of a list, ordered by key.
 */
import { buildCut, cutAll, cutDirty, Raised, refused } from './cut'
import type { Count, Member, Pass, Visit } from './cut'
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
  /** changes kind, never name (ruling Z1) */
  key: GroupKey
  members: number
  /** one per `sum` aggregate, in the order of `aggs` */
  sums: readonly ExactSum[]
  /** the row last emitted; `null` before the first one */
  row: readonly number[] | null
  /** the sort key kept with the row (OP-G6) */
  k: SortKey
}

/** What the order has to take out and put in, and the groups that changed kind (ruling Z1). */
interface Regroup extends Moves<Group> {
  readonly renamed: Set<Group>
}

const textOf = (g: Group): string => String(g.key)
const rowOf = (g: Group): unknown => g.row
const emptied = (g: Group): boolean => g.members === 0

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
    if (moves.renamed.size > 0) this.turned(terminal, moves)
    place(this.order, moves, byKey(terminal), textOf, rowOf, patches)
    return { cut, groups, patches }
  }

  /**
   * After a change of kind on the delta path: the groups that stay are all renamed ones, the others of the old kind
   * having left (OP-G1). Numbers and texts do not sort alike (OP-L3): if they no longer read in order, each is re-placed.
   */
  private turned(terminal: GroupTerminal, { out, into, renamed }: Regroup): void {
    const compare = byKey(terminal)
    const staying = this.order.filter(g => renamed.has(g))
    if (!staying.some((g, i) => i > 0 && compare(staying[i - 1], g) > 0)) return
    for (const g of staying) {
      out.add(g)
      into.push(g)
    }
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
    orderPatches(before, after, emptied, g => arrived.has(g), textOf, rowOf, patches)
    return { cut, groups, patches }
  }

  /** A member that changed leaves its group and joins one; made once for every state and every pass. */
  private static readonly regroup: Visit<{ state: GroupState; terminal: GroupTerminal; touched: Set<Group> }> = (
    into, held, next, changed,
  ) => {
    if (!changed) return
    // OP-G3: the old side first, from what the cut holds
    if (held !== undefined) into.state.lose(held, into.touched)
    if (next !== null) into.state.gain(into.terminal, next, into.touched)
  }

  /** The cut and the accumulators brought up to date by `pass`; the order is left to the caller. */
  private change(
    pass: Pass, source: Source, terminal: GroupTerminal, chain: Chain, context: unknown, count: Count,
  ) {
    const cut: Delta<unknown>[] = []
    const groups: Delta<unknown>[] = []
    const patches: Patch[] = []
    const touched = new Set<Group>()
    pass(source, chain, context, this.members, count, cut, GroupState.regroup, { state: this, terminal, touched })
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

  /** The present group whose key is written as `key` is, in the other kind. */
  private twin(key: GroupKey): Group | undefined {
    if (typeof key === 'number') return this.groups.get(String(key))
    const n = Number(key)
    return String(n) === key ? this.groups.get(n) : undefined
  }

  /**
   * A group that empties and one that fills under the same name are one member that stays (ruling Z1): the object
   * that left, which the order holds, takes the key, the members and the sums of the one that arrives.
   */
  private rename(touched: Set<Group>): Set<Group> {
    const renamed = new Set<Group>()
    touched.forEach(group => {
      if (group.row !== null || group.members === 0) return
      const left = this.twin(group.key)
      if (left === undefined || left.members > 0 || left.row === null) return
      this.groups.delete(left.key)
      if (typeof left.key === 'number') this.numeric--
      left.key = group.key
      left.members = group.members
      left.sums = group.sums
      this.groups.set(left.key, left)
      touched.delete(group)
      renamed.add(left)
    })
    return renamed
  }

  /**
   * Once every delta of the flush is in (OP-G4): at most one delta per touched group, its `remove` or its `replace`,
   * and what the order has to take out and put in.
   */
  private settle(terminal: GroupTerminal, touched: Set<Group>, deltas: Delta<unknown>[], patches: Patch[]): Regroup {
    const renamed = this.rename(touched)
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
      const same = old !== null && sameContent(old, row)
      // a renamed group has another key to give to `sortKey`, whether a row leaves or not (ruling Z1)
      const rekeyed = renamed.has(group)
      if (same && !rekeyed) return
      const k = sortKeyOf(terminal, group.key, same ? old! : row)
      if (old === null) into.push(group)
      // its place after a change of kind is judged on the whole order, not on its sort key alone
      else if (!rekeyed && compareKeys(group.k, k) !== 0) {
        out.add(group)
        into.push(group)
      }
      group.k = k
      if (same) return
      deltas.push({ key: group.key, old, cur: row })
      if (old !== null) patches.push({ op: 'replace', path: rowPath(textOf(group)), value: row })
      group.row = row
    })
    return { out, into, renamed }
  }
}
