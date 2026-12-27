/**
 * A Map source (spec/VIEWS.md SR8, KY1, FD3, FD4): the slot is the map key, the key of a row stays the `$id` of the
 * item. Built and kept by deltas, for `list` (in the order of insertion), `count`, `sum` and `group`.
 */
import { createEngine } from '../src/core'
import type { Chain, Patch } from '../src/core'
import { exactSum } from './exact-sum'
import {
  chain, countAgg, countOf, cutDeltas, expectCoherent, groupOf, idOf, listOf, plainList, recSink, sumAgg, sumOf, Unit,
  unitInput, valueOf, walkWire, world,
} from './rig'
import type { FlushReport, Projection, World } from './rig'

const score = (x: any): number => x.score
const reportOf = (rep: FlushReport, v: Projection): any => rep.projections.find(p => p.projection === v)
const byX = groupOf((x: any) => x.group, [countAgg, sumAgg(score)])
const entries = (p: Projection): unknown[] => (p.content() as any).entries.map((e: any) => [e.key, e.row])
const keys = (p: Projection): unknown[] => (p.content() as any).entries.map((e: any) => e.key)
/** the `$id`s of a Map of the model, in the order its wire holds them */
const idsOf = (w: World, path = '/byKey'): string[] => walkWire(w.c.getHydration().state, path).$map.map((c: any) => c.value.$id)

const fill = (w: World) => w.go((r, mk) => {
  r.byKey.set('a', mk({ score: 10, group: 'x' }, 1))
  r.byKey.set('b', mk({ score: 20, group: 'y' }, 2))
  r.byKey.set('c/d', mk({ score: 30, group: 'x' }, 3))
})
const byKey = (r: any) => r.byKey

function filled() {
  const w = world({ units: 0 })
  fill(w)
  return w
}

