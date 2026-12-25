/**
 * The scalar terminals, `count` and `sum` (spec/VIEWS.md section 7: OP-C1, OP-S1 to OP-S3; OUT4; `replace` at `''`), the
 * head in front of them (OP-H4, OP-H7, IN4) and their recomputation (RC1 to RC5), as lot L2b2 owes them. Every
 * assertion on a sum compares with `Object.is` (`toBe`, `toEqual`); the oracle is `exact-sum.ts`.
 */
import { createEngine } from '../src/core'
import type { Chain } from '../src/core'
import { exactSum } from './exact-sum'
import {
  chain, countOf, cutDeltas, expectCoherent, keep, recSink, shape, sumOf, thrown, Unit, unitInput, valueOf, world,
} from './rig'
import type { FlushReport, Projection, UnitInput } from './rig'

const withScores = (scores: number[]): UnitInput[] => scores.map((s, i) => unitInput(i, { score: s }))
const score = (x: any): number => x.score
const value = (n: number) => ({ op: 'replace', path: '', value: n })
const scalar = (n: number) => ({ kind: 'scalar', value: n })
const reportOf = (rep: FlushReport, v: Projection): any => rep.projections.find(p => p.projection === v)
const listWire = (items: any[]): any => ({ $list: items.map(v => ({ $id: v.$id, value: v })) })

/** A bare core with one projection on `/units`, loaded with items `{ $id: p<i>, v }` and flushed. */
function bare(values: unknown[], ch: Chain) {
  const e = createEngine()
  const sink = recSink()
  const p = e.define('/units', ch, sink)
  e.load('/units', listWire(values.map((v, i) => ({ $id: `p${i}`, v }))))
  const rep = e.flush()
  const write = (writes: Array<[number, unknown]>) => {
    e.feed({ patches: writes.map(([i, v]) => ({ op: 'replace' as const, path: `/units/p${i}/v`, value: v })) })
    return e.flush()
  }
  return { e, p, sink, rep, write }
}
const sumV = chain([], sumOf((x: any) => x.v))

describe('count (OP-C1, OUT4)', () => {
  it('OP-C1 OUT4 OUT1 no member is 0, handed out as a number by the assign of the build', () => {
    const w = world({ units: 0 })
    const d = w.define(chain([], countOf))
    const rep = w.flush()
    expect(d.sink.calls).toEqual([{ kind: 'assign', state: 0, date: undefined }])
    expect(d.view.content()).toEqual(scalar(0))
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'build', patches: 0 })
  })

  it('OP-C1 OUT2 an arrival and leavers give one replace at the path of the projection each flush', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([], countOf))
    w.flush()
    const rep = w.go(r => { r.units.push(w.c.create(Unit, unitInput(9))) })
    expect(d.sink.lastPatches()).toEqual([value(4)])
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    w.go(r => { r.units.splice(0, 2) })
    expect(d.sink.lastPatches()).toEqual([value(2)])
    expectCoherent(w, d)
  })

  it('OP-C1 one in and one out in one flush is no patch', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([], countOf))
    w.flush()
    w.go(r => { r.units.splice(0, 1); r.units.push(w.c.create(Unit, unitInput(9))) })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(valueOf(d.view.content())).toBe(3)
  })

  it('OP-C1 a key that starts and stops passing keep moves the count; a write that moves no member does not', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([keep((u: any) => u.on)], countOf))
    w.flush()
    expect(valueOf(d.view.content())).toBe(2)
    w.go(r => { r.units.at(0).score = 5; r.units.at(1).sub.n = 5 })
    expect(d.sink.calls).toHaveLength(1)
    w.go(r => { r.units.at(1).on = true; r.units.at(3).on = true; r.units.at(0).on = false })
    expect(d.sink.lastPatches()).toEqual([value(3)])
    expect(d.view.held).toBe(3)
  })

  it('OP-C1 OP-H1 a count reads the context given to define', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([keep((u: any, c: any) => u.score > c.min)], countOf), { context: { min: 15 } })
    w.flush()
    expect(valueOf(d.view.content())).toBe(3)
    w.go(r => { r.units.at(0).score = 16 })
    expect(d.sink.lastPatches()).toEqual([value(4)])
  })

  it('OP-C1 FL4 a reorder of the source moves no count', () => {
    const w = world({ units: 40 })
    const d = w.define(chain([], countOf))
    w.flush()
    w.step(r => { r.units.reverse() })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toEqual(['reorder'])
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', derived: 0, patches: 0 })
    expect(d.view.content()).toEqual(scalar(40))
    expect(d.sink.calls).toHaveLength(1)
  })
})

