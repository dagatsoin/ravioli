/**
 * The head, the cut and the `list` terminal (spec/VIEWS.md, sections 6 and 7: OP-H1 to OP-H7, OP-L1 to OP-L6), at the
 * build (FB3) and on the delta path, with what a list hands out on that path (OUT2, OUT3).
 *
 * The state of a list is one object (RM7): the members of the cut by key, each with `x` and what the terminal derived
 * from it (RM3), and the same members in order.
 */
import type { Chain, Delta, Key, Patch, SortKey, Terminal } from './index'
import { itemValue } from './item'
import { compareKeys, isSortKey } from './order'
import { sameContent } from './same'
import type { Source } from './source'

type ListTerminal = Extract<Terminal, { kind: 'list' }>

export interface Member {
  readonly key: Key
  /** the head's result, which is the row of a list */
  x: unknown
  /** its sort key; `undefined` without a `sortKey` */
  k: SortKey | undefined
}

export interface ListState {
  readonly members: Map<Key, Member>
  readonly order: Member[]
}

/** What one flush counts for one projection. */
export interface Count {
  derived: number
}

/** A fault of a function or of a guard (AT2), on its way out of a pass. */
export class Raised {
  constructor(
    readonly kind: string,
    readonly stage: number | 'terminal' | null,
    readonly key: Key | null,
    readonly error: unknown,
  ) {}
}

const refused = (kind: string, stage: number | 'terminal', key: Key, what: string): Raised =>
  new Raised(kind, stage, key, new TypeError(what))

/** What the terminal needs of `x`: a step of its own, which can be run without the head (RM5). */
function sortKeyOf(terminal: ListTerminal, key: Key, x: unknown): SortKey | undefined {
  const sortKey = terminal.sortKey
  if (sortKey === undefined) return undefined
  let k: unknown
  try {
    k = sortKey(x)
  } catch (e) {
    throw new Raised('threw', 'terminal', key, e)
  }
  if (!isSortKey(k)) throw refused('bad-sort-key', 'terminal', key, 'a sort key is a string or a number other than NaN')
  return k
}

/** The head on one item value, then the terminal's function on its result (OP-H4): a member, or "no row". */
function derive(chain: Chain, context: unknown, key: Key, item: unknown): Member | null {
  const head = chain.head
  let x = item
  for (let i = 0; i < head.length; i++) {
    const { kind, fn } = head[i]
    let out: unknown
    try {
      out = fn(x, context)
    } catch (e) {
      throw new Raised('threw', i, key, e)
    }
    if (kind === 'keep') {
      if (!out) return null
    } else {
      if (out === null || out === undefined) throw refused('bad-row', i, key, 'a shape gives a row, never null nor undefined')
      x = out
    }
  }
  return { key, x, k: sortKeyOf(chain.terminal as ListTerminal, key, x) }
}

/** `dir * compareKeys`: equal sort keys answer 0 whatever `dir`, and are then read in source order (OP-L2). */
function byKey(terminal: ListTerminal): (a: Member, b: Member) => number {
  const dir = terminal.dir === -1 ? -1 : 1
  return (a, b) => dir * compareKeys(a.k!, b.k!)
}

/** The state made anew from the copy (FB3): the head over the slots fills the cut, then the order is made (OP-L6). */
export function buildList(source: Source, chain: Chain, context: unknown, count: Count): ListState {
  const members = new Map<Key, Member>()
  const map = source.isMap
  for (let s = source.first; s !== null; s = s.next) {
    const key: Key = map ? (s.wire as { $id: string }).$id : s.id
    count.derived++
    const m = derive(chain, context, key, itemValue(s.wire))
    if (m !== null) members.set(key, m)
  }
  const order = Array.from(members.values())
  const terminal = chain.terminal as ListTerminal
  // the sort is stable and the members are in source order, so no position is asked
  if (terminal.sortKey !== undefined) order.sort(byKey(terminal))
  return { members, order }
}

const rowPath = (key: Key): string =>
  '/' + (key.indexOf('~') < 0 && key.indexOf('/') < 0 ? key : key.replace(/~/g, '~0').replace(/\//g, '~1'))

export interface Changes {
  readonly deltas: Delta<unknown>[]
  readonly patches: Patch[]
}

/**
 * The delta path over a list source: the dirty slots derived in the order first recorded (OP-H6), the cut (OP-H5),
 * then the order. `state` is written in place: a fault drops it (AT3).
 */
export function deltaList(source: Source, chain: Chain, context: unknown, state: ListState, count: Count): Changes {
  const terminal = chain.terminal as ListTerminal
  const { members, order } = state
  const deltas: Delta<unknown>[] = []
  const patches: Patch[] = []
  /** to take out of the order: leavers and re-placed members */
  const out = new Set<Member>()
  /** to put into the order: arrivals and re-placed members */
  const into: Member[] = []
  let replaced = 0
  let sole: Member | null = null

  source.dirty.forEach((rankDirty, key) => {
    const slot = source.find(key)
    let next: Member | null = null
    if (slot !== undefined) {
      count.derived++
      next = derive(chain, context, key, itemValue(slot.wire))
    }
    const held = members.get(key)
    if (held === undefined) {
      if (next === null) return
      members.set(key, next)
      into.push(next)
      deltas.push({ key, old: null, cur: next.x })
      return
    }
    if (next === null) {
      members.delete(key)
      out.add(held)
      deltas.push({ key, old: held.x, cur: null })
      patches.push({ op: 'remove', path: rowPath(key) })
      return
    }
    let replace = rankDirty
    // EQ2: an equal row leaves the held object where it is
    if (!sameContent(held.x, next.x)) {
      deltas.push({ key, old: held.x, cur: next.x })
      patches.push({ op: 'replace', path: rowPath(key), value: next.x })
      if (terminal.sortKey !== undefined && compareKeys(held.k!, next.k!) !== 0) replace = true
      held.x = next.x
      held.k = next.k
    }
    if (replace) {
      out.add(held)
      into.push(held)
      replaced++
      sole = held
    }
  })

  if (replaced !== 1) sole = null
  /** the left neighbour, before the flush, of the one re-placed member */
  let soleLeft: Key | null = null
  if (out.size > 0) {
    let n = 0
    let left: Key | null = null
    for (let i = 0; i < order.length; i++) {
      const m = order[i]
      if (m === sole) soleLeft = left
      if (!out.has(m)) order[n++] = m
      left = m.key
    }
    order.length = n
  }

  if (into.length > 0) {
    const inSource = (a: Member, b: Member): number => source.rank(a.key) - source.rank(b.key)
    let compare = inSource
    if (terminal.sortKey !== undefined) {
      const keys = byKey(terminal)
      compare = (a, b) => keys(a, b) || inSource(a, b)
    }
    // placed in their final order, each one finds its left neighbour already final: that is its `after`
    into.sort(compare)
    let low = 0
    for (const m of into) {
      let high = order.length
      while (low < high) {
        const mid = (low + high) >> 1
        if (compare(order[mid], m) < 0) low = mid + 1
        else high = mid
      }
      order.splice(low, 0, m)
      const after = low === 0 ? null : order[low - 1].key
      low++
      const path = rowPath(m.key)
      if (!out.has(m)) patches.push({ op: 'add', path, value: m.x, after })
      // OUT3, 4: the one re-placed member that keeps its left neighbour has not moved
      else if (m !== sole || after !== soleLeft) patches.push({ op: 'move', from: path, path, after })
    }
  }
  return { deltas, patches }
}
