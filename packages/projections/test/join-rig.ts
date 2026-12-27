/**
 * The rig of `join.test.ts` (spec/VIEWS-JOIN.md, JN17, part J1): the model, the world on it, the chains with links, the
 * record of runs, the plain oracle and the wires of the bare cases. Beside `../src/core`, `../src/adapters/container`,
 * it uses `rig.ts`.
 *
 * Until lot J1 lands the types `Chain` and `Fault` have no `links` and no `link`: the chains are made here through
 * `linked`, which casts, and the tests read `link` through `any`.
 */
import { bool, createContainer, idOf, lazy, list, map, model, num, reference, str } from '@warfog/crafter'
import type { IdentifiedType } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { Chain, Content, EngineOptions, Fault, FlushReport, Patch, Projection, Stage, Terminal, Trace } from '../src/core'
import { contentDiff, expectCoherent, itemsAt, keep, listOf, oracle, recSink, shape } from './rig'
import type { Call, RecSink } from './rig'

// ---- the model -----------------------------------------------------------------------------------------------------
export const Prefab = model('Prefab', { name: str, archived: bool, weight: num })
// a model that refers to itself is annotated as identified (API.md, section 8); the tests read it through `any`
export const Entity: IdentifiedType<any, any, any> = model('Entity', {
  name: str,
  tag: str,
  score: num,
  prefab: reference(Prefab, { onDelete: 'nullify' }),
  inside: reference(lazy((): typeof Entity => Entity), { onDelete: 'nullify' }),
})
export const Box = model('Box', { prefabs: list(Prefab) })
export const JoinRoot = model('Root', {
  entities: list(Entity),
  prefabs: list(Prefab),
  spares: list(Prefab),
  byId: map(Entity),
  byKey: map(Prefab),
  box: Box,
})

// ---- the record of runs --------------------------------------------------------------------------------------------
/** [function, item name], in the order of the calls */
export const log: Array<[string, string]> = []
export const note = (fn: string, name: string): void => { log.push([fn, name]) }
export const clearRuns = (): void => { log.length = 0 }
/** Per function, the names it was called for, sorted (the order among the keys named by the index is not specified). */
export function ran(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [fn, name] of log) (out[fn] ?? (out[fn] = [])).push(name)
  for (const k of Object.keys(out)) out[k].sort()
  return out
}
/** The names one function was called for, in the order of the calls. */
export const inOrder = (fn: string): string[] => log.filter(l => l[0] === fn).map(l => l[1])

// ---- chains with links ---------------------------------------------------------------------------------------------
export type KeyFn = (item: any, context: any) => unknown
/** A link of a test: its name, the path of its collection, its key. */
export interface RigLink { name: string; at: string; key: KeyFn }
export interface Spec { main: string; head: Stage[]; terminal: Terminal; links: RigLink[] }

/** A chain with links, cast: the type `Chain` has no `links` until J1. */
export const linked = (head: readonly Stage[], terminal: Terminal, links: unknown): Chain =>
  ({ head, terminal, links } as unknown as Chain)

/** The chain of a spec with its links given by path, as the core takes it. */
export const pathChain = (spec: Spec): Chain =>
  linked(spec.head, spec.terminal, spec.links.map(l => ({ name: l.name, path: l.at, key: l.key })))

export const link = (name: string, at: string, key: KeyFn): RigLink => ({
  name, at, key: (e, c) => { note(name, e.name); return key(e, c) },
})
export const keepStage = (fn: (input: any, rec: any) => unknown = () => true): Stage =>
  keep((e, rec) => { note('keep', e.name); return fn(e, rec) })
export const shapeStage = (fn: (input: any, rec: any) => unknown): Stage =>
  shape((e, rec) => { note('shape', e.name); return fn(e, rec) })

export const prefabLink = (key: KeyFn = e => e.prefab): RigLink => link('prefab', '/prefabs', key)
export const insideLink = (key: KeyFn = e => e.inside): RigLink => link('inside', '/entities', key)

export const notArchived = (): Stage => keepStage((_e, { prefab }) => prefab?.archived !== true)
export const fullRow = (): Stage =>
  shapeStage((e, { prefab, inside }) => ({ name: e.name, prefab: prefab?.name ?? null, inside: inside?.name ?? null }))

