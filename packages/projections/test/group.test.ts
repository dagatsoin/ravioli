/**
 * The `group` terminal (spec/VIEWS.md section 7: OP-G1 to OP-G6, KY2; OP-S1 and OP-S2 per group; `trace` at `group`).
 * The row of a group is the frozen array of its aggregate values, in the order of `aggs`.
 */
import { createEngine, ProjectionInternalError } from '../src/core'
import type { Chain } from '../src/core'
import { exactSum } from './exact-sum'
import {
  chain, contentDiff, countAgg, cutDeltas, DeltaChecker, economyErrors, expectCoherent, groupOf, keep, keysOf, recSink, rowOf, shape,
  sumAgg, thrown, Unit, unitInput, world,
} from './rig'
import type { UnitInput } from './rig'

const score = (x: any): number => x.score
const byGroup = (x: any): string => x.group
const countSum = groupOf(byGroup, [countAgg, sumAgg(score)])
const rowsOf = (c: any): any[] => c.entries.map((e: any) => e.row)
/** the group keys as `content()` gives them, in their kind */
const keysList = (c: any): unknown[] => c.entries.map((e: any) => e.key)
const entries = (c: any): unknown[] => c.entries.map((e: any) => [e.key, e.row])
const mk = (groups: string[], scores?: number[]): UnitInput[] => groups.map((g, i) => unitInput(i, { group: g, score: scores ? scores[i] : (i + 1) * 10 }))
const listWire = (items: any[]): any => ({ $list: items.map(v => ({ $id: v.$id, value: v })) })

/** A bare core with one projection on `/units`, loaded with items `{ $id: p<i>, g, v }` and flushed. */
function bare(items: Array<[unknown, unknown]>, ch: Chain) {
  const e = createEngine()
  const sink = recSink()
  const p = e.define('/units', ch, sink)
  e.load('/units', listWire(items.map(([g, v], i) => ({ $id: `p${i}`, g, v }))))
  const rep = e.flush()
  const write = (i: number, field: 'g' | 'v', value: unknown) => {
    e.feed({ patches: [{ op: 'replace', path: `/units/p${i}/${field}`, value }] })
    return e.flush()
  }
  return { e, p, sink, rep, write }
}
const sumByG = chain([], groupOf((x: any) => x.g, [sumAgg((x: any) => x.v)]))

describe('the rows of the groups (OP-G2, OP-G5, OP-G6, KY2)', () => {
  it('OP-G5 OP-G6 KY2 the row of a group is the frozen array of its aggregates; the groups ascend by group key', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    expect(entries(d.view.content())).toEqual([['g0', [2, 50]], ['g1', [2, 70]], ['g2', [2, 90]]])
    rowsOf(d.view.content()).forEach(r => expect(Object.isFrozen(r)).toBe(true))
    expectCoherent(w, d)
  })

  it('OP-G5 the order of aggs is the order of the row', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], groupOf(byGroup, [sumAgg(score), countAgg])))
    w.flush()
    expect(rowsOf(d.view.content())).toEqual([[50, 2], [70, 2], [90, 2]])
  })

  it('OP-G5 LC2 with an empty aggs the row of each group is an empty array', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], groupOf(byGroup, [])))
    w.flush()
    expect(entries(d.view.content())).toEqual([['g0', []], ['g1', []], ['g2', []]])
    w.go(r => { r.units.at(1).group = 'g2' })
    expect(d.sink.lastPatches()).toEqual([{ op: 'remove', path: '/g1' }])
  })

  it('OP-H7 OP-H4 a group needs no shape; held is the number of members of the head, not of groups', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    expect([d.view.state, d.view.held, keysOf(d.view.content()).length]).toEqual(['live', 6, 3])
  })

  it('OP-H1 a group behind a shape and a keep reads the result of the head', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([keep((u: any) => u.score > 10), shape(rowOf)], groupOf((r: any) => r.group, [sumAgg(score)])))
    w.flush()
    expect(entries(d.view.content())).toEqual([['g0', [40]], ['g1', [70]], ['g2', [90]]])
  })

  it('OUT1 OUT5 the build assigns the groups as a $list whose $id is the text of the key; the rows are the held rows', () => {
    const t = bare([[10, 1], [2, 2]], sumByG)
    expect(t.sink.calls).toEqual([{ kind: 'assign', state: { $list: [{ $id: '2', value: [2] }, { $id: '10', value: [1] }] }, date: undefined }])
    expect((t.p.content() as any).entries.map((e: any) => e.key)).toEqual([2, 10])
    expect(t.sink.rows()[0]).toBe((t.p.content() as any).entries[0].row)
  })

  it('OUT2 the path of a group key is escaped, after carries the key as it is', () => {
    const t = bare([['a/b~c', 1]], sumByG)
    t.e.feed({ patches: [{ op: 'add', path: '/units/n', value: { $id: 'n', g: 'z', v: 2 }, after: null }] })
    t.e.flush()
    expect(t.sink.lastPatches()).toEqual([{ op: 'add', path: '/z', value: [2], after: 'a/b~c' }])
    t.write(0, 'v', 5)
    expect(t.sink.lastPatches()).toEqual([{ op: 'replace', path: '/a~1b~0c', value: [5] }])
    expect(t.sink.errors).toEqual([])
  })
})

