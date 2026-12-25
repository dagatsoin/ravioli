/**
 * The feed as far as it changes the copies (spec/VIEWS.md, section 9: FD0, FD2, FD3, FD5), the hole (SR7) and the
 * internal errors that leave a source `unloaded` (IE1 to IE3). Only `batch.patches` is read.
 */
import { badRoute, unknownKey } from './errors'
import type { Departure, Source } from './source'
import type { FeedBatch, Patch } from './index'
import { addChild, deepFreeze, editAt, isRecord, reorderNode, replaceChild, segmentsOf, takeChild, wireAt } from './wire'

type Resolve = ((path: string) => unknown) | undefined

/** What lives for one batch. */
interface Run {
  readonly resolve: Resolve
  /** the nodes that left and wait for the other end of their `move`, by limbo path */
  readonly limbo: Map<string, unknown>
  /** item wires the resolver answered: final, the patches under them are not applied (SR7) */
  readonly final: Set<unknown>
}

const LIMBO = '/$limbo/'

type Relation = 'at' | 'under' | 'above' | null
const relation = (source: string, path: string): Relation =>
  path === source ? 'at' : path.startsWith(source + '/') ? 'under' : source.startsWith(path + '/') ? 'above' : null

/** The segments of a path under a source: the slot, then what is under the item. */
const below = (s: Source, path: string): string[] => segmentsOf(path.slice(s.path.length))

/** What the resolver threw, on its way out of `feed` (FD0): the one error that is not the source's. */
class ResolverThrow {
  constructor(readonly error: unknown) {}
}

function ask(run: Run, path: string): unknown {
  if (run.resolve === undefined) return undefined
  try {
    return run.resolve(path)
  } catch (e) {
    throw new ResolverThrow(e)
  }
}

/**
 * Runs one step for one source. Any error but the resolver's is an internal error of that source (IE2): its copy is
 * dropped, and the rest of the batch is ignored for it.
 */
function guard<T>(s: Source, step: () => T): T | undefined {
  try {
    return step()
  } catch (e) {
    if (e instanceof ResolverThrow) throw e
    s.unload()
    return undefined
  }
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
  run.final.add(answer)
  return answer
}

const rawSlotOf = (s: Source, path: string): string => {
  const rest = path.slice(s.path.length + 1)
  const end = rest.indexOf('/')
  return end < 0 ? rest : rest.slice(0, end)
}

/** `add`, `remove`, `replace`, `reorder`, for one source. */
function apply(run: Run, s: Source, p: Exclude<Patch, { op: 'move' }>, where: Exclude<Relation, null>): void {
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
  const segs = below(s, p.path)
  const id = segs[0]
  const depth = segs.length
  if (depth === 1 && p.op !== 'reorder') {
    if (p.op === 'add') s.insert(id, deepFreeze(p.value), p.after, p.keys)
    else if (p.op === 'remove') s.remove(id)
    else s.write(id, deepFreeze(p.value))
    return
  }
  const item = s.slot(id).wire
  if (run.final.has(item)) return
  if (p.op === 'reorder') {
    s.write(id, editAt(item, segs, 1, depth, node => reorderNode(node, p.order)))
    return
  }
  const last = segs[depth - 1]
  s.write(id, editAt(item, segs, 1, depth - 1, parent => {
    if (p.op === 'add') return addChild(parent, last, deepFreeze(p.value), p.after, p.keys)
    if (p.op === 'remove') return takeChild(parent, last).node
    return replaceChild(parent, last, deepFreeze(p.value))
  }))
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
  const segs = below(s, from)
  const id = segs[0]
  if (segs.length === 1) return s.remove(id)
  const item = s.slot(id).wire
  if (run.final.has(item)) return undefined
  let taken: unknown
  const last = segs[segs.length - 1]
  s.write(id, editAt(item, segs, 1, segs.length - 1, parent => {
    const out = takeChild(parent, last)
    taken = out.taken
    return out.node
  }))
  return taken
}

/** The arriving end of a `move`, for one source; `node` is `undefined` when the engine does not hold it (SR7). */
function arrive(
  run: Run, s: Source, p: Extract<Patch, { op: 'move' }>, where: Exclude<Relation, null>, token: unknown, node: unknown,
): void {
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
  const segs = below(s, p.path)
  const id = segs[0]
  if (segs.length === 1) {
    s.checkArrival(id, p.after, p.keys)
    const wire = node !== undefined ? node : holeAtItem(run, s, rawSlotOf(s, p.path))
    if (s.state === 'present') s.insert(id, wire, p.after, p.keys)
    return
  }
  const item = s.slot(id).wire
  if (run.final.has(item)) return
  if (node === undefined) {
    const answer = holeAtItem(run, s, rawSlotOf(s, p.path))
    if (answer !== undefined) s.write(id, answer)
    return
  }
  const last = segs[segs.length - 1]
  s.write(id, editAt(item, segs, 1, segs.length - 1, parent => addChild(parent, last, node, p.after, p.keys)))
}

function move(run: Run, sources: Iterable<Source>, p: Extract<Patch, { op: 'move' }>): void {
  const fromLimbo = p.from.startsWith(LIMBO)
  const toLimbo = p.path.startsWith(LIMBO)
  // what names the node from one end of its way to the other: its limbo path
  const token: unknown = toLimbo ? p.path : fromLimbo ? p.from : p
  let node: unknown
  if (fromLimbo) {
    node = run.limbo.get(p.from)
    run.limbo.delete(p.from)
  } else {
    for (const s of sources) {
      if (s.state === 'unloaded') continue
      const where = relation(s.path, p.from)
      if (where === null) continue
      const taken = guard(s, () => leave(run, s, p.from, where, token))
      if (taken !== undefined) node = taken
    }
  }
  if (toLimbo) {
    if (node !== undefined) run.limbo.set(p.path, node)
    return
  }
  for (const s of sources) {
    if (s.state === 'unloaded') continue
    const where = relation(s.path, p.path)
    if (where !== null) guard(s, () => arrive(run, s, p, where, token, node))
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
  for (const s of sources) if (paths.length === 0 || paths.some(path => relation(s.path, path) !== null)) s.unload()
}

function step(run: Run, sources: Iterable<Source>, p: Patch): void {
  if (!isRecord(p) || !wellFormed(p)) return refuse(sources, p)
  if (p.op === 'move') return move(run, sources, p)
  if (p.path.startsWith(LIMBO)) return
  for (const s of sources) {
    if (s.state === 'unloaded') continue
    const where = relation(s.path, p.path)
    if (where !== null) guard(s, () => apply(run, s, p, where))
  }
}

/** `sources` is walked several times: it must be an array. */
export function feedSources(sources: readonly Source[], batch: FeedBatch, resolve: Resolve): void {
  const run: Run = { resolve, limbo: new Map(), final: new Set() }
  for (const s of sources) s.resolved = false
  try {
    if (!Array.isArray(batch.patches)) throw new TypeError('feed: batch.patches is not an array')
    for (const p of batch.patches) step(run, sources, p)
  } catch (e) {
    // a resolver that throws, or no batch at all: a copy half fed is not to be trusted, every source waits for a
    // snapshot (FD0)
    for (const s of sources) s.unload()
    throw e instanceof ResolverThrow ? e.error : e
  }
  for (const s of sources) {
    if (s.aside !== null) s.absent()
    s.resolved = false
  }
}
