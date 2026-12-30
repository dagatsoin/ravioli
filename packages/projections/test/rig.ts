/**
 * The rig of the engine tests (spec/VIEWS.md section 19).
 *
 * - the model of the tests: a root with two lists of `Unit` (`units`, `others`, for moves between collections), two maps of
 *   `Unit` (`byKey`, `byNum`), a `player` beside them; a `Unit` holds leaves, a nested model (`sub`) and a nested list;
 * - the wiring: `attachContainer`, the container's `subscribe` feeds it, `flush` is called by the test;
 * - the recording sink and the mirror of OUT2 (an array of `{ key, row }`, keys as the paths write them);
 * - a walk of a wire form and the item value of FN2, written here, apart from the engine's;
 * - a hand-written oracle for a chain over item values (RC3), the sums taken from `exact-sum.ts`;
 * - checks of the invariants (IN1 to IN3, DL2) and of the economy of the patches (OUT3).
 */
import { bool, createContainer, idOf, list, map, model, num, pathOf, sameContent, str } from '@warfog/crafter'
import type { Container, ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { ContainerFeed } from '../src/adapters/container'
import { ProjectionInternalError } from '../src/core'
import type {
  Agg, Chain, Content, Delta, EngineOptions, Fault, FlushPath, FlushReport, Patch, Projection, Sink, Stage, State, Terminal, Trace,
} from '../src/core'
import { exactSum } from './exact-sum'

export { idOf, pathOf, sameContent, ProjectionInternalError }
export type { Container, ReadonlyBatch }
export type { Agg, Chain, Content, Delta, EngineOptions, Fault, FlushPath, FlushReport, Patch, Projection, Sink, Stage, State, Terminal, Trace }

// ---- the model of the tests ------------------------------------------------------------------------------------
export const Leaf = model('Leaf', { n: num })
export const Unit = model('Unit', { name: str, score: num, group: str, on: bool, sub: Leaf, subs: list(Leaf) })
export const Player = model('Player', { level: num })
export const Root = model('Root', {
  units: list(Unit),
  others: list(Unit),
  byKey: map(Unit),
  byNum: map(Unit, { key: 'number' }),
  player: Player,
})

export interface UnitInput { name: string; score: number; group: string; on: boolean; sub: { n: number }; subs: Array<{ n: number }> }
/** The i-th unit of the default data: name `u<i>`, score `(i + 1) * 10`, group `g<i % 3>`. */
export const unitInput = (i: number, over: Partial<UnitInput> = {}): UnitInput => ({
  name: `u${i}`, score: (i + 1) * 10, group: `g${i % 3}`, on: i % 2 === 0, sub: { n: i }, subs: [], ...over,
})

// ---- the chains --------------------------------------------------------------------------------------------------
export const keep = (fn: (input: any, context: any) => unknown): Stage => ({ kind: 'keep', fn })
export const shape = (fn: (input: any, context: any) => unknown): Stage => ({ kind: 'shape', fn })
export const listOf = (sortKey?: (row: any) => number | string, dir?: 1 | -1): Terminal =>
  sortKey === undefined ? { kind: 'list' } : dir === undefined ? { kind: 'list', sortKey } : { kind: 'list', sortKey, dir }
export const countOf: Terminal = { kind: 'count' }
export const sumOf = (of: (x: any) => number): Terminal => ({ kind: 'sum', of })
export const groupOf = (
  by: (x: any) => number | string, aggs: readonly Agg[], sortKey?: (key: number | string, values: readonly number[]) => number | string, dir?: 1 | -1,
): Terminal => ({
  kind: 'group', by, aggs,
  ...(sortKey === undefined ? {} : { sortKey }), ...(dir === undefined ? {} : { dir }),
})
export const countAgg: Agg = { kind: 'count' }
export const sumAgg = (of: (x: any) => number): Agg => ({ kind: 'sum', of })
export const chain = (head: Stage[], terminal: Terminal): Chain => ({ head, terminal })

/** The row most tests use. */
export const rowOf = (u: any): { name: string; score: number; group: string } => ({ name: u.name, score: u.score, group: u.group })
export const plainList = (sortKey?: (row: any) => number | string, dir?: 1 | -1): Chain => chain([shape(rowOf)], listOf(sortKey, dir))

// ---- paths and wire forms, apart from the engine ----------------------------------------------------------------
export const escapeSeg = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')
export const unescapeSeg = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~')

const isObj = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** A JSON copy: the values given to an engine become its own (SR4), so the rig gives copies. */
export const copyWire = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)))

