/**
 * The differential rig (spec/VIEWS.md section 19). Crafter's replay tools draw random models and random steps and run them
 * through `runCase(case, api)`, which builds its own containers through `api.createContainer`. The rig hands it an `api`
 * whose `createContainer` returns the very container, with a `Harness` attached: the primary container feeds the adapter
 * from its `subscribe`, a replica from its `applyBatch`. The projections are defined on the lists of items that the
 * generated model holds at the start (random chains over the fields `f0` (str) and `f1` (num), which every generated model
 * has), the engine is flushed after one, two or three batches. After each batch the copy of each loaded source is compared
 * with the document kept by Crafter's reference applier (RC6); after each flush the harness checks, for every projection:
 *   RC5 (held content == stateless recomputation == hand oracle), OUT2 (patches replayed on the mirror == content, rows by
 *   identity), IN1 to IN3 and DL2 on every traced delta, OUT1 and OUT3 on every patch list, held == members of the oracle,
 *   no fault, no unexpected lost projection.
 * The harness never throws inside the container's callbacks: it records `failures`, which the test reads.
 */
import * as crafter from '@warfog/crafter'
import type { Batch, ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { ContainerFeed } from '../src/adapters/container'
import type { Agg, Chain, Projection, Stage, Terminal, Trace } from '../src/core'
import {
  contentDiff, contentIdentityDiff, copyWire, DeltaChecker, economyErrors, isCollectionWire, itemsAt, keep, memberCount, oracle,
  recSink, RecSink, shape, walkWire,
} from './rig'
import { applyPatches, collect, Rng } from './replay-tools'
import type { Case, GenOptions } from './replay-tools'

/**
 * The seeds of the differential tests (57). A failing seed is added here with its case. The model of each holds a list of
 * models at the start: a seed with none compares nothing (section 19).
 */
export const SEEDS: number[] = [
  1, 6, 7, 10, 15, 16, 20, 21, 23, 25, 28, 29, 31, 32, 34, 36, 38, 40, 41, 43, 45, 47, 48, 49, 50, 54, 55, 56, 59, 61,
  64, 65, 71, 72, 73, 76, 77, 80, 83, 86, 87, 91, 93, 94, 95, 97, 107, 110, 114, 118, 122, 134, 138, 404, 505, 808, 909,
]

/** The options of the replay tools, cycled over the seeds: plain, reorders and entries, instance assignment, transactions. */
export const OPTIONS: GenOptions[] = [
  {},
  { reorder: true, reconcile: true },
  { instanceAssign: true, reorder: true },
  { transactions: true, reorder: true },
]
export const optionsOf = (seed: number): GenOptions => OPTIONS[seed % OPTIONS.length]

const LETTERS = ['a', 'b', 'c', 'd']

const val = (x: any): number => (typeof x.b === 'number' ? x.b : x.f1)
const letter = (x: any): string => (x.a !== undefined ? x.a : x.f0)

/**
 * The contribution of a drawn sum (section 19, "The sum", 14): the integer; that integer divided by 100; or, by the
 * integer modulo 3, the integer times 1e15, divided by 100, or times 1e-9, so that one sum holds three scales and spills.
 */
export function drawnContribution(variant: number): (x: any) => number {
  if (variant === 0) return val
  if (variant === 1) return x => val(x) / 100
  return x => {
    const v = val(x)
    const m = ((v % 3) + 3) % 3
    return m === 0 ? v * 1e15 : m === 1 ? v / 100 : v * 1e-9
  }
}

/** A random chain: a head of 0 to 3 stages, then any terminal, with and without sort key, both directions, many ties. */
export function genChain(rng: Rng): Chain {
  const head: Stage[] = []
  let row = false
  for (let i = 0, n = rng.int(4); i < n; i++) {
    if (rng.bool(0.5)) {
      const t = rng.int(5)
      const k = rng.int(row ? 2 : 3)
      head.push(keep(row
        ? (k === 0 ? (r: any) => r.b !== t : (r: any) => r.a !== LETTERS[t % 4])
        : (k === 0 ? (u: any) => u.f1 >= t - 1 : k === 1 ? (u: any) => u.f0 !== LETTERS[t % 4] : (u: any, c: any) => u.f1 + c.k > t)))
    } else {
      head.push(shape(row ? (r: any) => ({ a: r.a, b: r.b + 1 }) : (u: any, c: any) => ({ a: u.f0, b: u.f1 + c.k })))
      row = true
    }
  }
  const kind = rng.weighted<string>([['list', 4], ['count', 1], ['sum', 1.5], ['group', 2]])
  let terminal: Terminal
  if (kind === 'list') {
    if (!row) head.push(shape((u: any, c: any) => ({ a: u.f0, b: u.f1 + c.k })))
    const s = rng.int(4)
    const sortKey = s === 0 ? undefined : s === 1 ? (r: any) => r.b : s === 2 ? (r: any) => r.a : (r: any) => (r.b % 2 === 0 ? r.b : r.a)
    const dir = rng.pick([undefined, 1, -1] as const)
    terminal = sortKey === undefined ? { kind: 'list' } : dir === undefined ? { kind: 'list', sortKey } : { kind: 'list', sortKey, dir }
  } else if (kind === 'count') terminal = { kind: 'count' }
  else if (kind === 'sum') terminal = { kind: 'sum', of: drawnContribution(rng.int(3)) }
  else {
    const by = rng.bool(0.5) ? letter : (x: any) => val(x) % 3
    const of = drawnContribution(rng.int(3))
    const aggs = rng.pick<Agg[]>([[{ kind: 'count' }], [{ kind: 'sum', of }], [{ kind: 'count' }, { kind: 'sum', of }]])
    const s = rng.int(3)
    const sortKey = s === 0 ? undefined : (k: number | string, v: readonly number[]) => (s === 1 ? v[v.length - 1] : (typeof k === 'number' ? k : v[0]))
    const dir = rng.pick([undefined, 1, -1] as const)
    terminal = { kind: 'group', by, aggs, ...(sortKey === undefined ? {} : { sortKey }), ...(dir === undefined ? {} : { dir }) }
  }
  return { head, terminal }
}

interface Tracked { view: Projection; sink: RecSink; chain: Chain; path: string; tag: string; ctx: { k: number } }

export class Harness {
  readonly feed!: ContainerFeed
  readonly views: Tracked[] = []
  readonly failures: string[] = []
  /** one entry per flush: the content of every projection, as text (the replica test compares two logs) */
  readonly log: string[] = []
  flushes = 0
  private pending = 0
  private nextAt: number
  private document: any
  private readonly schedule: Rng
  private readonly contexts: Rng
  private readonly traces: Trace[] = []
  private readonly deltas = new DeltaChecker()
  private readonly tagOf = new Map<Projection, string>()

  constructor(private readonly container: any, private readonly c: Case, readonly role: 'primary' | 'replica', private readonly withEngine: boolean) {
    this.schedule = new Rng(c.seed * 7 + 3)
    this.contexts = new Rng(c.seed * 13 + 5)
    this.nextAt = 1 + this.schedule.int(3)
    if (!withEngine) return
    this.feed = attachContainer(container, { trace: t => { this.traces.push(t) } })
    this.document = copyWire(container.getHydration().state)
    const lists = collect(c.schema, container.root).lists.filter(l => l.item.k === 'model')
    const chains = new Rng(c.seed * 1000003 + 17)
    lists.slice(0, 3).forEach((l, si) => {
      const path = crafter.pathOf(l.coll) as string
      for (let i = 0, n = 2 + chains.int(2); i < n; i++) {
        const chain = genChain(chains)
        const sink = recSink()
        const ctx = { k: chains.int(4) }
        const view = this.feed.define(l.coll, chain, sink, ctx)
        const tag = `s${si}v${i}`
        this.tagOf.set(view, tag)
        this.views.push({ view, sink, chain, path, tag, ctx })
      }
    })
  }

  private fail(msg: string): void {
    if (this.failures.length < 12) this.failures.push(`seed ${this.c.seed}, ${this.role}, flush ${this.flushes}: ${msg}`)
  }

  /** RC6: the copy of each loaded source against the document of the reference applier */
  private checkCopies(afterFlush: boolean): void {
    for (const path of Array.from(new Set(this.views.map(t => t.path)))) {
      const expected = walkWire(this.document, path)
      const state = this.feed.engine.sourceState(path)
      const want = isCollectionWire(expected) ? 'present' : 'absent'
      if (afterFlush && state !== want) this.fail(`${path}: the source is ${String(state)}, the document says ${want}`)
      if (state !== 'present') continue
      try {
        expect(this.feed.engine.sourceWire(path)).toEqual(expected)
      } catch (e: any) {
        this.fail(`${path}: the copy differs from the document (RC6): ${String(e && e.message).slice(0, 600)}`)
      }
    }
  }

  /** a batch of the container (primary: from subscribe; replica: after applyBatch) */
  onBatch(b: ReadonlyBatch): void {
    if (!this.withEngine) return
    try {
      this.document = applyPatches(this.document, b.patches as any)
      this.feed.feed(b)
      this.checkCopies(false)
      this.pending++
      if (this.pending >= this.nextAt) this.flushNow()
    } catch (e: any) { this.fail(`exception in feed/flush: ${e && e.stack ? e.stack : e}`) }
  }

  /** after the run: flush what is pending and check once more */
  finish(): void {
    if (!this.withEngine) return
    try { this.flushNow() } catch (e: any) { this.fail(`exception in the final flush: ${e && e.stack ? e.stack : e}`) }
  }

  private flushNow(): void {
    this.pending = 0
    this.nextAt = 1 + this.schedule.int(3)
    this.flushes++
    // a context change in one flush in ten, drawn for every projection so that two harnesses with one seed agree
    for (const t of this.views) {
      const draw = this.contexts.int(10)
      const k = this.contexts.int(4)
      if (draw === 0 && t.view.state !== 'lost' && t.view.state !== 'disposed') { t.ctx = { k }; t.view.setContext(t.ctx) }
    }
    const before = this.views.map(t => (t.view.state === 'live' ? t.sink.keys() : null))
    const callsBefore = this.views.map(t => t.sink.calls.length)
    this.traces.length = 0
    const rep = this.feed.flush()
    const traces = this.traces.slice()
    if (rep.faults.length > 0) this.fail(`faults reported: ${rep.faults.map(f => `${f.kind}@${String(f.stage)} ${f.internal ? '(internal)' : ''} ${String((f.error as any)?.message ?? '')}`).join('; ')}`)
    this.checkCopies(true)
    const texts: string[] = []
    this.views.forEach((t, i) => {
      const entry = rep.projections.find(v => v.projection === t.view)
      const where = t.tag
      const holds = isCollectionWire(walkWire(this.document, t.path))
      if (t.view.state === 'lost') {
        if (holds) this.fail(`${where}: lost while its path still holds a collection`)
        texts.push('lost')
        return
      }
      if (!holds) { this.fail(`${where}: no collection at its path but the projection is ${t.view.state}`); return }
      if (t.view.state !== 'live') { this.fail(`${where}: state ${t.view.state} with no fault`); texts.push(t.view.state); return }
      if (entry === undefined) { this.fail(`${where}: a live projection missing from the report`); return }
      const newCalls = t.sink.calls.slice(callsBefore[i])
      // OUT1
      if (newCalls.length > 1) this.fail(`${where}: ${newCalls.length} sink calls in one flush (OUT1)`)
      if (entry.path === 'build' && !(newCalls.length === 1 && newCalls[0].kind === 'assign')) this.fail(`${where}: a build must assign once`)
      if (entry.path !== 'build' && newCalls.some(c => c.kind === 'assign')) this.fail(`${where}: assign outside a build`)
      if (entry.path === 'idle' && newCalls.length > 0) this.fail(`${where}: idle but the sink was called`)
      const patchCount = newCalls.reduce((n, c) => n + (c.kind === 'patch' ? c.patches.length : 0), 0)
      if (entry.patches !== patchCount) this.fail(`${where}: report says ${entry.patches} patches, the sink got ${patchCount}`)
      // RC5, hand oracle, mirror
      const items = itemsAt(this.document, t.path)
      const content = t.view.content()
      const handDiff = contentDiff(content, oracle(items, t.chain, t.ctx))
      if (handDiff !== null) this.fail(`${where}: held content != hand oracle (${entry.path}): ${handDiff}`)
      const recDiff = contentDiff(content, this.feed.recompute(t.view))
      if (recDiff !== null) this.fail(`${where}: held content != recompute (${entry.path}): ${recDiff}`)
      if (t.sink.errors.length > 0) this.fail(`${where}: sink mirror violations: ${t.sink.errors.slice(0, 3).join(' | ')}`)
      const mirrorDiff = contentIdentityDiff(t.sink.content(), content)
      if (mirrorDiff !== null) this.fail(`${where}: patches replayed on the mirror != content (${entry.path}): ${mirrorDiff}`)
      const members = memberCount(items, t.chain, t.ctx)
      if (t.view.held !== members) this.fail(`${where}: held ${t.view.held} != members ${members}`)
      // OUT3
      const was = before[i]
      if (content.kind === 'list' && was !== null) {
        for (const c of newCalls) if (c.kind === 'patch') {
          const errs = economyErrors(c.patches, entry.path, was, t.sink.keys())
          if (errs.length > 0) this.fail(`${where}: economy: ${errs.join('; ')}`)
        }
      }
      if (content.kind === 'scalar') for (const c of newCalls) if (c.kind === 'patch' && !(c.patches.length === 1 && c.patches[0].op === 'replace' && c.patches[0].path === '')) this.fail(`${where}: a scalar projection got patches other than one value`)
      if (content.kind === 'list') for (const c of newCalls) if (c.kind === 'patch' && c.patches.some(p => p.op !== 'reorder' && p.path === '')) this.fail(`${where}: a list projection got a value patch`)
      // invariants on the deltas
      if (entry.path === 'build') this.deltas.forget(where)
      for (const tr of traces) if (tr.projection === t.view) this.deltas.check(tr, v => this.tagOf.get(v) ?? '?')
      texts.push(JSON.stringify(content.kind === 'scalar' ? content.value : content.entries.map(e => [e.key, e.row])))
    })
    if (this.deltas.errors.length > 0) { this.fail(`deltas: ${this.deltas.errors.slice(0, 3).join(' | ')}`); this.deltas.errors.length = 0 }
    this.log.push(texts.join('\n'))
  }
}

export interface Instrumented { api: any; harnesses: Harness[] }

/** An `api` for `runCase`: Crafter's own, whose `createContainer` attaches a harness to what it returns. */
export function instrument(c: Case, withEngine: boolean): Instrumented {
  const harnesses: Harness[] = []
  const api = {
    ...crafter,
    createContainer(type: any, options: any): any {
      const cont: any = crafter.createContainer(type, options)
      const role = options && options.origin === 'r' ? 'replica' : 'primary'
      const h = new Harness(cont, c, role, withEngine)
      harnesses.push(h)
      if (role === 'primary') cont.subscribe((b: ReadonlyBatch) => h.onBatch(b))
      else {
        const original = cont.applyBatch.bind(cont)
        cont.applyBatch = (b: Batch): void => { original(b); h.onBatch(b) }
      }
      return cont
    },
  }
  return { api, harnesses }
}
