/**
 * The `list` terminal and what it hands out (spec/VIEWS.md sections 7 and 8: OP-L1 to OP-L6, OUT1 to OUT3, OUT5), and
 * the stateless recomputation of a list (section 14, RC1 to RC5). A `reverse` of the source is the re-rank's
 * (`fallbacks.test.ts`, lot L2b3).
 */
import { createEngine, ProjectionInternalError, stateOf } from '../src/core'
import {
  chain, contentDiff, economyErrors, escapeSeg, expectCoherent, keep, keysOf, listOf, names, plainList, recSink, rowOf, shape,
  thrown, Unit, unitInput, world,
} from './rig'
import type { Chain, UnitInput, World } from './rig'

const withScores = (scores: number[]): UnitInput[] => scores.map((s, i) => unitInput(i, { score: s }))
const byScore = (dir?: 1 | -1): Chain => plainList((row: any) => row.score, dir)
const at = (key: string): string => `/${escapeSeg(key)}`

/** The premise on Crafter (T5): one move past two elements or more is one round trip of that element through the limbo. */
function expectRoundTrip(w: World, id: string): void {
  const p = w.batches[w.batches.length - 1].patches as readonly any[]
  expect(p.map(x => x.op)).toEqual(['move', 'move'])
  expect(p[0].from).toBe(`/units${at(id)}`)
  expect(p[0].path.startsWith('/$limbo/')).toBe(true)
  expect([p[1].from, p[1].path]).toEqual([p[0].path, `/units${at(id)}`])
}

describe('order (OP-L1, OP-L2, OP-L3)', () => {
  it('OP-L1 OP-L2 without a sort key the list reads in source order', () => {
    const w = world({ units: 5 })
    const d = w.define(plainList())
    w.flush()
    expect(names(d.view.content())).toEqual(['u0', 'u1', 'u2', 'u3', 'u4'])
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('OP-L2 OP-L6 a sort key ascending, and descending with dir -1, at the build', () => {
    const w = world({ units: withScores([30, 10, 50, 20]) })
    const up = w.define(byScore())
    const down = w.define(byScore(-1))
    const explicit = w.define(byScore(1))
    w.flush()
    expect(names(up.view.content())).toEqual(['u1', 'u3', 'u0', 'u2'])
    expect(names(down.view.content())).toEqual(['u2', 'u0', 'u3', 'u1'])
    expect(names(explicit.view.content())).toEqual(names(up.view.content()))
  })

  it('OP-L2 OP-L6 equal sort keys read in source order, in both directions', () => {
    const w = world({ units: withScores([2, 1, 2, 1, 2]) })
    const up = w.define(byScore(1))
    const down = w.define(byScore(-1))
    w.flush()
    expect(names(up.view.content())).toEqual(['u1', 'u3', 'u0', 'u2', 'u4'])
    expect(names(down.view.content())).toEqual(['u0', 'u2', 'u4', 'u1', 'u3'])
  })

  it('OP-L2 OP-L4 the ties follow the source order after the source changes: an arrival, then a move', () => {
    const w = world({ units: withScores([1, 1, 1]) })
    const d = w.define(byScore())
    w.flush()
    w.go(r => { r.units.insert(1, w.c.create(Unit, unitInput(9, { score: 1 }))) })
    expect(names(d.view.content())).toEqual(['u0', 'u9', 'u1', 'u2'])
    w.go(r => { r.units.move(3, 0) })
    const id = w.idOfUnit(0)
    expectRoundTrip(w, id)
    expect(names(d.view.content())).toEqual(['u2', 'u0', 'u9', 'u1'])
    expect(d.sink.lastPatches()).toEqual([{ op: 'move', from: at(id), path: at(id), after: null }])
    expectCoherent(w, d)
  })

  it('OP-L3 a number before a string; numbers by value; strings by code unit; -0 equals 0', () => {
    const keys: Array<number | string> = [30, 'a', 5, 'B', -0, 0, 'b']
    const w = world({ units: 7 })
    const k = (row: any): number | string => keys[Number(row.name.slice(1))]
    const up = w.define(plainList(k))
    const down = w.define(plainList(k, -1))
    w.flush()
    expect(names(up.view.content())).toEqual(['u4', 'u5', 'u2', 'u0', 'u3', 'u1', 'u6'])
    expect(names(down.view.content())).toEqual(['u6', 'u1', 'u3', 'u0', 'u2', 'u4', 'u5'])
  })

  it.each([[NaN], [null], [undefined], [true], [{}], [[]], [Symbol('x')]])('OP-L3 AT2 a sort key that is %p is a fault of kind bad-sort-key', bad => {
    const w = world({ units: 3 })
    const { view, sink } = w.define(plainList((row: any) => (row.name === 'u1' ? (bad as any) : 1)))
    const rep = w.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'bad-sort-key', stage: 'terminal', internal: false })
    expect(rep.faults[0].key).toBe(w.idOfUnit(1))
    expect(view.state).toBe('invalid')
    expect(sink.calls).toEqual([])
  })

  it('OP-L3 AT2 a bad sort key on the delta path: no patch', () => {
    const w = world({ units: withScores([1, 2, 3]) })
    const d = w.define(plainList((row: any) => (row.score > 100 ? NaN : row.score)))
    w.flush()
    const rep = w.go(r => { r.units.at(0).score = 2.5; r.units.at(1).score = 500 })
    expect(rep.faults.map(f => f.kind)).toEqual(['bad-sort-key'])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.view.state).toBe('invalid')
  })
})

