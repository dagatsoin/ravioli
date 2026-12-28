/**
 * The head and the cut (spec/VIEWS.md, section 6: OP-H1 to OP-H7), the same for every terminal: the held row of each
 * member is `x`, and beside it what the terminal derived from it (RM3).
 */
import type { Chain, Delta, Key, Terminal } from './index'
import { itemValue } from './item'
import type { LinkIndex } from './links'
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
  /** the link index of the projection, which the passes keep (LK5); `null` for a chain with no link */
  links: LinkIndex | null
}

/** A fault of a function or of a guard (AT2), on its way out of a pass. */
export class Raised {
  constructor(
    readonly kind: string,
    readonly stage: number | 'terminal' | 'link' | null,
    readonly key: Key | null,
    readonly error: unknown,
    /** for a fault of a link only: its index in `chain.links` */
    readonly link?: number,
    /** for a fault of a `by` only: the id of the slot of its record */
    readonly target?: string,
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

/** The item value of a slot, found on the slot while it holds the wire the value was made from. */
export function slotValue(slot: Slot): unknown {
  if (slot.valueWire !== slot.wire) {
    slot.value = itemValue(slot.wire)
    slot.valueWire = slot.wire
  }
  return slot.value
}

/**
 * The head on the item of a slot, then the terminal's functions on its result: a member, or "no row". `context` is the
 * second argument of the stages: the context, or with links the record (LK4).
 */
function derive(chain: Chain, context: unknown, key: Key, slot: Slot): Member | null {
  const head = chain.head
  let x = slotValue(slot)
  for (let i = 0; i < head.length; i++) {
    const stage = head[i]
    const kind = stage.kind
    // called on its own: a function of the head is given no `this`
    const fn = stage.fn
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
  const links = count.links
  for (let s = source.first; s !== null; s = s.next) {
    const key = map ? idOf(s) : s.id
    count.derived++
    const m = derive(chain, links === null ? context : links.run(key, s, context), key, s)
    if (m !== null) members.set(key, m)
  }
  return members
}

interface DirtyKey {
  readonly slot: Slot | undefined
  readonly moved: boolean
}

/**
 * The dirty keys of a Map source, in the order first recorded (OP-H6): a dirty slot gives up to two keys, the one it
 * held at the last flush and the one it holds now, consolidated (FD4, IN1). In a list the key is the slot, and the
 * passes read the dirty set itself.
 */
function mapDirty(source: Source): Map<Key, DirtyKey> {
  const keys = new Map<Key, DirtyKey>()
  source.dirty.forEach((moved, id) => {
    const was = source.was.get(id)!
    const slot = source.find(id)
    // a key that no slot holds now: the slot that holds it, when there is one, is dirty too and takes its place
    if (was !== null && !keys.has(was)) keys.set(was, { slot: undefined, moved: false })
    if (slot === undefined) return
    const now = idOf(slot)
    keys.set(now, { slot, moved: moved || now !== was })
  })
  return keys
}

/**
 * What a terminal does with one dirty key that is or was a member: `held` is absent for an arrival, `next` is `null`
 * for a leaver. `held` is read as it was before the flush, and takes what `next` brings once the call is over.
 * `into` is what the pass under way fills: a visit is made once and keeps nothing of its own.
 */
export type Visit<A> = (into: A, held: Member | undefined, next: Member | null, changed: boolean, moved: boolean) => void

/** What one derived key, `next` being `null` for "no row", makes of the member held (OP-H5). */
function settle<A>(
  members: Map<Key, Member>, key: Key, next: Member | null, moved: boolean, deltas: Delta<unknown>[], visit: Visit<A>,
  into: A,
): void {
  const held = members.get(key)
  if (held === undefined) {
    if (next === null) return
    members.set(key, next)
    deltas.push({ key, old: null, cur: next.x })
    visit(into, undefined, next, true, moved)
  } else if (next === null) {
    members.delete(key)
    deltas.push({ key, old: held.x, cur: null })
    visit(into, held, null, true, moved)
  } else {
    held.slot = next.slot
    // EQ2: an equal row leaves the held object where it is
    const changed = !sameContent(held.x, next.x)
    if (changed) deltas.push({ key, old: held.x, cur: next.x })
    visit(into, held, next, changed, moved)
    if (changed) {
      held.x = next.x
      held.k = next.k
      held.c = next.c
    }
  }
}

/** A pass that brings `members` up to date in place: a fault drops them (AT3). */
export type Pass = <A>(
  source: Source, chain: Chain, context: unknown, members: Map<Key, Member>, count: Count, deltas: Delta<unknown>[],
  visit: Visit<A>, into: A,
) => void

/** A dirty key derived again, "no row" when no slot holds it. */
function rederive(chain: Chain, context: unknown, key: Key, slot: Slot | undefined, count: Count): Member | null {
  const links = count.links
  if (slot === undefined) {
    if (links !== null) links.drop(key)
    return null
  }
  count.derived++
  return derive(chain, links === null ? context : links.run(key, slot, context), key, slot)
}

/** LK6, 2: the keys dirty through a link only, derived without their `key`s. */
function cutLinked<A>(
  links: LinkIndex, mainDirty: { has(key: Key): boolean }, chain: Chain, context: unknown, members: Map<Key, Member>,
  count: Count, deltas: Delta<unknown>[], visit: Visit<A>, into: A,
): void {
  // no linked source was touched: no set nor closure is made
  if (!links.touched()) return
  for (const key of links.named(k => mainDirty.has(k))) {
    const slot = links.slotOf(key)
    count.derived++
    settle(members, key, derive(chain, links.recall(key, context), key, slot), false, deltas, visit, into)
  }
}

/** The delta path over the dirty keys (OP-H5). */
export const cutDirty: Pass = (source, chain, context, members, count, deltas, visit, into) => {
  const links = count.links
  if (source.isMap) {
    const dirty = mapDirty(source)
    for (const [key, { slot, moved }] of dirty) {
      settle(members, key, rederive(chain, context, key, slot, count), moved, deltas, visit, into)
    }
    if (links !== null) cutLinked(links, dirty, chain, context, members, count, deltas, visit, into)
    return
  }
  for (const id of source.dirty.keys()) {
    // read before any function of the head runs
    const moved = source.dirty.get(id)!
    const next = rederive(chain, context, id, source.find(id), count)
    settle(members, id, next, moved, deltas, visit, into)
  }
  if (links !== null) cutLinked(links, source.dirty, chain, context, members, count, deltas, visit, into)
}

/**
 * The fold (FB1): one pass over the copy, in source order, which visits the members it keeps in that order. A member
 * that the pass did not meet leaves: its key is dirty and no slot holds it now (FD1, FD4), so the dirty set names it.
 */
export const cutAll: Pass = (source, chain, context, members, count, deltas, visit, into) => {
  const map = source.isMap
  const links = count.links
  for (let s = source.first; s !== null; s = s.next) {
    const key = map ? idOf(s) : s.id
    count.derived++
    const next = derive(chain, links === null ? context : links.run(key, s, context), key, s)
    settle(members, key, next, false, deltas, visit, into)
  }
  if (map) {
    for (const [key, { slot }] of mapDirty(source)) {
      if (slot !== undefined) continue
      settle(members, key, null, false, deltas, visit, into)
      if (links !== null) links.drop(key)
    }
    return
  }
  for (const id of source.dirty.keys()) {
    if (source.find(id) !== undefined) continue
    settle(members, id, null, false, deltas, visit, into)
    if (links !== null) links.drop(id)
  }
}