/** The wire found down a path, or `undefined` (the rig's own walk, not `wireAt`). */
export function walkWire(wire: any, path: string): any {
  if (path === '') return wire
  let cur = wire
  for (const seg of path.slice(1).split('/').map(unescapeSeg)) {
    if (!isObj(cur)) return undefined
    if (Array.isArray(cur.$list)) cur = cur.$list.find((c: any) => c.$id === seg)?.value
    else if (Array.isArray(cur.$map)) cur = cur.$map.find((c: any) => c.$key === seg)?.value
    else if (seg[0] === '$') return undefined
    else if (Object.prototype.hasOwnProperty.call(cur, seg)) cur = cur[seg]
    else cur = Array.isArray(cur.$added) ? cur.$added.find((c: any) => c.$key === seg)?.value : undefined
  }
  return cur
}

export const isCollectionWire = (w: unknown): boolean => isObj(w) && (Array.isArray(w.$list) || Array.isArray(w.$map))

/** The item value of a wire (FN2): the user snapshot plus the ids. */
export function itemValue(wire: any): any {
  if (!isObj(wire)) return wire
  if (Array.isArray(wire.$list)) return wire.$list.map((c: any) => itemValue(c.value))
  if (Array.isArray(wire.$set)) return wire.$set.slice()
  if (Array.isArray(wire.$map)) {
    const out: any = {}
    for (const c of wire.$map) out[c.$key] = itemValue(c.value)
    return out
  }
  if (typeof wire.$id !== 'string') return wire // a reference, an opaque, a custom, a frozen leaf: itself
  const out: any = {}
  for (const k of Object.keys(wire)) if (k !== '$nullable' && k !== '$added') out[k] = itemValue(wire[k])
  if (Array.isArray(wire.$added)) for (const c of wire.$added) out[c.$key] = itemValue(c.value)
  return out
}

/** The item values of the collection at `path` of a document, in source order. */
export function itemsAt(document: any, path: string): any[] {
  const w = walkWire(document, path)
  if (!isCollectionWire(w)) return []
  return (w.$list ?? w.$map).map((c: any) => itemValue(c.value))
}

/** The item values of a live collection of a container. */
export const itemsOf = (c: { getHydration(): { state: any } }, source: any): any[] => itemsAt(c.getHydration().state, pathOf(source) as string)

// ---- the recording sink and the mirror of OUT2 -------------------------------------------------------------------
export type Call =
  | { kind: 'assign'; state: State; date: unknown }
  | { kind: 'patch'; patches: readonly Patch[]; date: unknown }

export interface Entry { key: string; row: unknown }

export interface RecSink extends Sink {
  calls: Call[]
  /** what the sink holds if it applied everything it received (OUT2) */
  entries: Entry[]
  scalar: number | null
  /** violations of the preconditions of OUT2 met while applying */
  errors: string[]
  /** the next call throws this (after being recorded, before being applied) */
  throwNext: unknown
  /** every call throws this */
  throwAlways: unknown
  /** how many times each key was touched by a patch, and how many `move`/`reorder` patches came */
  keyTouches: Map<string, number>
  moves: number
  reorders: number
  content(): Content
  keys(): string[]
  rows(): unknown[]
  lastPatches(): readonly Patch[]
}

/** The key a row path names, or `null` for the path of the projection itself. */
export const keyOfPath = (path: string): string | null => (path === '' ? null : unescapeSeg(path.slice(1)))

