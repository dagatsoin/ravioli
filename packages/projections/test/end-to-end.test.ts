/**
 * The chain from end to end (spec/VIEWS.md, part "Output", lot L3c): a model container; `attachContainer`; a sorted
 * `list`, a `list` with no `shape`, a `count`, a `sum` and a `group`, each with a sink of one output on a real free
 * container; on the other side a bare core, loaded from the hydration of the representation and fed by its `subscribe`,
 * with projections of its own on the projected lists.
 */
import type { ReadonlyBatch } from '@warfog/crafter'
import { createEngine, wireAt } from '../src/core'
import type { Chain, Projection } from '../src/core'
import { idsAt, rid, setup, snapAt } from './out-rig'
import type { Rig } from './out-rig'
import {
  chain, contentDiff, countAgg, countOf, groupOf, keep, listOf, recSink, rowOf, shape, sumAgg, sumOf, unitInput, world,
} from './rig'
import type { World } from './rig'

/** SK5: the value written for a row, as a reader of the representation reads it: no `$id`, no `undefined`, `-0` is `0`. */
const asWritten = (v: any): any => {
  if (Array.isArray(v)) return v.map(asWritten)
  if (v === null || typeof v !== 'object') return Object.is(v, -0) ? 0 : v
  const out: any = {}
  for (const k of Object.keys(v)) if (k !== '$id' && v[k] !== undefined) out[k] = asWritten(v[k])
  return out
}

const PLACES: Array<[string, Chain]> = [
  ['/sorted', chain([shape(rowOf)], listOf((row: any) => row.score))],
  ['/plain', chain([], listOf())],
  ['/count', chain([keep((u: any) => u.on)], countOf)],
  ['/sum', chain([], sumOf((u: any) => u.score))],
  ['/groups', chain([], groupOf((u: any) => u.group, [countAgg, sumAgg((u: any) => u.score)]))],
]
const groupForm = (key: string, values: unknown): unknown => ({ key, values })

/** The client's chains, on the projected lists. */
const CLIENT: Array<[string, Chain]> = [
  ['/sorted', chain([shape((x: any) => ({ name: x.name, score: x.score }))], listOf((x: any) => x.name))],
  ['/sorted', chain([], countOf)],
  ['/plain', chain([keep((x: any) => x.on), shape((x: any) => ({ name: x.name, inner: x.sub.n }))], listOf())],
  ['/plain', chain([], sumOf((x: any) => x.score))],
  ['/groups', chain([shape((x: any) => ({ key: x.key, n: x.values[0] }))], listOf())],
]

interface Client {
  check(): void
  /** for each chain of the client, in the order of CLIENT: the keys of its list, or its number */
  contents(): unknown[]
}

/** A bare core that joins now: loaded from the hydration of the representation, then fed by its `subscribe`. */
const join = (r: Rig): Client => {
  const engine = createEngine()
  const views: Array<{ path: string; chain: Chain; view: Projection; sink: ReturnType<typeof recSink> }> = CLIENT.map(([path, c]) => {
    const sink = recSink()
    return { path, chain: c, view: engine.define(path, c, sink), sink }
  })
  const state = r.c.getHydration().state
  for (const path of Array.from(new Set(CLIENT.map(([path]) => path)))) engine.load(path, wireAt(state, path))
  r.c.subscribe((b: ReadonlyBatch) => { engine.feed(b) })
  return {
    check() {
      expect(engine.flush().faults).toEqual([])
      const now = r.c.getHydration().state
      for (const { path, chain: own, view, sink } of views) {
        // (b) RC6
        expect(engine.sourceWire(path)).toEqual(wireAt(now, path))
        // (c) RC5, and the mirror of what the client was handed
        expect(view.state).toBe('live')
        expect(contentDiff(view.content(), engine.recompute(view))).toBeNull()
        expect(sink.errors).toEqual([])
        expect(contentDiff(sink.content(), view.content())).toBeNull()
        // SK9: the keys of the client are the ids of the rows
        const content = view.content()
        if (content.kind === 'list') {
          const rows = idsAt(r, path)
          const keys = content.entries.map(e => String(e.key))
          // a chain with no keep holds every row, whatever its order; one with a keep holds some of them
          if (own.head.every(stage => stage.kind !== 'keep')) expect([...keys].sort()).toEqual([...rows].sort())
          else for (const key of keys) expect(rows).toContain(key)
        }
      }
      // a chain with no keep and no sort of its own holds every row, in the order of the representation
      const groups = views[4].view.content()
      expect(groups.kind === 'list' ? groups.entries.map(e => String(e.key)) : null).toEqual(idsAt(r, '/groups'))
    },
    contents: () =>
      views.map(({ view }) => {
        const content = view.content()
        return content.kind === 'scalar' ? content.value : content.entries.map(e => String(e.key))
      }),
  }
}