describe('the head in front of a scalar (OP-H4, OP-H7, IN4)', () => {
  it('OP-H7 OP-H4 a count and a sum need no shape, and hold every member', () => {
    const w = world({ units: 3 })
    const c = w.define(chain([], countOf))
    const s = w.define(chain([], sumOf(score)))
    w.flush()
    expect([c.view.state, s.view.state, c.view.held, s.view.held]).toEqual(['live', 'live', 3, 3])
    expect([c.view.content(), s.view.content()]).toEqual([scalar(3), scalar(60)])
  })

  it('OP-H4 OP-H5 the cut of a count holds x: a member whose x changed is a delta, with no patch', () => {
    const w = world({ units: 2 })
    const d = w.define(chain([], countOf))
    w.flush()
    w.go(r => { r.units.at(0).score = 99 })
    const delta = cutDeltas(w, d.view)
    expect(delta).toHaveLength(1)
    expect([(delta[0].old as any).score, (delta[0].cur as any).score]).toEqual([10, 99])
    expect(d.sink.calls).toHaveLength(1)
  })

  it('OP-H4 OP-H5 the cut of a sum holds x and not the contribution: the same number, a delta, no patch', () => {
    const w = world({ units: 2 })
    const d = w.define(chain([shape((u: any) => ({ name: u.name, score: u.score }))], sumOf(score)))
    w.flush()
    w.go(r => { r.units.at(0).name = 'zz' })
    const delta = cutDeltas(w, d.view)
    expect(delta).toEqual([{ key: w.idOfUnit(0), old: { name: 'u0', score: 10 }, cur: { name: 'zz', score: 10 } }])
    expect(d.sink.calls).toHaveLength(1)
    w.go(r => { r.units.at(0).name = 'yy' })
    expect(cutDeltas(w, d.view)[0].old).toBe(delta[0].cur)
  })

  it('OP-H4 of is called once per derived item, on the head result, with no context', () => {
    const w = world({ units: 3 })
    const of = jest.fn((x: any) => x.s)
    const d = w.define(chain([shape((u: any) => ({ s: u.score }))], sumOf(of)), { context: { c: 1 } })
    w.flush()
    expect(of.mock.calls.map(a => [a.length, a[0]])).toEqual([[1, { s: 10 }], [1, { s: 20 }], [1, { s: 30 }]])
    of.mockClear()
    w.step(r => { r.units.at(1).score = 1 })
    w.step(r => { r.units.at(1).score = 2 })
    w.flush()
    expect(of.mock.calls.map(a => [a.length, a[0]])).toEqual([[1, { s: 2 }]])
    expect(valueOf(d.view.content())).toBe(42)
  })

  it('IN4 a sum calls the function of the terminal on the current item only, never on an old row', () => {
    const w = world({ units: 3 })
    const seen: number[] = []
    const d = w.define(chain([], sumOf((u: any) => { seen.push(u.score); return u.score })))
    w.flush()
    seen.length = 0
    w.go(r => { r.units.at(1).score = 5 })
    expect(seen).toEqual([5])
    w.go(r => { r.units.pop() })
    expect(seen).toEqual([5])
    expect(d.view.content()).toEqual(scalar(15))
  })

  it('IN4 OP-H6 a count over a head calls keep once per dirty key', () => {
    const w = world({ units: 3 })
    const fn = jest.fn(() => true)
    const d = w.define(chain([keep(fn)], countOf))
    w.flush()
    fn.mockClear()
    w.go(r => { r.units.at(0).score = 1; r.units.at(2).score = 1 })
    expect(fn).toHaveBeenCalledTimes(2)
    expect(d.view.state).toBe('live')
  })

  it.each([['count', countOf], ['sum', sumOf(score)]])('AT2 AT5 a throw in the head of a %s: a fault at its stage, then a build', (_k, terminal) => {
    const w = world({ units: 3 })
    const d = w.define(chain([keep((u: any) => { if (u.name === 'bad') throw new Error('boom'); return true })], terminal))
    w.flush()
    const rep = w.go(r => { r.units.at(1).name = 'bad' })
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 0, key: w.idOfUnit(1) })
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toHaveLength(1)
    w.go(r => { r.units.at(1).name = 'u1' })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expectCoherent(w, d)
  })

  it('AT2 a throw of of is a fault at the terminal, with the key', () => {
    const w = world({ units: 3 })
    const boom = new Error('boom')
    const d = w.define(chain([], sumOf((u: any) => { if (u.name === 'u1') throw boom; return 1 })))
    const rep = w.flush()
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 'terminal', key: w.idOfUnit(1) })
    expect(rep.faults[0].error).toBe(boom)
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
  })
})