/** Applies `patches` in order to `entries` and `scalar` (OUT2); returns the violations. */
export function applyMirror(entries: Entry[], patches: readonly Patch[], scalar: { v: number | null }): string[] {
  const errors: string[] = []
  const at = (key: string): number => entries.findIndex(e => e.key === key)
  patches.forEach((p, i) => {
    const where = `patch ${i} (${p.op})`
    if (p.op === 'reorder') {
      if (p.path !== '') { errors.push(`${where}: a reorder names the projection`); return }
      const have = entries.map(e => e.key).sort().join('\u0000')
      const want = [...p.order].sort().join('\u0000')
      if (have !== want || new Set(p.order).size !== p.order.length) { errors.push(`${where}: order does not hold exactly the keys that are there`); return }
      const byKey = new Map(entries.map(e => [e.key, e]))
      entries.splice(0, entries.length, ...p.order.map(k => byKey.get(k)!))
      return
    }
    if (p.op === 'replace' && p.path === '') {
      if (typeof p.value !== 'number' || scalar.v === null) errors.push(`${where}: a value patch on something that is not a number`)
      else scalar.v = p.value
      return
    }
    const key = keyOfPath(p.path)
    if (key === null || p.path.indexOf('/', 1) >= 0) { errors.push(`${where}: ${p.path} names no row`); return }
    if (p.op === 'add') {
      if (p.after === undefined) errors.push(`${where}: after is undefined (DL2)`)
      if (at(key) >= 0) { errors.push(`${where}: key ${key} is already there`); return }
      let pos = 0
      if (p.after !== null && p.after !== undefined) {
        const a = at(p.after)
        if (a < 0) { errors.push(`${where}: after ${p.after} is not there`); return }
        pos = a + 1
      }
      entries.splice(pos, 0, { key, row: p.value })
      return
    }
    const k = at(key)
    if (k < 0) { errors.push(`${where}: key ${key} is not there`); return }
    if (p.op === 'remove') { entries.splice(k, 1); return }
    if (p.op === 'replace') { entries[k] = { key, row: p.value }; return }
    // move
    if (p.from !== p.path) errors.push(`${where}: a move of a row names one path twice`)
    if (p.after === undefined) errors.push(`${where}: after is undefined (DL2)`)
    if (p.after === key) { errors.push(`${where}: after is the key itself`); return }
    const [e] = entries.splice(k, 1)
    let pos = 0
    if (p.after !== null && p.after !== undefined) {
      const a = at(p.after)
      if (a < 0) { errors.push(`${where}: after ${p.after} is not there`); entries.splice(k, 0, e); return }
      pos = a + 1
    }
    entries.splice(pos, 0, e)
  })
  return errors
}

export function recSink(): RecSink {
  const before = (call: Call): void => {
    s.calls.push(call)
    if (s.throwAlways !== undefined) throw s.throwAlways
    if (s.throwNext !== undefined) { const e = s.throwNext; s.throwNext = undefined; throw e }
  }
  const s: RecSink = {
    calls: [], entries: [], scalar: null, errors: [], throwNext: undefined, throwAlways: undefined,
    keyTouches: new Map(), moves: 0, reorders: 0,
    assign(state: State, date?: unknown): void {
      before({ kind: 'assign', state, date })
      if (typeof state === 'number') { s.scalar = state; s.entries = [] } else { s.entries = state.$list.map(e => ({ key: e.$id, row: e.value })); s.scalar = null }
    },
    patch(patches: readonly Patch[], date?: unknown): void {
      before({ kind: 'patch', patches, date })
      if (patches.length === 0) s.errors.push('patch called with an empty array (OUT1)')
      const sc = { v: s.scalar }
      s.errors.push(...applyMirror(s.entries, patches, sc))
      s.scalar = sc.v
      for (const p of patches) {
        if (p.op === 'move') s.moves++
        if (p.op === 'reorder') s.reorders++
        const key = p.op === 'reorder' ? null : keyOfPath(p.path)
        if (key !== null) s.keyTouches.set(key, (s.keyTouches.get(key) ?? 0) + 1)
      }
    },
    content(): Content {
      return s.scalar !== null ? { kind: 'scalar', value: s.scalar } : { kind: 'list', entries: s.entries.map(e => ({ key: e.key, row: e.row })) }
    },
    keys: () => s.entries.map(e => e.key),
    rows: () => s.entries.map(e => e.row),
    lastPatches(): readonly Patch[] {
      for (let i = s.calls.length - 1; i >= 0; i--) { const c = s.calls[i]; if (c.kind === 'patch') return c.patches }
      return []
    },
  }
  return s
}