describe('a delta in the groups (OP-G3, OP-G4)', () => {
  it('OP-G3 an item changes group: the old side loses, the new side gains; one replace each', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    w.go(r => { r.units.at(0).group = 'g1' })
    expect(rowsOf(d.view.content())).toEqual([[1, 40], [3, 80], [2, 90]])
    expect([...d.sink.lastPatches()].sort((a: any, b: any) => (a.path < b.path ? -1 : 1))).toEqual([
      { op: 'replace', path: '/g0', value: [1, 40] },
      { op: 'replace', path: '/g1', value: [3, 80] },
    ])
    expectCoherent(w, d)
  })

  it('OP-G4 OUT2 a group appears: one add with after, the key of the group before it or null', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9, { group: 'g1b', score: 5 }))) })
    expect(d.sink.lastPatches()).toEqual([{ op: 'add', path: '/g1b', value: [1, 5], after: 'g1' }])
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(10, { group: 'a', score: 1 }))) })
    expect(d.sink.lastPatches()).toEqual([{ op: 'add', path: '/a', value: [1, 1], after: null }])
    expectCoherent(w, d)
  })

  it('OP-G4 a group with no member left has no row: one remove', () => {
    const w = world({ units: mk(['g0', 'g1', 'g1']) })
    const d = w.define(chain([], countSum))
    w.flush()
    w.go(r => { r.units.shift() })
    expect(d.sink.lastPatches()).toEqual([{ op: 'remove', path: '/g0' }])
    expect(keysOf(d.view.content())).toEqual(['g1'])
    expectCoherent(w, d)
  })

  it('OP-G4 a group created and emptied in the same flush emits nothing, no delta and no call', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], countSum))
    w.flush()
    w.takeTraces()
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9, { group: 'zz' }))) })
    w.step(r => { r.units.pop() })
    w.flush()
    expect(cutDeltas(w, d.view, 'group')).toEqual([])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.view.state).toBe('live')
  })

  it('OP-G4 IN1 a group emptied then filled in one flush is one delta, a replacement', () => {
    const w = world({ units: mk(['g0', 'g1', 'g2', 'g0', 'g1']) })
    const d = w.define(chain([], countSum))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(2).group = 'g1'; r.units.push(w.c.create(Unit, unitInput(9, { group: 'g2', score: 5 }))) })
    const g = cutDeltas(w, d.view, 'group').filter(x => x.key === 'g2')
    expect(g).toEqual([{ key: 'g2', old: [1, 30], cur: [1, 5] }])
    expect(d.sink.lastPatches().filter((p: any) => p.path === '/g2').map(p => p.op)).toEqual(['replace'])
    expectCoherent(w, d)
  })

  it('OP-G4 EQ1 a group emptied then filled with the same row is nothing', () => {
    const w = world({ units: mk(['g0', 'g1', 'g2']) })
    const d = w.define(chain([], countSum))
    w.flush()
    w.step(r => { r.units.at(2).group = 'g1' })
    w.step(r => { r.units.at(2).group = 'g2' })
    w.flush()
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(entries(d.view.content())).toEqual([['g0', [1, 10]], ['g1', [1, 20]], ['g2', [1, 30]]])
  })

  it('OP-G4 EQ1 a group whose aggregates did not change emits no delta, and keeps its row', () => {
    const w = world({ units: mk(['g0', 'g0', 'g1'], [10, 20, 5]) })
    const d = w.define(chain([], countSum))
    w.flush()
    const held = rowsOf(d.view.content())[0]
    w.takeTraces()
    w.go(r => { r.units.at(0).score = 15; r.units.at(1).score = 15 })
    expect(cutDeltas(w, d.view, 'group')).toEqual([])
    expect(d.sink.calls).toHaveLength(1)
    expect(rowsOf(d.view.content())[0]).toBe(held)
  })

  it('OP-G3 a count alone follows arrivals and leavers', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], groupOf(byGroup, [countAgg])))
    w.flush()
    w.go(r => { r.units.pop() })
    expect(rowsOf(d.view.content())).toEqual([[2], [2], [1]])
    expectCoherent(w, d)
  })
})