describe('a Map source of a container', () => {
  it('SR8 AD1 count, sum, group and list are built from the Map, the keys of the rows being the ids', () => {
    const w = filled()
    const c = w.define(chain([], countOf), { source: byKey })
    const s = w.define(chain([], sumOf(score)), { source: byKey })
    const g = w.define(chain([], byX), { source: byKey })
    const l = w.define(plainList(), { source: byKey })
    w.flush()
    expect([c.view.path, c.view.held, valueOf(c.view.content()), valueOf(s.view.content())]).toEqual(['/byKey', 3, 3, 60])
    expect(entries(g.view)).toEqual([['x', [2, 40]], ['y', [1, 20]]])
    expect(keys(l.view)).toEqual(idsOf(w))
    expect(l.sink.keys()).toEqual(idsOf(w))
    for (const d of [c, s, g, l]) expectCoherent(w, d)
  })

  it('SR8 OP-L2 a list over a Map with a sort key', () => {
    const w = filled()
    const l = w.define(plainList((r: any) => r.score, -1), { source: byKey })
    w.flush()
    expect((l.view.content() as any).entries.map((e: any) => e.row.score)).toEqual([30, 20, 10])
    w.go(r => { r.byKey.get('a').score = 25 })
    expect((l.view.content() as any).entries.map((e: any) => e.row.score)).toEqual([30, 25, 20])
    expectCoherent(w, l)
  })

  it('SR8 FD3 FD4 writes under two slots are two dirty keys on the delta path: the sum and the list follow', () => {
    const w = filled()
    const s = w.define(chain([], sumOf(score)), { source: byKey })
    const l = w.define(plainList(), { source: byKey })
    w.flush()
    const rep = w.go(r => { r.byKey.get('b').score = 25; r.byKey.get('c/d').sub.n = 9 })
    expect(reportOf(rep, s.view)).toMatchObject({ path: 'delta', derived: 2, patches: 1 })
    expect(reportOf(rep, l.view)).toMatchObject({ path: 'delta', derived: 2, patches: 1 })
    expect(valueOf(s.view.content())).toBe(65)
    expectCoherent(w, s)
    expectCoherent(w, l)
  })

  it('SR8 a value replaced at a key is a leaver and an arrival', () => {
    const w = filled()
    const g = w.define(chain([], byX), { source: byKey })
    const l = w.define(plainList(), { source: byKey })
    w.flush()
    const oldId = idOf(w.root.byKey.get('a'))
    w.takeTraces()
    w.go((r, mk) => { r.byKey.set('a', mk({ score: 5, group: 'z' }, 4)) })
    const newId = idOf(w.root.byKey.get('a'))
    expect(entries(g.view)).toEqual([['x', [1, 30]], ['y', [1, 20]], ['z', [1, 5]]])
    const d = cutDeltas(w, l.view)
    expect(d.map(x => [x.key, x.old === null, x.cur === null]).sort()).toEqual([[newId, true, false], [oldId, false, true]].sort())
    expect(keys(l.view)).toEqual(idsOf(w))
    expectCoherent(w, g)
    expectCoherent(w, l)
  })

  it('SR8 FD3 a key deleted is a leaver, a key added is an arrival at the end', () => {
    const w = filled()
    const c = w.define(chain([], countOf), { source: byKey })
    const l = w.define(plainList(), { source: byKey })
    w.flush()
    w.go(r => { r.byKey.delete('b') })
    expect(valueOf(c.view.content())).toBe(2)
    expect(l.sink.lastPatches().map(p => p.op)).toEqual(['remove'])
    w.go((r, mk) => { r.byKey.set('e', mk({}, 5)) })
    expect(valueOf(c.view.content())).toBe(3)
    expect(l.sink.lastPatches().map(p => p.op)).toEqual(['add'])
    expect(keys(l.view)).toEqual(idsOf(w))
    expectCoherent(w, l)
  })

  it('SR8 IN1 an item moved from one slot to another stays a member: one consolidated delta per key, no add, no remove', () => {
    const w = filled()
    const s = w.define(chain([], sumOf(score)), { source: byKey })
    const l = w.define(plainList(), { source: byKey })
    w.flush()
    const id = idOf(w.root.byKey.get('a'))
    w.takeTraces()
    const rep = w.go(r => { const u = r.byKey.get('a'); r.byKey.delete('a'); r.byKey.set('z', u) })
    expect(rep.faults).toEqual([])
    expect(cutDeltas(w, s.view)).toEqual([])
    expect(s.sink.calls).toHaveLength(1)
    expect(s.view.held).toBe(3)
    expect(l.sink.lastPatches().filter((p: any) => p.path === `/${id}` && p.op !== 'move')).toEqual([])
    expect(keys(l.view)).toEqual(idsOf(w))
    expectCoherent(w, s)
    expectCoherent(w, l)
  })

  it('SR8 FD3 a slot whose key holds "/" or "~" is read back from its escaped form', () => {
    const w = world({ units: 0 })
    w.go((r, mk) => { r.byKey.set('a~b/c', mk({ score: 7 }, 1)) })
    const s = w.define(chain([], sumOf(score)), { source: byKey })
    w.flush()
    const rep = w.go(r => { r.byKey.get('a~b/c').score = 8 })
    expect(reportOf(rep, s.view)).toMatchObject({ path: 'delta', derived: 1 })
    expect(valueOf(s.view.content())).toBe(8)
  })

  it('SR8 a Map with number keys', () => {
    const w = world({ units: 0 })
    w.go((r, mk) => { r.byNum.set(5, mk({ score: 1 }, 1)); r.byNum.set(12, mk({ score: 2 }, 2)) })
    const s = w.define(chain([], sumOf(score)), { source: r => r.byNum })
    const l = w.define(plainList(), { source: r => r.byNum })
    w.flush()
    expect(valueOf(s.view.content())).toBe(3)
    const rep = w.go(r => { r.byNum.get(12).score = 20 })
    expect(reportOf(rep, s.view)).toMatchObject({ path: 'delta', derived: 1 })
    expect(valueOf(s.view.content())).toBe(21)
    w.go(r => { r.byNum.delete(5) })
    expect(valueOf(s.view.content())).toBe(20)
    expect(keys(l.view)).toEqual(idsOf(w, '/byNum'))
    expectCoherent(w, s)
    expectCoherent(w, l)
  })

  it('SR8 FD3 a write to a list of the same root is nothing for a projection of the Map', () => {
    const w = world({ units: 2 })
    fill(w)
    const c = w.define(chain([], countOf), { source: byKey })
    w.flush()
    const rep = w.go(r => { r.units.at(0).score = 4; r.units.push(w.c.create(Unit, unitInput(9))) })
    expect(reportOf(rep, c.view)).toMatchObject({ path: 'idle', derived: 0 })
    expect(valueOf(c.view.content())).toBe(3)
  })
})