// ---- the world ---------------------------------------------------------------------------------------------------
export interface WorldOptions {
  /** feed the adapter from the container's `subscribe` (default), or let the test feed by hand */
  autoFeed?: boolean
  engine?: EngineOptions
  /** the data: a count of default units, or the inputs */
  units?: number | UnitInput[]
  inverse?: boolean
}

export interface Defined { view: Projection; sink: RecSink }

export interface World {
  c: Container<any>
  root: any
  engine: ContainerFeed
  faults: Fault[]
  traces: Trace[]
  batches: ReadonlyBatch[]
  fed: number
  /** a model step (a root transaction): `mk` makes a Unit */
  step<R>(fn: (root: any, mk: (over?: Partial<UnitInput>, i?: number) => any) => R): R
  flush(date?: unknown): FlushReport
  /** a step then a flush */
  go(fn: (root: any, mk: (over?: Partial<UnitInput>, i?: number) => any) => void): FlushReport
  feedPending(): void
  define(chain: Chain, options?: { source?: (root: any) => any; context?: unknown; sink?: RecSink; name?: string }): Defined
  /** the live items of `units`, by position */
  unit(i: number): any
  ids(source?: any): string[]
  idOfUnit(i: number): string
  takeTraces(): Trace[]
}

export function world(options: WorldOptions = {}): World {
  const faults: Fault[] = []
  const traces: Trace[] = []
  const data = typeof options.units === 'object' ? options.units : Array.from({ length: options.units ?? 6 }, (_, i) => unitInput(i))
  const c = createContainer(Root, {
    input: { units: data as any, others: [], byKey: {}, byNum: {}, player: { level: 0 } } as any,
    origin: 'p',
    inverse: options.inverse === true,
  } as any) as unknown as Container<any>
  const userEngine = options.engine ?? {}
  const engine = attachContainer(c, {
    ...userEngine,
    onFault: f => { faults.push(f); userEngine.onFault?.(f) },
    trace: t => { traces.push(t); userEngine.trace?.(t) },
  })
  const root: any = c.root
  const w: World = {
    c, root, engine, faults, traces, batches: [], fed: 0,
    step: fn => {
      let n = 0
      return c.transaction(r => fn(r, (over, i) => c.create(Unit, unitInput(i ?? 100 + n++, over) as any)))
    },
    flush: date => engine.flush(date),
    go: fn => { w.step(fn); return engine.flush() },
    feedPending: () => { while (w.fed < w.batches.length) engine.feed(w.batches[w.fed++]) },
    define: (ch, o = {}) => {
      const sink = o.sink ?? recSink()
      const view = engine.define((o.source ?? ((r: any) => r.units))(root), ch, sink, o.context, o.name)
      return { view, sink }
    },
    unit: i => root.units.at(i),
    ids: source => Array.from((source ?? root.units) as Iterable<any>).map(x => idOf(x)),
    idOfUnit: i => idOf(root.units.at(i)),
    takeTraces: () => traces.splice(0, traces.length),
  }
  c.subscribe(b => {
    w.batches.push(b)
    if (options.autoFeed !== false) { w.fed = w.batches.length; engine.feed(b) }
  })
  return w
}

// ---- the hand-written oracle for a chain over item values (RC3) ----------------------------------------------------
export const cmpKey = (a: number | string, b: number | string): number => {
  const na = typeof a === 'number'
  const nb = typeof b === 'number'
  if (na && !nb) return -1
  if (!na && nb) return 1
  return a < b ? -1 : a > b ? 1 : 0
}

/** The head of a chain on one item value: the result, or `undefined` in a box when a `keep` rejects. */
function headOf(item: unknown, ch: Chain, context: unknown): { x: any } | null {
  let x: any = item
  for (const st of ch.head) {
    if (st.kind === 'keep') { if (!st.fn(x, context)) return null } else x = st.fn(x, context)
  }
  return { x }
}

