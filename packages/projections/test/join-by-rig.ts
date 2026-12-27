/**
 * The rig of `join-by.test.ts` (spec/VIEWS-JOIN.md, JK14): cards named by a field `_id`, links with a `by`, the plain
 * oracle. Beside `../src/core`, `../src/adapters/container` and `rig.ts`, it uses the record of runs and `linked` of
 * `join-rig.ts`. A `by` notes its runs under `by:<link>`, with the name of its record.
 */
import { createContainer, idOf, list, map, model, str } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { Chain, Content, Fault, FlushReport, Patch, Projection, Stage, Terminal, Trace } from '../src/core'
import { contentDiff, expectCoherent, itemsAt, listOf, oracle, recSink, shape } from './rig'
import type { Call, RecSink } from './rig'
import { clearRuns, linked, note, ran } from './join-rig'

// ---- the model -----------------------------------------------------------------------------------------------------
export const Card = model('Card', { _id: str, name: str, of: str, inside: str })
export const ByRoot = model('Root', { entities: list(Card), prefabs: list(Card), byKey: map(Card) })

// ---- chains with links ---------------------------------------------------------------------------------------------
export type KeyFn = (item: any, context: any) => unknown
export type ByFn = (target: any) => unknown
export interface ByLink { name: string; at: string; key: KeyFn; by?: ByFn }
export interface Spec { main: string; head: Stage[]; terminal: Terminal; links: ByLink[] }

/** A link whose `key` and `by` note their runs; `by` null: the link has no member `by`. */
export const link = (name: string, at: string, key: KeyFn, by: ByFn | null = p => p._id): ByLink => ({
  name,
  at,
  key: (e, c) => { note(name, e.name); return key(e, c) },
  ...(by === null ? {} : { by: (p: any) => { note(`by:${name}`, p.name); return by(p) } }),
})

export const shapeStage = (fn: (input: any, rec: any) => unknown): Stage =>
  shape((e, rec) => { note('shape', e.name); return fn(e, rec) })

export const nameOf: KeyFn = e => (e.of === '' ? null : e.of)
export const prefabLink = (by: ByFn | null = p => p._id, key: KeyFn = nameOf): ByLink => link('prefab', '/prefabs', key, by)
export const peerLink = (key: KeyFn = e => (e.inside === '' ? null : e.inside), by: ByFn | null = p => p._id): ByLink =>
  link('peer', '/entities', key, by)

export const prefabRow = (): Stage => shapeStage((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? null }))
export const peerRow = (): Stage => shapeStage((e, { peer }) => ({ name: e.name, peer: peer?.name ?? null }))

/** "The list" of JK14. */
export const theList = (over: Partial<Spec> = {}): Spec =>
  ({ main: '/entities', head: [prefabRow()], terminal: listOf(), links: [prefabLink()], ...over })

/** The chain of a spec with its links given by path, as the core takes it. */
export const pathChain = (spec: Spec): Chain =>
  linked(spec.head, spec.terminal, spec.links.map(({ at, ...rest }) => ({ ...rest, path: at })))

// ---- the plain oracle ----------------------------------------------------------------------------------------------
/** The content of a spec over a document: per link, `find` over the item values, by the text `by` gives, else by `$id`. */
export function expected(document: unknown, spec: Spec, context?: unknown): Content {
  const tables = spec.links.map(l => itemsAt(document, l.at))
  const members: any[] = []
  for (const item of itemsAt(document, spec.main)) {
    const second: any = { ...((context as object | undefined) ?? {}) }
    spec.links.forEach((l, i) => {
      const v: any = l.key(item, context)
      const text = v !== null && typeof v === 'object' ? v.$ref : v
      second[l.name] = typeof text !== 'string'
        ? undefined
        : tables[i].find((t: any) => (l.by === undefined ? t.$id : l.by(t)) === text)
    })
    let x: any = item
    let kept = true
    for (const stage of spec.head) {
      const out = stage.fn(x, second)
      if (stage.kind === 'shape') x = out
      else if (!out) { kept = false; break }
    }
    if (kept) members.push({ $id: item.$id, x })
  }
  const content = oracle(members, { head: [], terminal: spec.terminal })
  if (content.kind !== 'list') return content
  return { kind: 'list', entries: content.entries.map(e => ({ key: e.key, row: (e.row as any).x })) }
}

