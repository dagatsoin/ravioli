/**
 * RC1 to RC5 (spec/VIEWS.md section 14): the stateless recomputation, where it meets the context and the life of a
 * projection (lot L2b3).
 */
import { exactSum } from './exact-sum'
import {
  chain, contentDiff, countAgg, countOf, groupOf, itemsOf, keep, listOf, oracle, plainList, rowOf, shape, sumAgg, sumOf,
  thrown, Unit, unitInput, valueOf, world,
} from './rig'
import type { Chain, UnitInput } from './rig'
import { abc, bare, feed, kindOf, on, remove } from './bare'

const data = (): UnitInput[] => [3, 1, 4, 1, 5, 9, 2, 6].map((s, i) => unitInput(i, { score: s * 7, on: s % 2 === 1, group: `g${s % 3}` }))

// every row holds three values: with fewer, jest hands a `done` callback to the third parameter
const fixed: Array<[string, Chain, unknown]> = [
  ['list in source order', plainList(), undefined],
  ['list ascending by key', plainList((r: any) => r.score), undefined],
  ['list descending by key, ties in source order', plainList((r: any) => r.group, -1), undefined],
  ['keep then shape then list', chain([keep((u: any) => u.on), shape(rowOf)], listOf((r: any) => -r.score)), undefined],
  ['a head that uses the context', chain([keep((u: any, c: any) => u.score > c.min), shape((u: any, c: any) => ({ n: u.score + c.add }))], listOf((r: any) => r.n)), { min: 10, add: 2 }],
  ['count with a head', chain([keep((u: any) => u.on)], countOf), undefined],
  ['sum', chain([], sumOf((u: any) => u.score)), undefined],
  ['group count and sum', chain([], groupOf((u: any) => u.group, [countAgg, sumAgg((u: any) => u.score)])), undefined],
  ['group with a sort key, descending', chain([], groupOf((u: any) => u.group, [countAgg], (_k, v) => v[0], -1)), undefined],
]

describe('RC5: the oracle of the rig, the recomputation and the held projection agree', () => {
  it.each(fixed)('RC5 %s, at the build, after writes, after a reverse and after a fold', (_n, ch, ctx) => {
    const w = world({ units: data() })
    const d = w.define(ch, { context: ctx })
    w.flush()
    const agree = (context: unknown): void => {
      const hand = oracle(itemsOf(w.c, w.root.units), ch, context)
      expect(contentDiff(w.engine.recompute(d.view), hand)).toBeNull()
      expect(contentDiff(d.view.content(), hand)).toBeNull()
    }
    agree(ctx)
    w.go(r => { r.units.at(0).score = 70; r.units.at(3).on = true; r.units.at(5).group = 'g2'; r.units.push(w.c.create(Unit, unitInput(20, { score: 14 }) as any)) })
    agree(ctx)
    w.go(r => { r.units.reverse() })
    agree(ctx)
    const other = ctx === undefined ? { n: 1 } : { min: 20, add: 5 }
    d.view.setContext(other)
    w.flush()
    agree(other)
  })

  it('RC5 OP-S1 on decimals recompute gives the oracle\'s number, bit for bit', () => {
    const w = world({ units: [0.1, 0.2, 1e16, 0.01, -1e16].map((score, i) => unitInput(i, { score })) })
    const d = w.define(chain([], sumOf((u: any) => u.score)))
    w.flush()
    const expected = exactSum([0.1, 0.2, 1e16, 0.01, -1e16])
    expect(Object.is(valueOf(w.engine.recompute(d.view)), expected)).toBe(true)
    expect(Object.is(valueOf(d.view.content()), expected)).toBe(true)
  })
})

describe('RC1: it changes nothing and calls no sink', () => {
  it('RC1 no sink call, no trace, the rows and the held count are untouched', () => {
    const w = world({ units: 5 })
    const d = w.define(plainList((r: any) => r.score))
    w.flush()
    const rows = (d.view.content() as any).entries.map((e: any) => e.row)
    const calls = d.sink.calls.length
    w.takeTraces()
    expect(contentDiff(w.engine.recompute(d.view), w.engine.recompute(d.view))).toBeNull()
    expect(d.sink.calls.length).toBe(calls)
    expect(w.takeTraces()).toEqual([])
    ;(d.view.content() as any).entries.forEach((e: any, i: number) => expect(e.row).toBe(rows[i]))
    expect(d.view.held).toBe(5)
  })

  it('RC1 it reads no dirty set and changes none: a pending change is still flushed afterwards', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.at(2).score = 1000 })
    const now = w.engine.recompute(d.view)
    expect((now as any).entries[2].row.score).toBe(1000)
    expect((d.view.content() as any).entries[2].row.score).toBe(30)
    expect(w.flush().projections[0]).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
  })

  it('RC1 RC2 it uses the current context and does not lower its flag: the next flush still folds', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape((u: any, c: any) => ({ n: u.score + c.add }))], listOf()), { context: { add: 0 } })
    w.flush()
    d.view.setContext({ add: 5 })
    expect((w.engine.recompute(d.view) as any).entries[0].row.n).toBe(15)
    expect(w.flush().projections[0].path).toBe('fold')
  })
})

