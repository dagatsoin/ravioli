/**
 * The feed as far as it changes the copies (spec/VIEWS.md, section 9: FD0, FD2, FD3, FD5), the hole (SR7) and the
 * internal errors that leave a source `unloaded` (IE1 to IE3). Only `batch.patches` is read.
 */
import { badRoute, unknownKey } from './errors'
import type { Departure, Slot, Source } from './source'
import type { FeedBatch, Patch } from './index'
import {
  addChild, deepFreeze, editAt, editTarget, isRecord, openMark, reorderNode, replaceChild, seal, segmentsOf, takeChild,
  unescapeSegment, wireAt,
} from './wire'
import type { Edit } from './wire'

type Resolve = ((path: string) => unknown) | undefined

type Move = Extract<Patch, { op: 'move' }>
type Write = Exclude<Patch, { op: 'move' }>

/** What lives for one batch; the two collections are made at first use. */
interface Run {
  readonly resolve: Resolve
  /** where what this batch's edits make starts: what is below belongs to a feed around this one */
  readonly mark: number
  /** the nodes that left and wait for the other end of their `move`, by limbo path */
  limbo: Map<string, unknown> | null
  /** item wires the resolver answered: final, the patches under them are not applied (SR7) */
  final: Set<unknown> | null
  /** the node a `move` takes out of an item, or places into one */
  node: unknown
}

const LIMBO = '/$limbo/'

const isFinal = (run: Run, item: unknown): boolean => run.final !== null && run.final.has(item)

type Relation = 'at' | 'under' | 'above' | null
const relation = (s: Source, path: string): Relation => {
  if (path === s.path) return 'at'
  if (path.startsWith(s.prefix)) return 'under'
  return path.length < s.path.length && s.path[path.length] === '/' && s.path.startsWith(path) ? 'above' : null
}

/** The slot a path under a source names; `cut` is the `/` that follows it, negative when the path ends there. */
const slotOf = (s: Source, path: string, cut: number): string =>
  unescapeSegment(cut < 0 ? path.slice(s.prefix.length) : path.slice(s.prefix.length, cut))

/** The edits of a node under an item. */
const editWrite: Edit<Write, null> = (parent, seg, p) => {
  if (p.op === 'add') return addChild(parent, seg, deepFreeze(p.value), p.after, p.keys)
  if (p.op === 'remove') return takeChild(parent, seg).node
  return replaceChild(parent, seg, deepFreeze((p as Extract<Write, { op: 'replace' }>).value))
}
const editTake: Edit<Run, null> = (parent, seg, run) => {
  const out = takeChild(parent, seg)
  run.node = out.taken
  return out.node
}
const editPlace: Edit<Run, Move> = (parent, seg, run, p) => addChild(parent, seg, run.node, p.after, p.keys)
const editOrder: Edit<readonly string[], null> = (node, _seg, order) => reorderNode(node, order)

/**
 * Edits the item of a slot at what `path` names under it, `cut` being the `/` that follows the slot. An array of
 * segments is made only for a path deeper than `P/<slot>/<member>`.
 */
function editItem<A, B>(s: Source, slot: Slot, path: string, cut: number, edit: Edit<A, B>, a: A, b: B): void {
  if (path.indexOf('/', cut + 1) < 0) {
    s.write(slot, edit(editTarget(slot.wire), unescapeSegment(path.slice(cut + 1)), a, b))
  } else {
    const segs = segmentsOf(path.slice(cut))
    s.write(slot, editAt(slot.wire, segs, 0, segs.length - 1, edit, segs[segs.length - 1], a, b))
  }
}

/** What the resolver threw, on its way out of `feed` (FD0): the one error that is not the source's. */
class ResolverThrow {
  constructor(readonly error: unknown) {}
}

function ask(run: Run, path: string): unknown {
  if (run.resolve === undefined) return undefined
  // the resolver reads the copy (SR4)
  seal(run.mark)
  try {
    return run.resolve(path)
  } catch (e) {
    throw new ResolverThrow(e)
  }
}

/**
 * What was raised while a patch was applied to one source. Any error but the resolver's is an internal error of that
 * source (IE2): its copy is dropped, and the rest of the batch is ignored for it.
 */
function failed(s: Source, e: unknown): void {
  if (e instanceof ResolverThrow) throw e
  s.fail(e)
}