describe('trace at group (KY2, IN1, IN2, IN3, section 3)', () => {
  it('KY2 the delta of a group has the group key and the rows; old is the very row the assign handed out', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    expect(w.takeTraces()).toEqual([]) // a build is not traced
    const handed = (d.sink.calls[0] as any)?.state.$list[0].value
    w.go(r => { r.units.at(0).score = 11 })
    const traces = w.takeTraces()
    expect(traces.map(t => t.at)).toEqual(['cut', 'group'])
    expect(traces[0].deltas.map(x => x.key)).toEqual([w.idOfUnit(0)])
    expect(traces[1].deltas).toEqual([{ key: 'g0', old: [2, 50], cur: [2, 51] }])
    expect(traces[1].deltas[0].old).toBe(handed)
  })

  it('IN1 IN2 IN3 one delta per group per flush, old the row last emitted, never an equal row', () => {
    const w = world({ units: 9 })
    const d = w.define(chain([], countSum))
    w.flush()
    const chk = new DeltaChecker()
    chk.forget('v')
    let deltas = 0
    for (const step of [1, 2, 3, 4]) {
      w.go(r => { r.units.at(step).group = `g${step % 2}`; r.units.at(step + 1).score = step; r.units.at(0).score += 1 })
      for (const t of w.takeTraces()) { chk.check(t, () => 'v'); if (t.at === 'group') deltas += t.deltas.length }
    }
    expect(chk.errors).toEqual([])
    expect(deltas).toBeGreaterThan(3)
    expectCoherent(w, d)
  })

  it('section 3 the trace of the group is made before the sink is called', () => {
    const order: string[] = []
    const w = world({ units: 3, engine: { trace: t => { order.push(t.at) } } })
    const d = w.define(chain([], countSum))
    w.flush()
    const patch = d.sink.patch
    d.sink.patch = (p, date) => { order.push('sink'); patch(p, date) }
    w.go(r => { r.units.at(0).score = 1 })
    expect(order).toEqual(['cut', 'group', 'sink'])
  })

  it('section 3 a cut delta whose groups emit nothing traces the cut alone', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([], countSum))
    w.flush()
    w.takeTraces()
    w.go(r => { r.units.at(0).name = 'zz' })
    const traces = w.takeTraces()
    expect(traces.map(t => t.at)).toEqual(['cut'])
    expect(traces[0].deltas.map(x => x.key)).toEqual([w.idOfUnit(0)])
    expect(d.sink.calls).toHaveLength(1)
    expect(d.view.state).toBe('live')
  })

  it('section 3 AT1 a flush that faults at the terminal is not traced, at cut nor at group', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], groupOf((x: any) => (x.score > 100 ? 'big' : 1), [countAgg])))
    w.flush()
    w.takeTraces()
    const rep = w.go(r => { r.units.at(0).score = 200 })
    expect(rep.faults.map(f => f.kind)).toEqual(['bad-group-key'])
    expect(d.view.state).toBe('invalid')
    expect(w.takeTraces()).toEqual([])
  })
})