describe('what a list hands out (OUT1, OUT2, OUT5)', () => {
  it('OUT1 OUT5 the build assigns the whole content once, as a $list state in order; no patch', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    const state = { $list: w.ids().map((id, i) => ({ $id: id, value: { name: `u${i}`, score: (i + 1) * 10, group: `g${i}` } })) }
    expect(d.sink.calls).toEqual([{ kind: 'assign', state, date: undefined }])
    expect(stateOf(d.view.content())).toEqual(state)
    const given = (d.sink.calls[0] as any).state.$list.map((e: any) => e.value)
    ;(d.view.content() as any).entries.forEach((e: any, i: number) => expect(e.row).toBe(given[i]))
  })

  it('OUT1 an empty list is assigned empty at the build', () => {
    const w = world({ units: 0 })
    const d = w.define(plainList())
    w.flush()
    expect(d.sink.calls).toEqual([{ kind: 'assign', state: { $list: [] }, date: undefined }])
    expect([d.view.state, d.view.held]).toEqual(['live', 0])
  })

  it('OUT2 OUT3 an arrival at the head carries after: null, the path of the key and the row', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { r.units.unshift(w.c.create(Unit, unitInput(9))) })
    expect(d.sink.lastPatches()).toEqual([{ op: 'add', path: at(w.idOfUnit(0)), value: { name: 'u9', score: 100, group: 'g0' }, after: null }])
    expectCoherent(w, d)
  })

  it('OUT3 an arrival in the middle carries after: the key of its left neighbour', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { r.units.insert(2, w.c.create(Unit, unitInput(9))) })
    expect(d.sink.lastPatches()).toEqual([expect.objectContaining({ op: 'add', path: at(w.idOfUnit(2)), after: w.idOfUnit(1) })])
    expectCoherent(w, d)
  })

  it('OUT3 an arrival at the tail carries after: the key of the last member', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9))) })
    expect(d.sink.lastPatches()).toEqual([expect.objectContaining({ op: 'add', path: at(w.idOfUnit(3)), after: w.idOfUnit(2) })])
    expectCoherent(w, d)
  })

  it('OUT2 OUT3 several arrivals in one flush leave in an order the sink can apply', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => {
      r.units.unshift(w.c.create(Unit, unitInput(7)))
      r.units.insert(2, w.c.create(Unit, unitInput(8)))
      r.units.push(w.c.create(Unit, unitInput(9)))
    })
    expectCoherent(w, d)
    expect(names(d.view.content())).toEqual(['u7', 'u0', 'u8', 'u1', 'u2', 'u9'])
  })

  it('OUT2 OP-L4 a leaver is one remove', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    const id = w.idOfUnit(1)
    w.go(r => { r.units.splice(1, 1) })
    expect(d.sink.lastPatches()).toEqual([{ op: 'remove', path: at(id) }])
  })

  it('OUT2 OUT3 a row change is one replace of the whole row, nothing for the order and nothing under the row', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { r.units.at(2).score = 1 })
    expect(d.sink.lastPatches()).toEqual([{ op: 'replace', path: at(w.idOfUnit(2)), value: { name: 'u2', score: 1, group: 'g2' } }])
    expect((d.sink.lastPatches()[0] as any).value).toBe((d.view.content() as any).entries[2].row)
    expect(d.sink.moves + d.sink.reorders).toBe(0)
  })

  it('OUT3 a leaf that the row does not read emits nothing at all', () => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { r.units.at(1).on = !r.units.at(1).on; r.units.at(0).sub.n = 8 })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectCoherent(w, d)
  })

  it('OUT2 the path of a key is escaped, after carries the key as it is', () => {
    const e = createEngine()
    const sink = recSink()
    const p = e.define('/units', chain([], listOf()), sink)
    const item = (id: string, n: number): any => ({ $id: id, n })
    e.load('/units', { $list: [{ $id: 'a/b~c', value: item('a/b~c', 1) }] })
    e.flush()
    e.feed({ patches: [{ op: 'add', path: '/units/z', value: item('z', 2), after: 'a/b~c' }] })
    e.feed({ patches: [{ op: 'replace', path: '/units/a~1b~0c/n', value: 3 }] })
    e.flush()
    expect(sink.lastPatches()).toHaveLength(2)
    expect(sink.lastPatches()).toEqual(expect.arrayContaining([
      { op: 'add', path: '/z', value: item('z', 2), after: 'a/b~c' },
      { op: 'replace', path: '/a~1b~0c', value: item('a/b~c', 3) },
    ]))
    expect(sink.errors).toEqual([])
    expect(keysOf(p.content())).toEqual(['a/b~c', 'z'])
  })

  it('OUT1 one call per projection and per flush, a patch call, never both', () => {
    const w = world({ units: 4 })
    const d = w.define(byScore())
    w.flush()
    w.go(r => { r.units.at(0).score = 100; r.units.at(1).score = 1; r.units.push(w.c.create(Unit, unitInput(9))); r.units.splice(2, 1) })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch'])
    expectCoherent(w, d)
  })
})