/** Under a path: only a present source that is not set aside takes patches there (IE1). */
function checkHeld(s: Source): void {
  if (s.state !== 'present' || s.aside !== null) throw unknownKey('there is no collection at the path')
}

/** SR7, at the path of a source: the resolver answers the collection. */
function hole(run: Run, s: Source): void {
  const answer = ask(run, s.path)
  if (answer === undefined) return s.unload()
  s.receive(answer)
  s.resolved = true
}

/** SR7, under a source: the resolver answers the whole item. */
function holeAtItem(run: Run, s: Source, rawSlot: string): unknown {
  const answer = ask(run, s.path + '/' + rawSlot)
  if (!isRecord(answer)) {
    s.unload()
    return undefined
  }
  deepFreeze(answer)
  if (run.final === null) run.final = new Set()
  run.final.add(answer)
  return answer
}

const rawSlotOf = (s: Source, path: string): string => {
  const rest = path.slice(s.path.length + 1)
  const end = rest.indexOf('/')
  return end < 0 ? rest : rest.slice(0, end)
}

/** `add`, `remove`, `replace`, `reorder`, for one source. */
function apply(run: Run, s: Source, p: Write, where: Exclude<Relation, null>): void {
  if (where === 'above') {
    if (p.op === 'remove') s.absent()
    else if (p.op !== 'reorder') s.receive(wireAt(p.value, s.path.slice(p.path.length)))
    if (p.op !== 'reorder') s.resolved = false
    return
  }
  if (where === 'at') {
    if (p.op === 'add') s.receive(p.value)
    else if (p.op === 'remove') s.absent()
    else if (p.op === 'replace') throw badRoute('a replace at the path of a source')
    else if (!s.resolved) {
      checkHeld(s)
      s.reorder(p.order)
    }
    if (p.op !== 'reorder') s.resolved = false
    return
  }
  if (s.resolved) return
  checkHeld(s)
  const cut = p.path.indexOf('/', s.prefix.length)
  const id = slotOf(s, p.path, cut)
  if (cut < 0 && p.op !== 'reorder') {
    if (p.op === 'add') s.insert(id, deepFreeze(p.value), p.after, p.keys)
    else if (p.op === 'remove') s.remove(id)
    else {
      const value = deepFreeze(p.value)
      s.write(s.slot(id), value)
    }
    return
  }
  const slot = s.slot(id)
  if (isFinal(run, slot.wire)) return
  if (p.op === 'reorder') {
    const segs = cut < 0 ? [] : segmentsOf(p.path.slice(cut))
    s.write(slot, editAt(slot.wire, segs, 0, segs.length, editOrder, '', p.order, null))
    return
  }
  editItem(s, slot, p.path, cut, editWrite, p, null)
}

/** The leaving end of a `move`, for one source: the node it held there, or `undefined`. */
function leave(run: Run, s: Source, from: string, where: Exclude<Relation, null>, token: unknown): unknown {
  if (where !== 'under') {
    // the collection left with the first node; one that leaves afterwards does not hold it (FD5)
    if (s.aside === null) s.aside = { token, from, later: [] }
    else s.aside.later.push({ token, from })
    return undefined
  }
  if (s.resolved) return undefined
  checkHeld(s)
  const cut = from.indexOf('/', s.prefix.length)
  const id = slotOf(s, from, cut)
  if (cut < 0) return s.remove(id)
  const slot = s.slot(id)
  if (isFinal(run, slot.wire)) return undefined
  run.node = undefined
  editItem(s, slot, from, cut, editTake, run, null)
  return run.node
}

/** The arriving end of a `move`, for one source; `node` is `undefined` when the engine does not hold it (SR7). */
function arrive(run: Run, s: Source, p: Move, where: Exclude<Relation, null>, token: unknown, node: unknown): void {
  if (where !== 'under') {
    const aside = s.aside
    const back = (left: Departure): boolean => left.token === token && left.from === p.path
    // the four cases of FD5, the first that applies
    if (aside !== null && back(aside)) s.aside = null // the node it was set aside with is back: nothing happened
    else if (aside !== null && aside.later.some(back)) return // a node that left afterwards is back: stays aside
    else if (node !== undefined) {
      s.receive(wireAt(node, s.path.slice(p.path.length))) // a held node is no hole (SR7)
      s.resolved = false
    } else hole(run, s)
    return
  }
  if (s.resolved) return
  checkHeld(s)
  const cut = p.path.indexOf('/', s.prefix.length)
  const id = slotOf(s, p.path, cut)
  if (cut < 0) {
    if (node !== undefined) return s.insert(id, node, p.after, p.keys)
    // the copy is judged before the resolver is asked
    s.checkArrival(id, p.after, p.keys)
    const wire = holeAtItem(run, s, rawSlotOf(s, p.path))
    if (s.state === 'present') s.insert(id, wire, p.after, p.keys)
    return
  }
  const slot = s.slot(id)
  if (isFinal(run, slot.wire)) return
  if (node === undefined) {
    const answer = holeAtItem(run, s, rawSlotOf(s, p.path))
    if (answer !== undefined) s.write(s.slot(id), answer)
    return
  }
  run.node = node
  editItem(s, slot, p.path, cut, editPlace, run, p)
}