describe('the functions of a group (OP-H4)', () => {
  it('OP-H4 by and of are called once per derived item, on the head result, with no context', () => {
    const w = world({ units: 3 })
    const by = jest.fn((x: any) => x.g)
    const of = jest.fn((x: any) => x.s)
    const d = w.define(chain([shape((u: any) => ({ g: u.group, s: u.score }))], groupOf(by, [countAgg, sumAgg(of)])), { context: { c: 1 } })
    w.flush()
    expect(by.mock.calls.map(a => [a.length, a[0].s])).toEqual([[1, 10], [1, 20], [1, 30]])
    expect(of.mock.calls.map(a => [a.length, a[0].s])).toEqual([[1, 10], [1, 20], [1, 30]])
    by.mockClear()
    of.mockClear()
    w.step(r => { r.units.at(1).score = 1 })
    w.step(r => { r.units.at(1).score = 2 })
    w.flush()
    expect([by.mock.calls.length, of.mock.calls.length]).toEqual([1, 1])
    expect(d.view.state).toBe('live')
  })

  it('OP-H4 the sortKey of a group receives the group key and the aggregate values', () => {
    const w = world({ units: 6 })
    const seen: unknown[][] = []
    const d = w.define(chain([], groupOf(byGroup, [countAgg, sumAgg(score)], (k, v) => { seen.push([k, v]); return 0 })))
    w.flush()
    expect(seen.map(s => s[0]).sort()).toEqual(['g0', 'g1', 'g2'])
    expect(seen.find(s => s[0] === 'g0')![1]).toEqual([2, 50])
    expect([...seen].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))).toEqual(entries(d.view.content()))
  })

  /** A projection of the groups with a counted `sortKey`, built, its calls of the build checked and cleared. */
  const counted = (units: number | UnitInput[], groups: number) => {
    const w = world({ units })
    const sortKey = jest.fn((_k: number | string, _values: readonly number[]) => 0)
    const d = w.define(chain([], groupOf(byGroup, [countAgg, sumAgg(score)], sortKey)))
    w.flush()
    expect(sortKey).toHaveBeenCalledTimes(groups)
    sortKey.mockClear()
    return { w, d, sortKey }
  }

  it('OP-G6 OP-H6 a flush that changes the row of one group calls its sortKey once, with that group', () => {
    const { w, d, sortKey } = counted(6, 3)
    w.go(r => { r.units.at(0).score = 11 })
    expect(sortKey.mock.calls).toEqual([['g0', [2, 51]]])
    expectCoherent(w, d)
  })

  it('OP-G6 EQ1 a flush whose deltas leave every row equal does not call the sortKey of a group', () => {
    const { w, d, sortKey } = counted(6, 3)
    w.go(r => { r.units.at(0).name = 'zz' })
    w.step(r => { r.units.at(1).score = 99 })
    w.step(r => { r.units.at(1).score = 20 })
    w.flush()
    expect(sortKey).not.toHaveBeenCalled()
    expect(d.sink.calls).toHaveLength(1)
    expect(d.view.state).toBe('live')
  })

  it('OP-G6 OP-G4 a group that leaves is not given to the sortKey', () => {
    const { w, d, sortKey } = counted(mk(['g0', 'g1', 'g1']), 2)
    w.go(r => { r.units.shift() })
    expect(keysOf(d.view.content())).toEqual(['g1'])
    expect(sortKey).not.toHaveBeenCalled()
    expectCoherent(w, d)
  })

  it('OP-G6 OP-G4 a group that arrives is given to the sortKey once', () => {
    const { w, d, sortKey } = counted(6, 3)
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(9, { group: 'g1b', score: 5 }))) })
    expect(sortKey.mock.calls).toEqual([['g1b', [1, 5]]])
    expectCoherent(w, d)
  })

  it.each(['by', 'of'])('AT2 AT5 a throw of %s is a fault at the terminal, with the key; mended, the next flush builds', which => {
    const boom = new Error('boom')
    const bomb = (x: any): void => { if (x.name === 'bad') throw boom }
    const w = world({ units: 3 })
    const d = w.define(chain([], groupOf(
      x => { if (which === 'by') bomb(x); return x.group },
      [sumAgg(x => { if (which === 'of') bomb(x); return x.score })],
    )))
    w.flush()
    const rep = w.go(r => { r.units.at(1).name = 'bad' })
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 'terminal', key: w.idOfUnit(1) })
    expect(rep.faults[0].error).toBe(boom)
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toHaveLength(1)
    w.go(r => { r.units.at(1).name = 'u1' })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expectCoherent(w, d)
  })
})

