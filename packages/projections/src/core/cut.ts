/**
 * The head and the cut (spec/VIEWS.md, section 6: OP-H1 to OP-H7), the same for every terminal: the held row of each
 * member is `x`, and beside it what the terminal derived from it (RM3).
 */
import type { Chain, Delta, Key, Terminal } from './index'
import { itemValue } from './item'
import { isSortKey } from './order'
import { sameContent } from './same'
import type { Slot, Source } from './source'

export interface Member {
  readonly key: Key
  /** where the item sits in the source: the key itself for a list, the map key for a Map (SR8) */
  slot: string
  /** the head's result */
  x: unknown
  /** the sort key of a list, the contribution of a sum, the group key of a group; else `undefined` */
  k: number | string | undefined
  /** the contributions of the `sum` aggregates of a group, in their order; `undefined` when there is none */
  c: readonly number[] | undefined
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

export const refused = (kind: string, stage: number | 'terminal', key: Key | null, what: string): Raised =>
  new Raised(kind, stage, key, new TypeError(what))

/** A developer function of the terminal: what it throws is a fault there (AT2). */
function run<A>(fn: (a: A) => unknown, a: A, key: Key): unknown {
  try {
    return fn(a)
  } catch (e) {
    throw new Raised('threw', 'terminal', key, e)
  }
}

function contribution(of: (x: any) => number, key: Key, x: unknown): number {
  const v = run(of, x, key)
  if (!Number.isFinite(v)) throw refused('not-finite', 'terminal', key, 'a contribution is a finite number')
  return v as number
}

/** What the terminal needs of `x` (OP-H4): a step of its own, which can be run without the head (RM5). */
function memberOf(terminal: Terminal, key: Key, slot: string, x: unknown): Member {
  let k: unknown
  let c: number[] | undefined
  if (terminal.kind === 'list') {
    const sortKey = terminal.sortKey
    if (sortKey !== undefined) {
      k = run(sortKey, x, key)
      if (!isSortKey(k)) throw refused('bad-sort-key', 'terminal', key, 'a sort key is a string or a number other than NaN')
    }
  } else if (terminal.kind === 'sum') {
    k = contribution(terminal.of, key, x)
  } else if (terminal.kind === 'group') {
    k = run(terminal.by, x, key)
    if (!isSortKey(k)) throw refused('bad-group-key', 'terminal', key, 'a group key is a string or a number other than NaN')
    if (k === 0) k = 0 // -0 is 0 (OP-G1)
    // no array for a group with no `sum`
    for (const agg of terminal.aggs) if (agg.kind === 'sum') (c ?? (c = [])).push(contribution(agg.of, key, x))
  }
  return { key, slot, x, k: k as number | string | undefined, c }
}

/** The head on the item of a slot, then the terminal's functions on its result: a member, or "no row". */
function derive(chain: Chain, context: unknown, key: Key, slot: Slot): Member | null {
  const head = chain.head
  // the value of a whole item is found on its slot while the slot holds the wire it was made from
  if (slot.valueWire !== slot.wire) {
    slot.value = itemValue(slot.wire)
    slot.valueWire = slot.wire
  }
  let x = slot.value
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
  return memberOf(chain.terminal, key, slot.id, x)
}

const idOf = (slot: Slot): Key => (slot.wire as { $id: string }).$id

/** The members in the order of their items in the source, made by one walk of it (OP-L6). No function runs. */
export function inSourceOrder(source: Source, members: Map<Key, Member>): Member[] {
  const order: Member[] = []
  const map = source.isMap
  for (let s = source.first; s !== null; s = s.next) {
    const m = members.get(map ? idOf(s) : s.id)
    if (m !== undefined) order.push(m)
  }
  return order
}

/** The cut filled from the copy, in source order (FB3). */
export function buildCut(source: Source, chain: Chain, context: unknown, count: Count): Map<Key, Member> {
  const members = new Map<Key, Member>()
  const map = source.isMap
  for (let s = source.first; s !== null; s = s.next) {
    const key = map ? idOf(s) : s.id
    count.derived++
    const m = derive(chain, context, key, s)
    if (m !== null) members.set(key, m)
  }
  return members
}

type Dirty = (key: Key, slot: Slot | undefined, moved: boolean) => void

/**
 * The dirty keys, in the order first recorded (OP-H6). In a list the key is the slot. In a Map a dirty slot gives up to
 * two keys, the one it held at the last flush and the one it holds now, consolidated (FD4, IN1).
 */
function eachDirty(source: Source, visit: Dirty): void {
  if (!source.isMap) {
    source.dirty.forEach((moved, id) => visit(id, source.find(id), moved))
    return
  }
  const keys = new Map<Key, { readonly slot: Slot | undefined; readonly moved: boolean }>()
  source.dirty.forEach((moved, id) => {
    const was = source.was.get(id)!
    const slot = source.find(id)
    // a key that no slot holds now: the slot that holds it, when there is one, is dirty too and takes its place
    if (was !== null && !keys.has(was)) keys.set(was, { slot: undefined, moved: false })
    if (slot === undefined) return
    const now = idOf(slot)
    keys.set(now, { slot, moved: moved || now !== was })
  })
  keys.forEach(({ slot, moved }, key) => visit(key, slot, moved))
}

/**
 * What a terminal does with one dirty key that is or was a member: `held` is absent for an arrival, `next` is `null`
 * for a leaver. `held` is read as it was before the flush, and takes what `next` brings once the call is over.
 */
export type Visit = (held: Member | undefined, next: Member | null, changed: boolean, moved: boolean) => void

/** What one derived key, `next` being `null` for "no row", makes of the member held (OP-H5). */
function settle(
  members: Map<Key, Member>, key: Key, next: Member | null, moved: boolean, deltas: Delta<unknown>[], visit: Visit,
): void {
  const held = members.get(key)
  if (held === undefined) {
    if (next === null) return
    members.set(key, next)
    deltas.push({ key, old: null, cur: next.x })
    visit(undefined, next, true, moved)
  } else if (next === null) {
    members.delete(key)
    deltas.push({ key, old: held.x, cur: null })
    visit(held, null, true, moved)
  } else {
    held.slot = next.slot
    // EQ2: an equal row leaves the held object where it is
    const changed = !sameContent(held.x, next.x)
    if (changed) deltas.push({ key, old: held.x, cur: next.x })
    visit(held, next, changed, moved)
    if (changed) {
      held.x = next.x
      held.k = next.k
      held.c = next.c
    }
  }
}

/** A pass that brings `members` up to date in place: a fault drops them (AT3). */
export type Pass = (
  source: Source, chain: Chain, context: unknown, members: Map<Key, Member>, count: Count, deltas: Delta<unknown>[], visit: Visit,
) => void

/** The delta path over the dirty keys (OP-H5). */
export const cutDirty: Pass = (source, chain, context, members, count, deltas, visit) => {
  eachDirty(source, (key, slot, moved) => {
    let next: Member | null = null
    if (slot !== undefined) {
      count.derived++
      next = derive(chain, context, key, slot)
    }
    settle(members, key, next, moved, deltas, visit)
  })
}

/**
 * The fold (FB1): one pass over the copy, in source order, which visits the members it keeps in that order. A member
 * that the pass did not meet leaves: its key is dirty and no slot holds it now (FD1, FD4), so the dirty set names it.
 */
export const cutAll: Pass = (source, chain, context, members, count, deltas, visit) => {
  const map = source.isMap
  for (let s = source.first; s !== null; s = s.next) {
    const key = map ? idOf(s) : s.id
    count.derived++
    settle(members, key, derive(chain, context, key, s), false, deltas, visit)
  }
  eachDirty(source, (key, slot) => {
    if (slot === undefined) settle(members, key, null, false, deltas, visit)
  })
}