/** The content of a chain over `items` (item values with their `$id`, in source order), written the plain way. */
export function oracle(items: readonly any[], ch: Chain, context?: unknown): Content {
  const members: Array<{ key: string; x: any }> = []
  for (const item of items) {
    const r = headOf(item, ch, context)
    if (r !== null) members.push({ key: item.$id, x: r.x })
  }
  const t = ch.terminal
  if (t.kind === 'count') return { kind: 'scalar', value: members.length }
  if (t.kind === 'sum') return { kind: 'scalar', value: exactSum(members.map(m => t.of(m.x))) }
  if (t.kind === 'list') {
    const withKey = members.map((m, i) => ({ ...m, i, k: t.sortKey ? t.sortKey(m.x) : 0 }))
    if (t.sortKey) {
      const d = t.dir === -1 ? -1 : 1
      withKey.sort((a, b) => d * cmpKey(a.k, b.k) || a.i - b.i)
    }
    return { kind: 'list', entries: withKey.map(m => ({ key: m.key, row: m.x })) }
  }
  const groups = new Map<number | string, any[]>()
  for (const m of members) {
    const g = t.by(m.x)
    const at = groups.get(g)
    if (at === undefined) groups.set(g, [m.x])
    else at.push(m.x)
  }
  const rows = Array.from(groups.entries()).map(([g, xs]) => {
    const values = t.aggs.map(a => (a.kind === 'count' ? xs.length : exactSum(xs.map(a.of))))
    return { key: g, row: values, k: t.sortKey ? t.sortKey(g, values) : g }
  })
  const d = t.dir === -1 ? -1 : 1
  rows.sort((a, b) => d * cmpKey(a.k, b.k) || cmpKey(a.key, b.key))
  return { kind: 'list', entries: rows.map(r => ({ key: r.key, row: r.row })) }
}

/** The number of items that the head lets through (what `Projection.held` must count). */
export const memberCount = (items: readonly any[], ch: Chain, context?: unknown): number =>
  items.filter(item => headOf(item, ch, context) !== null).length

/** Same keys (as the paths write them) in the same order and rows equal by content (RC5); or the same number. */
export function contentDiff(a: Content, b: Content): string | null {
  if (a.kind !== b.kind) return `kinds differ: ${a.kind} / ${b.kind}`
  if (a.kind === 'scalar') return Object.is(a.value, (b as any).value) ? null : `scalar ${a.value} / ${(b as any).value}`
  const bb = b as Extract<Content, { kind: 'list' }>
  const ka = a.entries.map(e => String(e.key))
  const kb = bb.entries.map(e => String(e.key))
  if (JSON.stringify(ka) !== JSON.stringify(kb)) return `keys/order differ: ${JSON.stringify(ka)} / ${JSON.stringify(kb)}`
  for (let i = 0; i < ka.length; i++) if (!sameContent(a.entries[i].row, bb.entries[i].row)) return `row ${ka[i]} differs: ${JSON.stringify(a.entries[i].row)} / ${JSON.stringify(bb.entries[i].row)}`
  return null
}

/** Same as `contentDiff`, and rows are the same objects. */
export function contentIdentityDiff(a: Content, b: Content): string | null {
  const d = contentDiff(a, b)
  if (d !== null || a.kind === 'scalar') return d
  const bb = b as Extract<Content, { kind: 'list' }>
  for (let i = 0; i < a.entries.length; i++) if (a.entries[i].row !== bb.entries[i].row) return `row ${String(a.entries[i].key)} is an equal object, not the same`
  return null
}

/** The sink holds what the projection holds (OUT2, rows by identity) and what the recomputation says (RC5). */
export function expectCoherent(w: World, d: Defined): void {
  expect(d.sink.errors).toEqual([])
  expect(d.view.state).toBe('live')
  expect(contentIdentityDiff(d.sink.content(), d.view.content())).toBeNull()
  expect(contentDiff(d.view.content(), w.engine.recompute(d.view))).toBeNull()
}

export const names = (c: Content): string[] => (c.kind === 'list' ? c.entries.map(e => (e.row as any).name) : [])
export const keysOf = (c: Content): string[] => (c.kind === 'list' ? c.entries.map(e => String(e.key)) : [])
export const valueOf = (c: Content): number => (c.kind === 'scalar' ? c.value : NaN)