describe('group keys (OP-G1)', () => {
  it('OP-G1 OP-G6 numeric group keys are in the order of their values, not of their text, and stay numbers', () => {
    const keys = [10, 2, 33, 2, 10, 4]
    const w = world({ units: 6 })
    const d = w.define(chain([], groupOf((x: any) => keys[Number(x.name.slice(1))], [countAgg])))
    w.flush()
    expect(keysOf(d.view.content())).toEqual(['2', '4', '10', '33'])
    expect((d.view.content() as any).entries.map((e: any) => e.key)).toEqual([2, 4, 10, 33])
  })

  it('OP-G1 -0 is 0', () => {
    const w = world({ units: 2 })
    const d = w.define(chain([], groupOf((x: any) => (x.name === 'u0' ? -0 : 0), [countAgg])))
    w.flush()
    expect((d.view.content() as any).entries).toEqual([{ key: 0, row: [2] }])
    expect(Object.is((d.view.content() as any).entries[0].key, 0)).toBe(true)
  })

  it.each<[string, unknown]>([['NaN', NaN], ['null', null], ['undefined', undefined], ['true', true], ['an object', {}], ['an array', [1]]])(
    'OP-G1 AT2 a group key that is %s is a fault of kind bad-group-key', (_t, bad) => {
      const w = world({ units: 3 })
      const d = w.define(chain([], groupOf((x: any) => (x.name === 'u1' ? (bad as any) : 'ok'), [countAgg])))
      const rep = w.flush()
      expect(rep.faults).toHaveLength(1)
      expect(rep.faults[0]).toMatchObject({ kind: 'bad-group-key', stage: 'terminal', internal: false, key: w.idOfUnit(1) })
      expect(d.view.state).toBe('invalid')
      expect(d.sink.calls).toEqual([])
    })

  const oneOrBig = groupOf((x: any) => (x.score > 100 ? 'big' : 1), [countAgg])

  it('OP-G1 the groups of a projection have keys of one kind: 1 and "1" at the build are a fault', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], groupOf((x: any) => (x.name === 'u2' ? '1' : 1), [countAgg])))
    const rep = w.flush()
    expect(rep.faults.map(f => [f.kind, f.internal, f.stage, f.key])).toEqual([['bad-group-key', false, 'terminal', null]])
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
  })

  it('OP-G1 AT5 a flush that would leave both kinds is a fault: no patch; taken back, the next flush builds', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], oneOrBig))
    w.flush()
    const rep = w.go(r => { r.units.at(0).score = 200 })
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['bad-group-key', 'terminal', null]])
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toHaveLength(1)
    w.go(r => { r.units.at(0).score = 10 })
    expect(entries(d.view.content())).toEqual([[1, [4]]])
    expectCoherent(w, d)
  })

  it('OP-G1 the check reads the present groups only: a flush that changes every key to the other kind passes', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([], oneOrBig))
    w.flush()
    const rep = w.go(r => { for (let i = 0; i < 4; i++) r.units.at(i).score = 200 + i })
    expect(rep.faults).toEqual([])
    expect(entries(d.view.content())).toEqual([['big', [4]]])
    expectCoherent(w, d)
  })
})