describe('RC2: the chain given is used, else the projection\'s own', () => {
  it('RC2 a given chain is computed on the projection\'s source', () => {
    const w = world({ units: 6 })
    const d = w.define(plainList())
    w.flush()
    expect(valueOf(w.engine.recompute(d.view, chain([keep((u: any) => u.on)], countOf)))).toBe(3)
    expect(valueOf(w.engine.recompute(d.view, chain([], sumOf((u: any) => u.score))))).toBe(210)
    expect(d.view.state).toBe('live')
  })

  it('RC2 the functions of the given chain are the ones called, not the projection\'s', () => {
    const w = world({ units: 3 })
    const own = jest.fn((u: any) => rowOf(u))
    const d = w.define(chain([shape(own)], listOf()))
    w.flush()
    own.mockClear()
    const given = jest.fn((u: any) => ({ x: u.score }))
    w.engine.recompute(d.view, chain([shape(given)], listOf()))
    expect(given).toHaveBeenCalledTimes(3)
    expect(own).not.toHaveBeenCalled()
  })
})

describe('RC4: the states it takes, and a fault thrown to the caller', () => {
  it('RC4 it works on an unbuilt projection and on an invalid one, and changes no state', () => {
    const w = world({ units: 3 })
    w.define(plainList())
    w.flush() // AD3: the adapter loads a source only right before a flush
    const a = w.define(plainList())
    expect(contentDiff(w.engine.recompute(a.view), oracle(itemsOf(w.c, w.root.units), plainList()))).toBeNull()
    expect(a.view.state).toBe('unbuilt')
    const b = w.define(chain([shape((u: any) => { if (u.score < 0) throw new Error('x'); return rowOf(u) })], listOf()))
    w.step(r => { r.units.at(0).score = -1 })
    w.flush()
    expect(b.view.state).toBe('invalid')
    w.step(r => { r.units.at(0).score = 4 })
    expect((w.engine.recompute(b.view) as any).entries[0].row.score).toBe(4)
    expect(b.view.state).toBe('invalid')
  })

  it('RC4 it works on a lost projection whose source is present again', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    feed(e, remove('/units'))
    e.flush()
    expect(d.view.state).toBe('lost')
    e.load('/units', abc())
    expect(d.view.state).toBe('lost')
    expect((e.recompute(d.view) as any).entries).toHaveLength(3)
  })

  it('RC4 LC7 a disposed projection is lifecycle', () => {
    const { e } = bare()
    const a = on(e, '/units', plainList())
    const b = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    a.view.dispose()
    expect(kindOf(() => e.recompute(a.view))).toBe('lifecycle')
    expect(kindOf(() => e.recompute(b.view))).toBeUndefined()
  })

  it('RC4 a source that is not present is lifecycle: unloaded, after reset, absent', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    e.load('/units', abc())
    e.flush()
    e.reset()
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    e.load('/units', null)
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
  })

  it('RC4 an exception of a function is thrown as it comes, and is no fault', () => {
    const w = world({ units: 3 })
    const boom = new Error('boom')
    const d = w.define(plainList())
    w.flush()
    expect(thrown(() => w.engine.recompute(d.view, chain([shape(() => { throw boom })], listOf())))).toBe(boom)
    expect(d.view.state).toBe('live')
    expect(w.faults).toEqual([])
  })

  it.each([
    ['a sum on a NaN', chain([], sumOf(() => NaN))],
    ['a bad sort key', chain([shape(rowOf)], listOf(() => NaN))],
    ['a bad group key', chain([], groupOf(() => NaN, [countAgg]))],
    ['a shape that returns null', chain([shape(() => null)], listOf())],
  ])('RC4 %s throws, and is no fault', (_n, ch) => {
    const w = world({ units: 3 })
    const d = w.define(plainList())
    w.flush()
    expect(thrown(() => w.engine.recompute(d.view, ch))).toBeDefined()
    expect(w.faults).toEqual([])
    expect(d.view.state).toBe('live')
  })
})