// ---- invariants over traced deltas ---------------------------------------------------------------------------------
/** IN1, DL2, DL3, and IN2/IN3 against the last row emitted per (projection, point, key). */
export class DeltaChecker {
  private last = new Map<string, unknown>()
  private loose = new Set<string>()
  errors: string[] = []
  check(t: Trace, tag: (v: Projection) => string): void {
    const seen = new Set<string | number>()
    for (const d of t.deltas) {
      const where = `${tag(t.projection)}/${t.at}/${String(d.key)}`
      if (Object.keys(d).join(',') !== 'key,old,cur') this.errors.push(`${where}: shape ${Object.keys(d).join(',')} (DL3)`)
      if (d.old === undefined || d.cur === undefined) this.errors.push(`${where}: undefined (DL2)`)
      if (d.old === null && d.cur === null) this.errors.push(`${where}: both null (DL2)`)
      if (seen.has(d.key)) this.errors.push(`${where}: two deltas for one key (IN1)`)
      seen.add(d.key)
      const prev = this.last.has(where) ? this.last.get(where) : null
      // after a build the rows held at the cut are not known to the checker: old is only checked for keys seen since
      const unknown = this.loose.has(tag(t.projection)) && !this.last.has(where)
      if (!unknown && d.old !== prev) this.errors.push(`${where}: old is not the object last emitted (IN2)`)
      if (d.cur !== null && d.old !== null && sameContent(d.old, d.cur)) this.errors.push(`${where}: an equal row was emitted (IN3)`)
      if (d.cur === null) this.last.delete(where)
      else this.last.set(where, d.cur)
    }
  }
  /** a projection was built again: what was emitted before is forgotten */
  forget(tagOf: string): void {
    for (const k of Array.from(this.last.keys())) if (k.startsWith(tagOf + '/')) this.last.delete(k)
    this.loose.add(tagOf)
  }
}

/** OUT3: the economy of one patch list. `before` and `after` are the keys of the list before and after the flush. */
export function economyErrors(patches: readonly Patch[], path: FlushPath, before: readonly string[], after: readonly string[]): string[] {
  const errs: string[] = []
  const per = new Map<string, string[]>()
  for (const p of patches) {
    const key = p.op === 'reorder' ? null : keyOfPath(p.path)
    if (key !== null) per.set(key, [...(per.get(key) ?? []), p.op])
  }
  per.forEach((ops, k) => {
    const n = (o: string): number => ops.filter(x => x === o).length
    if (n('add') > 1 || n('remove') > 1 || n('move') > 1 || n('replace') > 1) errs.push(`key ${k}: repeated ops ${ops.join(',')} (OUT3.1)`)
    if (n('add') + n('remove') > 0 && ops.length > 1) errs.push(`key ${k}: an add/remove with ${ops.join(',')} (OUT3.1)`)
  })
  const reorders = patches.filter(p => p.op === 'reorder')
  const moves = patches.filter(p => p.op === 'move').length
  if (path === 'delta' && reorders.length > 0) errs.push('a reorder on the delta path (OUT3.4)')
  if (path === 'fold' && moves > 0) errs.push('a move after a fold (OUT3.5)')
  if (reorders.length > 1) errs.push('more than one reorder (OUT3.5)')
  const stay = after.filter(k => before.includes(k))
  const stayBefore = before.filter(k => after.includes(k))
  const sameOrder = JSON.stringify(stay) === JSON.stringify(stayBefore)
  if (reorders.length > 0 && sameOrder) errs.push('a reorder though the staying members read in the same order (OUT3.5)')
  if (reorders.length > 0 && !sameOrder && (reorders[0] as any).order.length !== after.length) errs.push('the reorder does not carry the whole projection (OUT3.5)')
  if (sameOrder && (moves > 0 || reorders.length > 0) && path !== 'delta') errs.push('a move or reorder in a flush where no staying member changes place (OUT3.3)')
  return errs
}

/** Runs `fn` and returns what it threw (or undefined). */
export function thrown(fn: () => unknown): any {
  try { fn() } catch (e) { return e }
  return undefined
}

/** The deltas traced for one projection at one point since the last take. */
export const cutDeltas = (w: World, v: Projection, at: 'cut' | 'group' = 'cut'): Array<Delta<unknown>> =>
  w.takeTraces().filter(t => t.projection === v && t.at === at).flatMap(t => [...t.deltas])