describe('the sum aggregate of a group (OP-G3, OP-S1, OP-S2)', () => {
  it('OP-S1 RC5 1000 random updates of prices in three groups: per group, the kept total, recompute and the oracle are one', () => {
    let seed = 4321
    const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
    const price = (): number => Math.round((0.01 + random() * 999.98) * 100) / 100
    const groups = ['a', 'b', 'c']
    const prices = Array.from({ length: 30 }, price)
    const t = bare(prices.map((v, i) => [groups[i % 3], v]), sumByG)
    const want = () => groups.map((g, k) => [g, [exactSum(prices.filter((_v, i) => i % 3 === k))]])
    const same = (a: any, b: any) => a.length === b.length && a.every((x: any, i: number) => x[0] === b[i][0] && Object.is(x[1][0], b[i][1][0]))
    const wrong: unknown[] = []
    for (let step = 0; step < 1000; step++) {
      const i = Math.floor(random() * 30)
      prices[i] = price()
      t.write(i, 'v', prices[i])
      const got = [entries(t.p.content()), entries(t.e.recompute(t.p))]
      if (wrong.length < 3 && got.some(g => !same(g, want()))) wrong.push({ step, want: want(), got })
    }
    expect(wrong).toEqual([])
    expect(t.sink.errors).toEqual([])
    expect(t.p.state).toBe('live')
  })

  it('OP-G5 OP-S1 after a write and its undo the row of a group is equal: no patch', () => {
    const t = bare([['a', 0.1], ['a', 0.2], ['a', 0.3]], sumByG)
    const held = rowsOf(t.p.content())[0]
    expect(held).toEqual([exactSum([0.1, 0.2, 0.3])])
    t.e.feed({ patches: [{ op: 'replace', path: '/units/p0/v', value: 1e16 }] })
    t.e.feed({ patches: [{ op: 'replace', path: '/units/p0/v', value: 0.1 }] })
    t.e.flush()
    expect(t.sink.calls).toHaveLength(1)
    expect(rowsOf(t.p.content())[0]).toBe(held)
  })

  it.each<[string, unknown]>([['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity], ['undefined', undefined], ['the text 5', '5']])(
    'OP-G3 OP-S2 a contribution of %s is not-finite, with the key; mended, nothing of it is left', (_t, v) => {
      const w = world({ units: [unitInput(0, { on: false }), unitInput(1, { on: true }), unitInput(2, { on: false })] })
      const d = w.define(chain([], groupOf(byGroup, [sumAgg(x => (x.on ? (v as number) : x.score))])))
      const rep = w.flush()
      expect(rep.faults).toHaveLength(1)
      expect(rep.faults[0]).toMatchObject({ kind: 'not-finite', stage: 'terminal', key: w.idOfUnit(1) })
      expect(d.view.state).toBe('invalid')
      expect(d.sink.calls).toEqual([])
      w.go(r => { r.units.at(1).on = false })
      expect(rowsOf(d.view.content())).toEqual([[10], [20], [30]])
      expectCoherent(w, d)
    })

  it('OP-S2 an overflow of one group is not-finite with no key; taken back, the next flush builds', () => {
    const t = bare([['a', 1.7e308], ['a', 1], ['b', 1]], sumByG)
    const rep = t.write(1, 'v', 1.7e308)
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['not-finite', 'terminal', null]])
    expect(t.p.state).toBe('invalid')
    expect(t.sink.calls).toHaveLength(1)
    t.write(1, 'v', 2)
    expect(entries(t.p.content())).toEqual([['a', [exactSum([1.7e308, 2])]], ['b', [1]]])
  })

  it('OP-S2 each group has its own accumulator: two huge groups do not overflow', () => {
    const t = bare([['a', 1.7e308], ['b', 1.7e308]], sumByG)
    expect(t.rep.faults).toEqual([])
    expect(entries(t.p.content())).toEqual([['a', [1.7e308]], ['b', [1.7e308]]])
  })
})

describe('the order of the groups (OP-G6)', () => {
  const countKey = (_k: number | string, values: readonly number[]): number => values[0]

  it('OP-G6 with a sortKey, groups with equal sort keys read by group key ascending, in both directions', () => {
    const w = world({ units: 6 })
    const up = w.define(chain([], groupOf(byGroup, [countAgg], countKey, 1)))
    const down = w.define(chain([], groupOf(byGroup, [countAgg], countKey, -1)))
    w.flush()
    expect(keysOf(up.view.content())).toEqual(['g0', 'g1', 'g2'])
    expect(keysOf(down.view.content())).toEqual(['g0', 'g1', 'g2'])
  })

  it('OP-G6 OUT3 the sortKey and dir order the groups; a change moves a group, with no reorder', () => {
    const w = world({ units: 6 })
    const up = w.define(chain([], groupOf(byGroup, [countAgg], countKey)))
    const down = w.define(chain([], groupOf(byGroup, [countAgg], countKey, -1)))
    w.flush()
    w.go(r => { r.units.at(0).group = 'g1' })
    expect(keysOf(up.view.content())).toEqual(['g0', 'g2', 'g1'])
    expect(keysOf(down.view.content())).toEqual(['g1', 'g2', 'g0'])
    for (const d of [up, down]) {
      expect(economyErrors(d.sink.lastPatches(), 'delta', ['g0', 'g1', 'g2'], keysOf(d.view.content()))).toEqual([])
      expectCoherent(w, d)
    }
  })

  it('OP-G6 dir without a sortKey turns the group keys round, numbers by value', () => {
    const t = bare([[2, 1], [10, 2], [4, 3]], chain([], groupOf((x: any) => x.g, [countAgg], undefined, -1)))
    expect((t.p.content() as any).entries.map((e: any) => e.key)).toEqual([10, 4, 2])
    t.write(0, 'g', 7)
    expect((t.p.content() as any).entries.map((e: any) => e.key)).toEqual([10, 7, 4])
    expect(t.sink.keys()).toEqual(['10', '7', '4'])
    expect(t.sink.errors).toEqual([])
  })

  it('OP-G6 dir 1 without a sortKey is the ascending order', () => {
    const t = bare([['b', 1], ['a', 2]], chain([], groupOf((x: any) => x.g, [countAgg], undefined, 1)))
    expect(keysOf(t.p.content())).toEqual(['a', 'b'])
  })

  it.each<[string, object]>([
    ['a dir of 0', { sortKey: countKey, dir: 0 }],
    ['a dir that is the text 1', { dir: '1' }],
    ['a dir that is null', { dir: null }],
    ['a sortKey that is null', { sortKey: null }],
  ])('LC2 OP-G6 a group with %s is bad-chain', (_t, over) => {
    const w = world({ units: 1 })
    const terminal: any = { kind: 'group', by: byGroup, aggs: [countAgg], ...over }
    const e = thrown(() => w.engine.define(w.root.units, { head: [], terminal }, recSink()))
    expect(e).toBeInstanceOf(ProjectionInternalError)
    expect(e.kind).toBe('bad-chain')
  })

  it('OP-G6 OP-L3 AT2 a sortKey of a group that gives no string nor number is a fault of kind bad-sort-key', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([], groupOf(byGroup, [countAgg], k => (k === 'g1' ? NaN : 0))))
    const rep = w.flush()
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['bad-sort-key', 'terminal', null]])
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
  })

  it('OP-G6 AT2 AT3 a sortKey of a group that throws is a fault of kind threw, with no key', () => {
    const boom = new Error('boom')
    const w = world({ units: 3 })
    const d = w.define(chain([], groupOf(byGroup, [countAgg], k => { if (k === 'g1') throw boom; return 0 })))
    const rep = w.flush()
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['threw', 'terminal', null]])
    expect(rep.faults[0].error).toBe(boom)
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
  })
})