describe('a Map source on a bare core (FD4: a dirty slot gives up to two keys)', () => {
  const item = (id: string, v: number): any => ({ $id: id, v })
  const wire = (): any => ({ $map: [{ $key: 'a', value: item('u1', 0.1) }, { $key: 'b', value: item('u2', 0.2) }, { $key: 'c', value: item('u3', 0.3) }] })
  const bare = (ch: Chain) => {
    const traced: any[] = []
    const e = createEngine({ trace: t => { if (t.at === 'cut') traced.push(...t.deltas) } })
    const sink = recSink()
    const p = e.define('/m', ch, sink)
    e.load('/m', wire())
    e.flush()
    const feed = (...patches: Patch[]) => { e.feed({ patches }); return e.flush() }
    return { e, p, sink, traced, feed }
  }
  const sumV = chain([], sumOf((x: any) => x.v))

  it('SR8 FD4 IN1 a slot whose item is replaced by another id: the old key leaves and the new one arrives', () => {
    const t = bare(chain([], listOf()))
    const rep = t.feed({ op: 'replace', path: '/m/b', value: item('u9', 9) })
    expect(rep.projections[0]).toMatchObject({ path: 'delta' })
    expect(t.traced.map(d => [d.key, d.old === null, d.cur === null]).sort()).toEqual([['u2', false, true], ['u9', true, false]])
    expect(keys(t.p)).toEqual(['u1', 'u9', 'u3'])
    expect(t.sink.errors).toEqual([])
  })

  it('SR8 FD4 RC5 two items swapped by replaces alone: the list reads the new order of the Map, as recompute does', () => {
    const t = bare(chain([], listOf()))
    const rep = t.feed(
      { op: 'replace', path: '/m/b', value: item('u9', 9) },
      { op: 'replace', path: '/m/a', value: item('u2', 0.2) },
      { op: 'replace', path: '/m/b', value: item('u1', 0.1) },
    )
    expect(rep.faults).toEqual([])
    expect(t.p.held).toBe(3)
    expect(keys(t.p)).toEqual(['u2', 'u1', 'u3'])
    expect(t.sink.entries.map(e => e.key)).toEqual(['u2', 'u1', 'u3'])
    expect((t.e.recompute(t.p) as any).entries.map((e: any) => e.key)).toEqual(['u2', 'u1', 'u3'])
    expect(t.sink.errors).toEqual([])
  })

  it('SR8 FD4 IN1 an item moved to another slot: no delta for its key, the sum unchanged', () => {
    const t = bare(sumV)
    const rep = t.feed(
      { op: 'move', from: '/m/a', path: '/$limbo/1' },
      { op: 'move', from: '/$limbo/1', path: '/m/z', after: 'c' },
    )
    expect(rep.faults).toEqual([])
    expect(t.traced).toEqual([])
    expect(t.sink.calls).toHaveLength(1)
    expect([t.p.held, valueOf(t.p.content())]).toEqual([3, exactSum([0.1, 0.2, 0.3])])
  })

  it('SR8 FD4 two items that swap their slots both stay members', () => {
    const t = bare(chain([], listOf()))
    const rep = t.feed(
      { op: 'move', from: '/m/a', path: '/$limbo/1' },
      { op: 'move', from: '/m/b', path: '/$limbo/2' },
      { op: 'move', from: '/$limbo/1', path: '/m/b', after: null },
      { op: 'move', from: '/$limbo/2', path: '/m/a', after: 'b' },
    )
    expect(rep.faults).toEqual([])
    expect(t.traced).toEqual([])
    expect(t.p.held).toBe(3)
    expect(keys(t.p)).toEqual(['u1', 'u2', 'u3'])
    expect(t.sink.entries.map(e => e.key)).toEqual(['u1', 'u2', 'u3'])
    expect(t.sink.errors).toEqual([])
  })

  it('SR8 FD3 OP-L2 add with after places the arrival in the order of the Map', () => {
    const t = bare(chain([], listOf()))
    t.feed({ op: 'add', path: '/m/d', value: item('u4', 4), after: 'a' })
    expect(keys(t.p)).toEqual(['u1', 'u4', 'u2', 'u3'])
    expect(t.sink.lastPatches()).toEqual([{ op: 'add', path: '/u4', value: item('u4', 4), after: 'u1' }])
  })

  it('SR8 RC1 RC3 recompute of a count and a sum over a Map, unbuilt', () => {
    const e = createEngine()
    const c = e.define('/m', chain([], countOf), recSink())
    const s = e.define('/m', sumV, recSink())
    e.load('/m', wire())
    expect(e.recompute(c)).toEqual({ kind: 'scalar', value: 3 })
    expect(e.recompute(s)).toEqual({ kind: 'scalar', value: exactSum([0.1, 0.2, 0.3]) })
  })
})