function move(run: Run, sources: readonly Source[], p: Move): void {
  const fromLimbo = p.from.startsWith(LIMBO)
  const toLimbo = p.path.startsWith(LIMBO)
  // what names the node from one end of its way to the other: its limbo path
  const token: unknown = toLimbo ? p.path : fromLimbo ? p.from : p
  let node: unknown
  // what leaves may arrive in several sources, and open it would be written through one into the others
  seal(run.mark)
  if (fromLimbo) {
    if (run.limbo !== null) {
      node = run.limbo.get(p.from)
      run.limbo.delete(p.from)
    }
  } else {
    for (const s of sources) {
      if (s.state === 'unloaded') continue
      const where = relation(s, p.from)
      if (where === null) continue
      try {
        const taken = leave(run, s, p.from, where, token)
        if (taken !== undefined) node = taken
      } catch (e) {
        failed(s, e)
      }
    }
  }
  if (toLimbo) {
    if (node === undefined) return
    if (run.limbo === null) run.limbo = new Map()
    run.limbo.set(p.path, node)
    return
  }
  for (const s of sources) {
    if (s.state === 'unloaded') continue
    const where = relation(s, p.path)
    if (where === null) continue
    try {
      arrive(run, s, p, where, token, node)
    } catch (e) {
      failed(s, e)
    }
  }
}

/** A patch of the type of section 3 (IE2). */
function wellFormed(p: any): boolean {
  if (typeof p.path !== 'string') return false
  if (p.op === 'move') return typeof p.from === 'string'
  if (p.op === 'reorder') return Array.isArray(p.order)
  if (p.op === 'add' || p.op === 'replace') return p.value !== undefined
  return p.op === 'remove'
}

/** A patch that is not of the type: the sources it names are dropped; if it names no path, every one. */
function refuse(sources: Iterable<Source>, p: any): void {
  const paths: string[] = [p?.path, p?.from].filter((x: unknown): x is string => typeof x === 'string')
  for (const s of sources) {
    // an unloaded source is deaf (ruling B)
    if (s.state === 'unloaded') continue
    if (paths.length === 0 || paths.some(path => relation(s, path) !== null)) s.fail(badRoute('a patch that is not of the type'))
  }
}

function step(run: Run, sources: readonly Source[], p: Patch): void {
  if (!isRecord(p) || !wellFormed(p)) return refuse(sources, p)
  if (p.op === 'move') return move(run, sources, p)
  if (p.path.startsWith(LIMBO)) return
  for (const s of sources) {
    if (s.state === 'unloaded') continue
    const where = relation(s, p.path)
    if (where === null) continue
    try {
      apply(run, s, p, where)
    } catch (e) {
      failed(s, e)
    }
  }
}

/** `sources` is walked several times: it must be an array. */
export function feedSources(sources: readonly Source[], batch: FeedBatch, resolve: Resolve): void {
  const run: Run = { resolve, mark: openMark(), limbo: null, final: null, node: undefined }
  for (const s of sources) s.resolved = false
  try {
    if (!Array.isArray(batch.patches)) throw new TypeError('feed: batch.patches is not an array')
    for (const p of batch.patches) step(run, sources, p)
  } catch (e) {
    // a resolver that throws, or no batch at all: a copy half fed is not to be trusted, every source waits for a
    // snapshot (FD0)
    for (const s of sources) s.unload()
    throw e instanceof ResolverThrow ? e.error : e
  } finally {
    // every object the copy holds is frozen when `feed` returns (SR4)
    seal(run.mark)
  }
  for (const s of sources) {
    if (s.aside !== null) s.absent()
    s.resolved = false
  }
}