// ---- the world -----------------------------------------------------------------------------------------------------
export interface Joined { view: Projection; sink: RecSink; spec: Spec; ctx: unknown }

export const cardInput = (name: string, over: Record<string, unknown> = {}): any =>
  ({ _id: name.toLowerCase(), name, of: '', inside: '', ...over })

export const collAt = (root: any, path: string): any => path.slice(1).split('/').reduce((n: any, k) => n[k], root)

/**
 * Entities e0 to e5 and prefabs P0 to P2, the `_id` of each its name in lower case. `of`: e0, e1, e2 hold 'p0', e3 'p1',
 * e4 '', e5 'zz'. `inside`: e1 holds 'e0'.
 */
export function byWorld() {
  const of = ['p0', 'p0', 'p0', 'p1', '', 'zz']
  const c: any = createContainer(ByRoot, {
    input: {
      entities: of.map((o, i) => cardInput(`e${i}`, { of: o, inside: i === 1 ? 'e0' : '' })),
      prefabs: [cardInput('P0'), cardInput('P1'), cardInput('P2')],
      byKey: {},
    },
    origin: 'j',
  } as any)
  const faults: Fault[] = []
  const traces: Trace[] = []
  const engine = attachContainer(c, { onFault: f => { faults.push(f) }, trace: t => { traces.push(t) } })
  const batches: any[] = []
  c.subscribe((b: any) => { batches.push(b); engine.feed(b) })
  const root: any = c.root
  const e = (i: number): any => root.entities.at(i)
  const p = (i: number): any => root.prefabs.at(i)

  const w = {
    c, root, engine, faults, traces, batches, e, p,
    eid: (i: number): string => idOf(e(i)),
    pid: (i: number): string => idOf(p(i)),
    doc: (): unknown => c.getHydration().state,
    step(fn: (root: any) => void): void { c.transaction(() => { fn(root) }) },
    go(fn?: (root: any) => void): { report: FlushReport; ran: Record<string, string[]> } {
      clearRuns()
      if (fn !== undefined) w.step(fn)
      const report = engine.flush()
      return { report, ran: ran() }
    },
    define(spec: Spec, context?: unknown): Joined {
      const sink = recSink()
      const chain = linked(spec.head, spec.terminal, spec.links.map(({ at, ...rest }) => ({ ...rest, source: collAt(root, at) })))
      const view = engine.define(collAt(root, spec.main), chain, sink, context)
      return { view, sink, spec, ctx: context }
    },
    setContext(d: Joined, context: unknown): void {
      d.view.setContext(context)
      d.ctx = context
    },
    /** The sink, `content()`, `recompute` and the plain oracle agree. It forgets the runs it makes. */
    check(...defined: Joined[]): void {
      for (const d of defined) {
        expectCoherent(w as any, d)
        expect(contentDiff(d.view.content(), expected(w.doc(), d.spec, d.ctx))).toBeNull()
      }
      clearRuns()
    },
    /** One step and one flush for one projection, checked: its line, the runs, the patches its sink received. */
    turn(d: Joined, fn?: (root: any) => void): { line: any; ran: Record<string, string[]>; ops: string[]; calls: Call[] } {
      const before = d.sink.calls.length
      const made = w.go(fn)
      const calls = d.sink.calls.slice(before)
      w.check(d)
      return { line: made.report.projections.find(x => x.projection === d.view), ran: made.ran, ops: opsOf(calls), calls }
    },
    built(spec: Spec, context?: unknown): Joined {
      const d = w.define(spec, context)
      w.go()
      w.check(d)
      return d
    },
  }
  return w
}

export type ByWorld = ReturnType<typeof byWorld>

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

/** One field of every row of a list projection, in order. */
export const column = (d: { view: Projection }, field: string): unknown[] => {
  const content = d.view.content()
  return content.kind === 'list' ? content.entries.map(e => (e.row as any)[field]) : []
}

// ---- the wires of the bare cases -----------------------------------------------------------------------------------
export const cardWire = (id: string, over: Record<string, unknown> = {}): any =>
  ({ $id: id, ...cardInput(id, over) })
export const wireList = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