describe('the value of a sum (OP-S1, OP-S3, OUT4)', () => {
  it('OP-S1 the value follows the writes, arrivals and leavers: one replace when the number changes', () => {
    const w = world({ units: 0 })
    const d = w.define(chain([], sumOf(score)))
    w.flush()
    expect(d.sink.calls).toEqual([{ kind: 'assign', state: 0, date: undefined }])
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(0, { score: 5 })), w.c.create(Unit, unitInput(1, { score: 7 }))) })
    expect(d.sink.lastPatches()).toEqual([value(12)])
    w.go(r => { r.units.at(0).score = 1 })
    expect(d.sink.lastPatches()).toEqual([value(8)])
    w.go(r => { r.units.pop() })
    expect(d.sink.lastPatches()).toEqual([value(1)])
    expectCoherent(w, d)
  })

  it('OP-S1 two writes that cancel, and a contribution of 0, move nothing', () => {
    const w = world({ units: withScores([10, 20]) })
    const d = w.define(chain([], sumOf(score)))
    w.flush()
    w.go(r => { r.units.at(0).score = 15; r.units.at(1).score = 15 })
    w.go(r => { r.units.push(w.c.create(Unit, unitInput(5, { score: 0 }))) })
    expect(d.sink.calls).toHaveLength(1)
    expect(d.view.held).toBe(3)
    w.go(r => { r.units.at(2).score = -34 })
    expect(d.sink.lastPatches()).toEqual([value(-4)])
  })

  it('OP-S1 decimals: 0.1 and 0.2 give the number JavaScript gives', () => {
    const t = bare([0.1, 0.2], sumV)
    expect(t.sink.calls).toEqual([{ kind: 'assign', state: 0.30000000000000004, date: undefined }])
  })

  it.each([[10], [1000]])('OP-S1 RC5 %i prices, 1000 random updates: the kept total, recompute and the oracle are one number', n => {
    let seed = 12345
    const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
    const price = (): number => Math.round((0.01 + random() * 999.98) * 100) / 100
    const prices = Array.from({ length: n }, price)
    const t = bare(prices, sumV)
    const wrong: unknown[] = []
    let naive = exactSum(prices)
    let drifted = 0
    for (let step = 0; step < 1000; step++) {
      const i = Math.floor(random() * n)
      const next = price()
      naive = naive - prices[i] + next
      prices[i] = next
      t.write([[i, next]])
      const want = exactSum(prices)
      if (!Object.is(naive, want)) drifted++
      const got = [valueOf(t.p.content()), valueOf(t.e.recompute(t.p)), t.sink.scalar]
      if (wrong.length < 3 && got.some(g => !Object.is(g, want))) wrong.push({ step, want, got })
    }
    expect(drifted).toBeGreaterThan(0) // the data does separate `total - old + cur` from the exact sum
    expect(wrong).toEqual([])
    expect(t.sink.errors).toEqual([])
  })

  it('OP-S1 a write then its undo: in two flushes the second patch carries the first number again; in one, no patch', () => {
    const t = bare([0.1, 0.2, 0.3], sumV)
    const first = exactSum([0.1, 0.2, 0.3])
    expect(valueOf(t.p.content())).toBe(first)
    t.write([[0, 1e16]])
    expect(t.sink.lastPatches()).toEqual([value(exactSum([1e16, 0.2, 0.3]))])
    t.write([[0, 0.1]])
    expect(t.sink.lastPatches()).toEqual([value(first)])
    const calls = t.sink.calls.length
    t.write([[1, 7.7], [1, 0.2]])
    expect(t.sink.calls).toHaveLength(calls)
  })

  it('OP-S1 FB2 a reverse and a sort of the source: no patch for a sum, the same number', () => {
    const scores = [0.1, 1e16, 0.2, -1e16, 0.3]
    const w = world({ units: withScores(scores) })
    const d = w.define(chain([], sumOf(score)))
    w.flush()
    w.go(r => { r.units.reverse() })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toEqual(['reorder'])
    w.go(r => { r.units.sort((a: any, b: any) => a.score - b.score) })
    expect(w.batches[w.batches.length - 1].patches.length).toBeGreaterThan(0)
    expect(d.sink.calls).toHaveLength(1)
    expect(valueOf(d.view.content())).toBe(exactSum(scores))
    expectCoherent(w, d)
  })

  it('OP-S1 OP-S3 three scales: the two large terms leave and 0.01 is left', () => {
    const t = bare([1e32, 1e16, 0.01], sumV)
    expect(valueOf(t.p.content())).toBe(exactSum([1e32, 1e16, 0.01]))
    t.e.feed({ patches: [{ op: 'remove', path: '/units/p0' }] })
    t.e.flush()
    expect(valueOf(t.p.content())).toBe(exactSum([1e16, 0.01]))
    t.e.feed({ patches: [{ op: 'remove', path: '/units/p1' }] })
    t.e.flush()
    expect(valueOf(t.p.content())).toBe(0.01)
    expect(t.sink.scalar).toBe(0.01)
  })

  it('OP-S2 integers past 2^53 are no fault: the exact number', () => {
    const t = bare([2 ** 53, 1, 1], sumV)
    expect(t.rep.faults).toEqual([])
    expect(valueOf(t.p.content())).toBe(9007199254740994)
    t.write([[1, 0]])
    expect(valueOf(t.p.content())).toBe(exactSum([2 ** 53, 0, 1]))
    expect(t.p.state).toBe('live')
  })

  it('OP-S1 OUT4 a sum of -0 only is 0, never -0', () => {
    const t = bare([-0, -0], sumV)
    expect(Object.is(valueOf(t.p.content()), 0)).toBe(true)
    expect(Object.is(t.sink.scalar, 0)).toBe(true)
    expect(Object.is(valueOf(t.e.recompute(t.p)), 0)).toBe(true)
  })

  it('OP-S1 OUT4 a total that comes back to nothing is 0, never -0', () => {
    const t = bare([-5, 5], sumV)
    t.write([[0, -7]])
    t.write([[0, -5]])
    expect(Object.is(valueOf(t.p.content()), 0)).toBe(true)
    expect(Object.is(t.sink.scalar, 0)).toBe(true)
  })

  it('OP-S2 OP-H4 a sum behind a head: of(x) on the result of a shape', () => {
    const w = world({ units: withScores([1, 2]) })
    const d = w.define(chain([keep(() => true), shape((u: any) => ({ half: u.score / 2 }))], sumOf((x: any) => x.half)))
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(d.view.content()).toEqual(scalar(1.5))
  })
})