describe('the delta path of a list (OP-L4, OP-L5, OUT3)', () => {
  it('OP-L4 a sort key change moves one member: one replace and one move for that key, nothing for the others', () => {
    const w = world({ units: withScores([10, 20, 30, 40]) })
    const d = w.define(byScore())
    w.flush()
    const id = w.idOfUnit(0)
    w.go(r => { r.units.at(0).score = 35 })
    const p = d.sink.lastPatches()
    expect(p.map(x => x.op).sort()).toEqual(['move', 'replace'])
    expect(p.find(x => x.op === 'move')).toEqual({ op: 'move', from: at(id), path: at(id), after: w.idOfUnit(2) })
    expect(p.find(x => x.op === 'replace')).toMatchObject({ path: at(id) })
    expect(names(d.view.content())).toEqual(['u1', 'u2', 'u0', 'u3'])
    expectCoherent(w, d)
  })

  it('OUT3 one re-placed member that lands where it was emits no move', () => {
    const w = world({ units: withScores([10, 20, 30]) })
    const d = w.define(byScore())
    w.flush()
    w.go(r => { r.units.at(1).score = 25 })
    expect(d.sink.lastPatches()).toEqual([expect.objectContaining({ op: 'replace', path: at(w.idOfUnit(1)) })])
    expectCoherent(w, d)
  })

  it('OP-L4 a descending list moves the member the other way', () => {
    const w = world({ units: withScores([10, 20, 30, 40]) })
    const d = w.define(byScore(-1))
    w.flush()
    w.go(r => { r.units.at(3).score = 5 })
    expect(names(d.view.content())).toEqual(['u2', 'u1', 'u0', 'u3'])
    expectCoherent(w, d)
  })

  it('OP-L4 OUT3 an item moved inside the source is one move in the list though its row did not change', () => {
    const w = world({ units: 5 })
    const d = w.define(plainList())
    w.flush()
    const id = w.idOfUnit(0)
    w.go(r => { r.units.move(0, 3) })
    expectRoundTrip(w, id)
    expect(names(d.view.content())).toEqual(['u1', 'u2', 'u3', 'u0', 'u4'])
    expect(d.sink.lastPatches()).toEqual([{ op: 'move', from: at(id), path: at(id), after: w.idOfUnit(2) }])
    expectCoherent(w, d)
  })

  it('OP-L4 an item moved in the source whose sort key is unique does not move in a sorted list', () => {
    const w = world({ units: withScores([10, 20, 30, 40]) })
    const d = w.define(byScore())
    w.flush()
    const id = w.idOfUnit(0)
    w.go(r => { r.units.move(0, 3) })
    expectRoundTrip(w, id)
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(names(d.view.content())).toEqual(['u0', 'u1', 'u2', 'u3'])
  })

  it('OUT3 a key that leaves and comes back elsewhere within one flush stays: no add, no remove, one move', () => {
    const w = world({ units: 5 })
    const d = w.define(plainList())
    w.flush()
    const id = w.idOfUnit(1)
    w.step(r => { const [u] = r.units.splice(1, 1); r.others.push(u) })
    w.step(r => { const [u] = r.others.splice(0, 1); r.units.insert(3, u) })
    w.flush()
    expect(d.sink.lastPatches().filter(p => (p as any).path === at(id)).map(p => p.op)).toEqual(['move'])
    expect(names(d.view.content())).toEqual(['u0', 'u2', 'u3', 'u1', 'u4'])
    expectCoherent(w, d)
  })

  it('OP-L4 a key moved to another collection is a leaver, moved in is an arrival', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList())
    w.flush()
    w.go(r => { const [u] = r.units.splice(2, 1); r.others.push(u) })
    expect(names(d.view.content())).toEqual(['u0', 'u1', 'u3'])
    w.go(r => { const [u] = r.others.splice(0, 1); r.units.unshift(u) })
    expect(names(d.view.content())).toEqual(['u2', 'u0', 'u1', 'u3'])
    expectCoherent(w, d)
  })

  it('OUT3 per key and per flush the patches follow the economy rules (a mixed batch on a sorted list)', () => {
    const w = world({ units: withScores([10, 20, 30, 40, 50, 60]) })
    const d = w.define(byScore())
    w.flush()
    const before = keysOf(d.view.content())
    w.go(r => {
      r.units.at(0).score = 45; r.units.at(1).score = 21; r.units.at(5).score = 1
      r.units.splice(3, 1); r.units.push(w.c.create(Unit, unitInput(9, { score: 35 })))
    })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch'])
    expect(economyErrors(d.sink.lastPatches(), 'delta', before, keysOf(d.view.content()))).toEqual([])
    expect(names(d.view.content())).toEqual(['u5', 'u1', 'u2', 'u9', 'u0', 'u4'])
    expectCoherent(w, d)
  })

  it('OUT3 a batch that re-places most members of a sorted list stays moves: no reorder on the delta path', () => {
    const w = world({ units: withScores(Array.from({ length: 20 }, (_, i) => i)) })
    const d = w.define(byScore())
    w.flush()
    w.go(r => { for (let i = 0; i < 20; i++) r.units.at(i).score = (i * 7) % 20 })
    expect(d.sink.reorders).toBe(0)
    expect(economyErrors(d.sink.lastPatches(), 'delta', w.ids(), keysOf(d.view.content()))).toEqual([])
    expect((d.view.content() as any).entries.map((e: any) => e.row.score)).toEqual(Array.from({ length: 20 }, (_, i) => i))
    expectCoherent(w, d)
  })

  it('OP-L5 on the delta path the sort key is computed for the dirty keys only', () => {
    const w = world({ units: Array.from({ length: 60 }, (_, i) => unitInput(i, { score: i * 3 })) })
    const sk = jest.fn((row: any) => row.score)
    const d = w.define(chain([shape(rowOf)], listOf(sk)))
    w.flush()
    sk.mockClear()
    w.go(r => { r.units.at(10).score = 1000; r.units.push(w.c.create(Unit, unitInput(99, { score: 7 }))) })
    expect(sk).toHaveBeenCalledTimes(2)
    expectCoherent(w, d)
  })
})