/** The default chain, "the list" of JN17. */
export const theList = (over: Partial<Spec> = {}): Spec => ({
  main: '/entities', head: [notArchived(), fullRow()], terminal: listOf(), links: [prefabLink(), insideLink()], ...over,
})
/** One link on the prefabs by the text `tag`. */
export const byTag = (over: Partial<Spec> = {}): Spec => ({
  main: '/entities',
  head: [notArchived(), shapeStage((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? null }))],
  terminal: listOf(),
  links: [prefabLink(e => e.tag)],
  ...over,
})
/** A projection with no link on the prefabs. */
export const plainPrefabs = (): Spec => ({
  main: '/prefabs', head: [shape((p: any) => ({ name: p.name }))], terminal: listOf(), links: [],
})

// ---- the plain oracle ----------------------------------------------------------------------------------------------
/**
 * The content of a spec over a document, written the plain way: the target is found by `find` on the item values. The
 * terminal is the one of `rig.ts`, over the results of the head.
 */
export function expected(document: unknown, spec: Spec, context?: unknown): Content {
  const tables = spec.links.map(l => itemsAt(document, l.at))
  const members: Array<{ $id: string; x: any }> = []
  for (const item of itemsAt(document, spec.main)) {
    let second: any = context
    if (spec.links.length > 0) {
      second = { ...((context as object | undefined) ?? {}) }
      spec.links.forEach((l, i) => {
        const v: any = l.key(item, context)
        const id = v !== null && typeof v === 'object' ? v.$ref : v
        second[l.name] = typeof id === 'string' ? tables[i].find((t: any) => t.$id === id) : undefined
      })
    }
    let x: any = item
    let kept = true
    for (const stage of spec.head) {
      const out = stage.fn(x, second)
      if (stage.kind === 'shape') x = out
      else if (!out) { kept = false; break }
    }
    if (kept) members.push({ $id: item.$id, x })
  }
  const t = spec.terminal
  let over: Terminal = t
  if (t.kind === 'list' && t.sortKey !== undefined) {
    const sortKey = t.sortKey
    over = { ...t, sortKey: (m: any) => sortKey(m.x) }
  } else if (t.kind === 'sum') {
    over = { kind: 'sum', of: (m: any) => t.of(m.x) }
  } else if (t.kind === 'group') {
    over = {
      ...t,
      by: (m: any) => t.by(m.x),
      aggs: t.aggs.map(a => {
        if (a.kind === 'count') return a
        const of = a.of
        return { kind: 'sum' as const, of: (m: any) => of(m.x) }
      }),
    }
  }
  const content = oracle(members, { head: [], terminal: over })
  if (t.kind !== 'list' || content.kind !== 'list') return content
  return { kind: 'list', entries: content.entries.map(e => ({ key: e.key, row: (e.row as any).x })) }
}

// ---- the world -----------------------------------------------------------------------------------------------------
export interface JoinDefined { view: Projection; sink: RecSink; spec: Spec; ctx: unknown }

export const entityInput = (name: string, over: Record<string, unknown> = {}): any =>
  ({ name, tag: '', score: 1, prefab: null, inside: null, ...over })
export const prefabInput = (name: string, over: Record<string, unknown> = {}): any =>
  ({ name, archived: false, weight: 0, ...over })

/** The live collection at a path of the root. */
export const collAt = (root: any, path: string): any => path.slice(1).split('/').reduce((n: any, k) => n[k], root)

/**
 * Entities e0 to e7, prefabs P0 to P2, `box.prefabs` with B0. Then one step sets the tags (e0, e1, e2: the id of P0;
 * e3: the id of P1), the references to the same prefabs unless `refs` is false, and `inside`: e5 and e6 in e4, e7 in e0.
 */