describe('what a sum refuses (OP-S2)', () => {
  const bad: Array<[string, unknown]> = [['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity], ['undefined', undefined], ['the text 5', '5']]
  const guarded = (v: unknown) => chain([], sumOf((u: any) => (u.name === 'u1' && u.on ? (v as number) : u.score)))

  it.each(bad)('OP-S2 AT1 a contribution of %s at the build: not-finite at the terminal, with the key; mended, nothing of it is left', (_t, v) => {
    const w = world({ units: [unitInput(0, { score: 1 }), unitInput(1, { score: 2, on: true }), unitInput(2, { score: 3 })] })
    const d = w.define(guarded(v))
    const rep = w.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'not-finite', stage: 'terminal', internal: false, key: w.idOfUnit(1) })
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
    w.go(r => { r.units.at(1).on = false })
    expect(d.sink.calls).toEqual([{ kind: 'assign', state: 6, date: undefined }])
    expectCoherent(w, d)
  })

  it.each(bad)('OP-S2 AT3 AT5 a contribution of %s on the delta path: no patch, then a build with the oracle\'s number', (_t, v) => {
    const w = world({ units: [unitInput(0, { score: 0.1 }), unitInput(1, { score: 0.2, on: false }), unitInput(2, { score: 0.3 })] })
    const d = w.define(guarded(v))
    w.flush()
    const rep = w.go(r => { r.units.at(0).score = 0.7; r.units.at(1).on = true })
    expect(rep.faults.map(f => [f.kind, f.key])).toEqual([['not-finite', w.idOfUnit(1)]])
    expect(d.sink.calls).toHaveLength(1)
    expect(d.view.state).toBe('invalid')
    w.go(r => { r.units.at(1).on = false })
    expect(valueOf(d.view.content())).toBe(exactSum([0.7, 0.2, 0.3]))
    expectCoherent(w, d)
  })

  it('OP-S2 an overflow at the build is not-finite with no key', () => {
    const t = bare([1.7e308, 1.7e308], sumV)
    expect(t.rep.faults).toHaveLength(1)
    expect(t.rep.faults[0]).toMatchObject({ kind: 'not-finite', stage: 'terminal', key: null, internal: false })
    expect(t.p.state).toBe('invalid')
    expect(t.sink.calls).toEqual([])
  })

  it('OP-S2 AT5 an overflow on the delta path is not-finite with no key; taken back, the next flush builds', () => {
    const t = bare([1.7e308, 1], sumV)
    const rep = t.write([[1, 1.7e308]])
    expect(rep.faults.map(f => [f.kind, f.stage, f.key])).toEqual([['not-finite', 'terminal', null]])
    expect(t.p.state).toBe('invalid')
    expect(t.sink.calls).toHaveLength(1)
    t.write([[1, 2]])
    expect(t.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expect(valueOf(t.p.content())).toBe(exactSum([1.7e308, 2]))
  })
})

describe('the recomputation of a scalar (RC1 to RC5)', () => {
  const define = (ch: Chain, context?: unknown) => {
    const e = createEngine()
    const sink = recSink()
    const p = e.define('/units', ch, sink, context)
    e.load('/units', listWire([{ $id: 'a', v: 0.1 }, { $id: 'b', v: 0.2 }, { $id: 'c', v: 0.3 }]))
    return { e, p, sink }
  }

  it('RC1 RC3 recompute of an unbuilt count and sum computes from the copy, with no sink call and no state', () => {
    const c = define(chain([keep((u: any, ctx: any) => u.v > ctx.min)], countOf), { min: 0.15 })
    const s = define(sumV)
    expect(c.e.recompute(c.p)).toEqual(scalar(2))
    expect(s.e.recompute(s.p)).toEqual(scalar(exactSum([0.1, 0.2, 0.3])))
    expect([s.p.state, s.p.held, s.sink.calls.length]).toEqual(['unbuilt', 0, 0])
  })

  it('RC2 recompute takes the functions of the chain given to it', () => {
    const s = define(sumV)
    expect(s.e.recompute(s.p, chain([], sumOf((x: any) => x.v * 2)))).toEqual(scalar(exactSum([0.2, 0.4, 0.6])))
    expect(s.e.recompute(s.p, chain([], countOf))).toEqual(scalar(3))
  })

  it.each([['NaN', [NaN, 1]], ['an overflow', [1.7e308, 1.7e308]]])('RC4 OP-S2 recompute of a sum throws on %s', (_t, values) => {
    const s = define(chain([], sumOf((x: any) => values[x.v < 0.15 ? 0 : 1])))
    expect(thrown(() => s.e.recompute(s.p))).toBeDefined()
    expect(s.p.state).toBe('unbuilt')
  })
})