const steps: Array<[string, (w: World) => void]> = [
  ['a score changes and the sort moves', w => { w.step(r => { r.units.at(0).score = 999 }) }],
  ['an item arrives', w => { w.step((r, mk) => { r.units.push(mk({ name: 'new', score: 5, group: 'g1' })) }) }],
  ['an item leaves', w => { w.step(r => { r.units.splice(2, 1) }) }],
  ['an item changes group, the group of another empties', w => { w.step(r => { r.units.at(0).group = 'g9' }) }],
  ['a nested model changes', w => { w.step(r => { r.units.at(1).sub.n = 42 }) }],
  ['the source is reversed', w => { w.step(r => { r.units.reverse() }) }],
  ['several writes in one step', w => {
    w.step((r, mk) => {
      r.units.at(0).name = 'zz'
      r.units.at(1).on = !r.units.at(1).on
      r.units.push(mk({ name: 'aa', score: 7, group: 'g0' }))
      r.units.shift()
    })
  }],
  ['nothing that a projection reads changes', w => { w.step(r => { r.player.level = 3 }) }],
  ['every item leaves', w => { w.step(r => { r.units.clear() }) }],
  ['items come back', w => { w.step((r, mk) => { r.units.push(mk({}, 1), mk({}, 2)) }) }],
]

describe('end to end: model, engine, sink, representation, client', () => {
  it('SK3 SK8 SK9 SK21 SK22 RC5 RC6 after each step the places hold the projections, a client follows in one batch at most, and one that joins late agrees', () => {
    const w = world({ units: [0, 1, 2, 3, 4].map(i => unitInput(i)) })
    const r = setup()
    const views = PLACES.map(([place, c]) => {
      const sink = r.output.sink(place, c.terminal.kind === 'group' ? groupForm : undefined)
      return { place, chain: c, view: w.engine.define(w.root.units, c, sink) }
    })

    const settle = (): number => {
      expect(w.flush().faults).toEqual([])
      const before = r.batches.length
      r.output.commit()
      // (a) the snapshot at each place is the content of its projection, written by its form
      for (const v of views) {
        const content = v.view.content()
        expect(contentDiff(content, w.engine.recompute(v.view))).toBeNull()
        const expected = content.kind === 'scalar'
          ? content.value
          : content.entries.map(e => asWritten(v.chain.terminal.kind === 'group' ? { key: String(e.key), values: e.row } : e.row))
        expect([v.place, snapAt(r, v.place)]).toEqual([v.place, expected])
        if (content.kind === 'list') expect(idsAt(r, v.place)).toEqual(content.entries.map(e => rid(v.place, String(e.key))))
      }
      return r.batches.length - before
    }

    // (d) one batch per flush at most
    expect(settle()).toBe(1)
    const early = join(r)
    early.check()
    let late: Client | undefined
    for (let i = 0; i < steps.length; i++) {
      const [name, step] = steps[i]
      step(w)
      const batches = settle()
      expect([name, batches]).toEqual([name, name === 'nothing that a projection reads changes' ? 0 : 1])
      early.check()
      late?.check()
      if (name === 'every item leaves') {
        expect(['/sorted', '/plain', '/groups'].map(place => idsAt(r, place))).toEqual([[], [], []])
        expect([r.c.root.count, r.c.root.sum]).toEqual([0, 0])
        expect(late).toBeDefined()
        for (const client of [early, late!]) expect(client.contents()).toEqual([[], 0, [], 0, []])
      }
      // HY3: a client that joins late
      if (i === 4) {
        late = join(r)
        late.check()
      }
    }
    expect(late).toBeDefined()
  })
})