describe('one name, one member: a key that changes kind (ruling Z1, OUT3 1, OP-G4)', () => {
  const by = (x: any): number | string => x.g
  const countSumV = (sortKey?: (key: number | string, values: readonly number[]) => number): Chain =>
    chain([], groupOf(by, [countAgg, sumAgg((x: any) => x.v)], sortKey))

  /** Items `p<i>` with the number `g` and `v`, built; `toText` rewrites every `g` to its text in one batch. */
  function built(items: Array<[number, number]>, ch: Chain = countSumV()) {
    const traced: Array<{ at: string; deltas: ReadonlyArray<any> }> = []
    const e = createEngine({ trace: t => { traced.push(t) } })
    const sink = recSink()
    const p = e.define('/units', ch, sink)
    e.load('/units', listWire(items.map(([g, v], i) => ({ $id: `p${i}`, g, v }))))
    e.flush()
    sink.calls.length = 0
    const held = rowsOf(p.content())
    const toText = (more: Array<{ i: number; v: number }> = []) => {
      e.feed({ patches: [
        ...items.map(([g], i) => ({ op: 'replace' as const, path: `/units/p${i}/g`, value: String(g) })),
        ...more.map(m => ({ op: 'replace' as const, path: `/units/p${m.i}/v`, value: m.v })),
      ] })
      return e.flush()
    }
    return { e, p, sink, held, traced, toText }
  }

  /** The mirror against the recomputation, and no `remove` or `add` handed out. */
  function expectMirrored(t: ReturnType<typeof built>): void {
    expect(t.sink.errors).toEqual([])
    expect(t.p.state).toBe('live')
    expect(contentDiff(t.sink.content(), t.e.recompute(t.p))).toBeNull()
    expect(contentDiff(t.p.content(), t.e.recompute(t.p))).toBeNull()
  }
  const handed = (t: ReturnType<typeof built>): string[] => t.sink.calls.flatMap((c: any) => c.patches.map((x: any) => x.op))

  it('Z1 nothing else changes: no sink call, no trace at group, the very row objects, the keys in their new kind', () => {
    const t = built([[1, 10], [2, 20], [1, 30]])
    expect(t.toText().faults).toEqual([])
    expect(t.sink.calls).toEqual([])
    expect(t.traced.filter(x => x.at === 'group')).toEqual([])
    expect(keysList(t.p.content())).toEqual(['1', '2'])
    rowsOf(t.p.content()).forEach((r, i) => expect(r).toBe(t.held[i]))
    expectMirrored(t)
  })

  it('Z1 a row changes too: one replace for that name and nothing else, one delta keyed by the text with the old row', () => {
    const t = built([[1, 10], [2, 20], [1, 30]])
    t.toText([{ i: 0, v: 11 }])
    expect(t.sink.calls.map((c: any) => c.patches)).toEqual([[{ op: 'replace', path: '/1', value: [2, 41] }]])
    const deltas = t.traced.filter(x => x.at === 'group').flatMap(x => [...x.deltas])
    expect(deltas).toEqual([{ key: '1', old: [2, 40], cur: [2, 41] }])
    expect(deltas[0].old).toBe(t.held[0])
    expect(keysList(t.p.content())).toEqual(['1', '2'])
    expectMirrored(t)
  })

  it('Z1 the order changes with the kind (9 and 10): no remove, no add, the mirror reads 10 then 9', () => {
    const t = built([[9, 1], [10, 2]])
    expect(keysList(t.p.content())).toEqual([9, 10])
    t.toText()
    expect(handed(t)).not.toContain('remove')
    expect(handed(t)).not.toContain('add')
    expect(handed(t)).not.toContain('replace')
    // ruling J3: only moves, one or two, no path twice; which one moves is not fixed
    const patches: any[] = t.sink.calls.flatMap((c: any) => c.patches)
    expect(patches.map(x => x.op).filter(op => op !== 'move')).toEqual([])
    expect(patches.length).toBeGreaterThanOrEqual(1)
    expect(patches.length).toBeLessThanOrEqual(2)
    expect(new Set(patches.map(x => x.path)).size).toBe(patches.length)
    expect(t.sink.keys()).toEqual(['10', '9'])
    expect(keysList(t.p.content())).toEqual(['10', '9'])
    expect(rowsOf(t.p.content())[0]).toBe(t.held[1])
    expectMirrored(t)
  })

  it('Z1 OP-G6 with a sortKey it is called once per group in that flush, with the text', () => {
    const sortKey = jest.fn((_k: number | string, _v: readonly number[]) => 0)
    const t = built([[1, 10], [2, 20]], countSumV(sortKey))
    sortKey.mockClear()
    t.toText()
    expect(sortKey.mock.calls.map(c => c[0]).sort()).toEqual(['1', '2'])
    expect(sortKey.mock.calls.map(c => c[1]).sort()).toEqual([[1, 10], [1, 20]])
    expect(t.sink.calls).toEqual([])
    expectMirrored(t)
  })
})