export function joinWorld(options: { refs?: boolean; engine?: EngineOptions } = {}) {
  const c: any = createContainer(JoinRoot, {
    input: {
      entities: Array.from({ length: 8 }, (_, i) => entityInput(`e${i}`, { score: i + 1 })),
      prefabs: [prefabInput('P0'), prefabInput('P1'), prefabInput('P2')],
      spares: [],
      byId: {},
      byKey: {},
      box: { prefabs: [prefabInput('B0')] },
    },
    origin: 'j',
  } as any)
  const faults: Fault[] = []
  const traces: Trace[] = []
  const userEngine = options.engine ?? {}
  const engine = attachContainer(c, {
    ...userEngine,
    onFault: f => { faults.push(f) },
    trace: t => { traces.push(t) },
  })
  c.subscribe((b: any) => engine.feed(b))
  const root: any = c.root
  const e = (i: number): any => root.entities.at(i)
  const p = (i: number): any => root.prefabs.at(i)

  const w = {
    c, root, engine, faults, traces, e, p,
    eid: (i: number): string => idOf(e(i)),
    pid: (i: number): string => idOf(p(i)),
    doc: (): unknown => c.getHydration().state,
    step(fn: (root: any) => void): void { c.transaction(() => { fn(root) }) },
    /** a step (when given), then a flush; `ran` holds what ran in that flush */
    go(fn?: (root: any) => void): { report: FlushReport; ran: Record<string, string[]> } {
      clearRuns()
      if (fn !== undefined) w.step(fn)
      const report = engine.flush()
      return { report, ran: ran() }
    },
    define(spec: Spec, context?: unknown): JoinDefined {
      const sink = recSink()
      const chain = spec.links.length === 0
        ? { head: spec.head, terminal: spec.terminal }
        : linked(spec.head, spec.terminal, spec.links.map(l => ({ name: l.name, source: collAt(root, l.at), key: l.key })))
      const view = engine.define(collAt(root, spec.main), chain as Chain, sink, context)
      return { view, sink, spec, ctx: context }
    },
    setContext(d: JoinDefined, context: unknown): void {
      d.view.setContext(context)
      d.ctx = context
    },
    /** RC5 (the sink, `content()` and `recompute` agree) and the plain oracle. It forgets the runs it makes. */
    check(...defined: JoinDefined[]): void {
      for (const d of defined) {
        expectCoherent(w as any, d)
        expect(contentDiff(d.view.content(), expected(w.doc(), d.spec, d.ctx))).toBeNull()
      }
      clearRuns()
    },
    /** One step and one flush for one projection, checked: its line, the runs, the patches its sink received. */
    turn(d: JoinDefined, fn?: (root: any) => void): {
      line: any; ran: Record<string, string[]>; ops: string[]; calls: Call[]
    } {
      const before = d.sink.calls.length
      const made = w.go(fn)
      const calls = d.sink.calls.slice(before)
      w.check(d)
      return {
        line: made.report.projections.find(x => x.projection === d.view),
        ran: made.ran,
        ops: opsOf(calls),
        calls,
      }
    },
    /** `define`, the first flush, the check. */
    built(spec: Spec, context?: unknown): JoinDefined {
      const d = w.define(spec, context)
      w.go()
      w.check(d)
      return d
    },
  }

  w.step(() => {
    for (const i of [0, 1, 2]) e(i).tag = idOf(p(0))
    e(3).tag = idOf(p(1))
    if (options.refs !== false) {
      for (const i of [0, 1, 2]) e(i).prefab = p(0)
      e(3).prefab = p(1)
    }
    e(5).inside = e(4)
    e(6).inside = e(4)
    e(7).inside = e(0)
  })
  return w
}

export type JoinWorld = ReturnType<typeof joinWorld>

/** `op path` of every patch of the calls, sorted. */
export const opsOf = (calls: readonly Call[]): string[] =>
  calls.flatMap(c => (c.kind === 'patch' ? c.patches.map((x: Patch) => `${x.op} ${x.path}`) : [])).sort()

/** The rows of a list projection, by the `name` of the row. */
export const byName = (d: { view: Projection }): Record<string, any> => {
  const out: Record<string, any> = {}
  const content = d.view.content()
  if (content.kind === 'list') for (const entry of content.entries) out[(entry.row as any).name] = entry.row
  return out
}

// ---- the wires of the bare cases -----------------------------------------------------------------------------------
export const entityWire = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, ...entityInput(id, over) })
export const prefabWire = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, ...prefabInput(`P-${id}`, over) })
export const wireList = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
/** a and b name p1; b is inside a; c names nothing */
export const bareEntities = (): any => wireList(
  entityWire('a', { prefab: { $ref: 'p1' }, tag: 'p1' }),
  entityWire('b', { prefab: { $ref: 'p1' }, tag: 'p1', inside: { $ref: 'a' } }),
  entityWire('c'),
)
export const barePrefabs = (): any => wireList(prefabWire('p1'), prefabWire('p2'))
/** the rows of `theList` over the two wires above */
export const bareRows = [
  { name: 'a', prefab: 'P-p1', inside: null },
  { name: 'b', prefab: 'P-p1', inside: 'a' },
  { name: 'c', prefab: null, inside: null },
]
export const rowsOf = (content: Content): unknown[] => (content.kind === 'list' ? content.entries.map(x => x.row) : [])