describe('the stateless recomputation of a list (RC1 to RC5)', () => {
  const unit = (id: string, score: number): any => ({ $id: id, score })
  const wire = (): any => ({ $list: [['a', 3], ['b', 1], ['c', 3], ['d', 2]].map(([id, s]) => ({ $id: id, value: unit(id as string, s as number) })) })
  const sorted = (dir?: 1 | -1): Chain => chain([keep((u: any) => u.score > 1)], listOf((u: any) => u.score, dir))
  const bare = (ch: Chain, context?: unknown) => {
    const calls: unknown[] = []
    const traces: unknown[] = []
    const e = createEngine({ trace: t => { traces.push(t) } })
    const sink = { assign: (s: unknown) => { calls.push(s) }, patch: (s: unknown) => { calls.push(s) } }
    const p = e.define('/units', ch, sink, context)
    return { e, p, calls, traces }
  }

  it('RC1 RC3 RC4 recompute of an unbuilt projection computes from the copy: head, then a stable sort; no sink, no trace, no state', () => {
    const { e, p, calls, traces } = bare(sorted(-1))
    e.load('/units', wire())
    const c: any = e.recompute(p)
    expect(c.kind).toBe('list')
    expect(c.entries.map((x: any) => x.key)).toEqual(['a', 'c', 'd'])
    expect(c.entries.map((x: any) => x.row)).toEqual([unit('a', 3), unit('c', 3), unit('d', 2)])
    expect([p.state, p.held, calls.length, traces.length]).toEqual(['unbuilt', 0, 0, 0])
  })

  it('RC1 RC5 recompute reads no dirty set and changes none: the flush that follows still delivers the delta', () => {
    const { e, p, calls } = bare(sorted())
    e.load('/units', wire())
    e.flush()
    e.feed({ patches: [{ op: 'replace', path: '/units/b/score', value: 5 }] })
    expect((e.recompute(p) as any).entries.map((x: any) => x.key)).toEqual(['d', 'a', 'c', 'b'])
    expect((p.content() as any).entries.map((x: any) => x.key)).toEqual(['d', 'a', 'c'])
    expect(calls).toHaveLength(1)
    e.flush()
    expect(calls).toHaveLength(2)
    expect(contentDiff(p.content(), e.recompute(p))).toBeNull()
  })

  it('RC2 recompute uses the context of the projection, and the functions of a chain given to it', () => {
    const { e, p } = bare(chain([keep((u: any, c: any) => u.score >= c.min)], listOf()), { min: 3 })
    e.load('/units', wire())
    expect(keysOf(e.recompute(p))).toEqual(['a', 'c'])
    const other = chain([keep((u: any, c: any) => u.score < c.min), shape((u: any) => u.score)], listOf())
    expect(e.recompute(p, other)).toEqual({ kind: 'list', entries: [{ key: 'b', row: 1 }, { key: 'd', row: 2 }] })
    expect(p.chain.head).toHaveLength(1)
  })

  it('RC4 a fault is thrown to the caller as it comes, and the projection is not touched', () => {
    const boom = new Error('boom')
    let fail = false
    const { e, p } = bare(chain([shape((u: any) => { if (fail) throw boom; return u.score })], listOf()))
    e.load('/units', wire())
    e.flush()
    fail = true
    expect(thrown(() => e.recompute(p))).toBe(boom)
    expect([p.state, p.held]).toEqual(['live', 4])
  })

  it('RC4 recompute with a source not present throws lifecycle', () => {
    const { e, p } = bare(sorted())
    const err = thrown(() => e.recompute(p))
    expect(err).toBeInstanceOf(ProjectionInternalError)
    expect(err.kind).toBe('lifecycle')
  })

  it('RC5 after each flush the content and the recomputation hold the same keys in the same order and equal rows', () => {
    const w = world({ units: withScores([3, 1, 2, 3, 1]) })
    const d = w.define(chain([keep((u: any) => u.on), shape(rowOf)], listOf((r: any) => r.score, -1)))
    w.flush()
    w.go(r => { r.units.at(1).on = true; r.units.at(0).score = 1 })
    expectCoherent(w, d)
    w.go(r => { r.units.splice(2, 1); r.units.unshift(w.c.create(Unit, unitInput(8, { score: 3 }))) })
    expectCoherent(w, d)
    expect(keysOf(d.view.content())).toEqual(keysOf(w.engine.recompute(d.view)))
    expect(names(d.view.content())).toEqual(['u8', 'u0', 'u1', 'u4'])
  })
})