describe('the recomputation of the groups (RC1 to RC5)', () => {
  const define = (items: Array<[unknown, unknown]>, ch: Chain) => {
    const e = createEngine()
    const sink = recSink()
    const p = e.define('/units', ch, sink)
    e.load('/units', listWire(items.map(([g, v], i) => ({ $id: `p${i}`, g, v }))))
    return { e, p, sink }
  }

  it('RC1 RC3 OP-S1 recompute of an unbuilt group: a fresh grouping, exact sums, keys typed, no sink call', () => {
    const t = define([[10, 0.1], [2, 5], [10, 0.2]], sumByG)
    expect(t.e.recompute(t.p)).toEqual({ kind: 'list', entries: [{ key: 2, row: [5] }, { key: 10, row: [exactSum([0.1, 0.2])] }] })
    expect([t.p.state, t.p.held, t.sink.calls.length]).toEqual(['unbuilt', 0, 0])
  })

  it('OP-G5 RC1 recompute gives the sortKey of a group a frozen row, as the engine does: a write into it throws in both', () => {
    const frozen: boolean[] = []
    const t = define([['a', 1]], chain([], groupOf((x: any) => x.g, [countAgg], (_k, values) => {
      frozen.push(Object.isFrozen(values))
      ;(values as number[])[0] = 99
      return 0
    })))
    const rep = t.e.flush()
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['threw', 'terminal', null]])
    expect(rep.faults[0].error).toBeInstanceOf(TypeError)
    expect(thrown(() => t.e.recompute(t.p))).toBeInstanceOf(TypeError)
    expect(frozen).toEqual([true, true])
  })

  it.each<[string, Array<[unknown, unknown]>]>([
    ['keys of two kinds', [[1, 1], ['1', 1]]],
    ['a bad group key', [[null, 1]]],
    ['a contribution that is no number', [['a', 'x']]],
    ['an overflow', [['a', 1.7e308], ['a', 1.7e308]]],
  ])('RC4 recompute of a group throws on %s', (_t, items) => {
    const t = define(items, sumByG)
    expect(thrown(() => t.e.recompute(t.p))).toBeDefined()
    expect(t.p.state).toBe('unbuilt')
  })
})
