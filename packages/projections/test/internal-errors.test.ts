/**
 * The faults of the internal errors and the misuses (spec/VIEWS.md section 13: IE1 to IE4, ruling W1), on a bare core:
 * the copy is the judge. What leaves a source `unloaded`, patch by patch, is `copy.test.ts`'s.
 */
import { abc, add, bare, expectBare, feed, kindOf, listWire, move, on, remove, reorder, replace, reportOf, unit } from './bare'
import type { Bare, BareDefined } from './bare'
import {
  chain, countOf, expectCoherent, listOf, plainList, ProjectionInternalError, rowOf, shape, thrown, Unit, unitInput, world,
} from './rig'
import type { Fault, Projection } from './rig'
import type { Engine, Patch } from '../src/core'

function setup(options: Parameters<typeof bare>[0] = {}): Bare & { d: BareDefined } {
  const b = bare(options)
  const d = on(b.e, '/units', plainList())
  b.e.load('/units', abc())
  b.e.flush()
  d.sink.calls.length = 0
  return { ...b, d }
}

/** Ruling W1: what every fault of an internal error says. */
function expectInternal(f: Fault | undefined, projection: Projection, kind: string): void {
  expect(f).toBeDefined()
  expect(f!.projection).toBe(projection)
  expect(f).toMatchObject({ internal: true, swap: false, kind, stage: null, key: null })
  expect(f!.error).toBeInstanceOf(Error)
}

const selfHolding = (): any => {
  const v: any = { $id: 'z' }
  v.self = v
  return v
}

/** [what, kind, what comes first, the batch] */
const errors: Array<[string, 'unknown-key' | 'route', (e: Engine) => void, Patch[]]> = [
  ['IE1 a write under a slot the copy does not hold', 'unknown-key', () => undefined, [replace('/units/ghost/score', 5)]],
  ['IE1 a remove of a slot the copy does not hold', 'unknown-key', () => undefined, [remove('/units/ghost')]],
  ['IE1 an after that names a slot the copy does not hold', 'unknown-key', () => undefined, [add('/units/z', unit('z'), 'ghost')]],
  ['IE1 a reorder at the path of an absent source', 'unknown-key', e => e.load('/units', null), [reorder('/units', [])]],
  ['IE1 a reorder at the path of a source set aside', 'unknown-key', () => undefined, [move('/units', '/$limbo/1'), reorder('/units', ['a', 'b', 'c'])]],
  ['IE2 an add at a slot the copy already holds', 'route', () => undefined, [add('/units/a', unit('a'))]],
  ['IE2 a reorder that is not exactly the slots of the copy', 'route', () => undefined, [reorder('/units', ['a', 'b'])]],
  ['IE2 a replace at the path of the source', 'route', () => undefined, [replace('/units', listWire())]],
  ['IE2 a patch that is not of the type', 'route', () => undefined, [{ op: 'copy', path: '/units/a' } as any]],
  ['IE2 an added value that holds itself', 'route', () => undefined, [add('/units/z', selfHolding())]],
]

describe('W1 IE3: the Fault of an internal error', () => {
  it.each(errors)('W1 %s: internal, no stage, no key, its kind; line wait; invalid at once; a load heals', (_n, kind, first, patches) => {
    const { e, d, faults } = setup()
    first(e)
    feed(e, ...patches)
    expect(e.sourceState('/units')).toBe('unloaded')
    expect(faults).toEqual([])
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expectInternal(rep.faults[0], d.view, kind)
    if (kind === 'unknown-key') {
      // ruling X5: the engine's own error; for 'route' the class is not asserted
      expect(rep.faults[0].error).toBeInstanceOf(ProjectionInternalError)
      expect((rep.faults[0].error as ProjectionInternalError).kind).toBe('unknown-key')
    }
    expect(faults).toEqual([rep.faults[0]])
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'wait', patches: 0 })
    expect(d.view.state).not.toBe('live')
    expect(d.sink.calls).toEqual([])
    expect(rep.stale).toEqual(['/units'])
    e.load('/units', abc())
    const healed = e.flush()
    expect(healed.faults).toEqual([])
    expect(reportOf(healed, d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectBare(e, d)
  })

  it('IE3 V2 every live projection of the source is invalid when feed returns; feed itself reports nothing', () => {
    const { e, d, faults } = setup()
    const n = on(e, '/units', chain([], countOf))
    e.flush()
    expect(() => feed(e, replace('/units/ghost/score', 1))).not.toThrow()
    for (const v of [d.view, n.view]) {
      expect(v.state).toBe('invalid')
      expect(v.held).toBe(0)
      expect(kindOf(() => v.content())).toBe('lifecycle')
    }
    expect(faults).toEqual([])
  })

  it('W1 IE3 one fault per projection of the source; another source is not concerned', () => {
    const { e, d, faults } = setup()
    const b = on(e, '/units', plainList((r: any) => -r.score))
    const other = on(e, '/others', plainList())
    e.load('/others', abc())
    e.flush()
    ;[d, b, other].forEach(x => { x.sink.calls.length = 0 })
    feed(e, replace('/units/ghost/score', 1), replace('/others/a/score', 2))
    const rep = e.flush()
    expect(rep.faults).toHaveLength(2)
    for (const x of [d, b]) expectInternal(rep.faults.find(f => f.projection === x.view), x.view, 'unknown-key')
    expect(rep.faults[1].error).toBe(rep.faults[0].error) // ruling X5: one error object per source
    expect(faults).toHaveLength(2)
    expect(d.sink.calls).toEqual([])
    expect(b.sink.calls).toEqual([])
    expect(other.view.state).toBe('live')
    expect(reportOf(rep, other.view).path).toBe('delta')
    expect(e.flush().faults).toEqual([])
  })

  it('W1 its line is build when the source was loaded before the flush', () => {
    const { e, d } = setup()
    feed(e, remove('/units/ghost'))
    e.load('/units', abc())
    const rep = e.flush()
    expectInternal(rep.faults[0], d.view, 'unknown-key')
    expect(reportOf(rep, d.view).path).toBe('build')
    expectBare(e, d)
  })

  it('W1 its line is lost when the source was loaded with null before the flush', () => {
    const { e, d } = setup()
    feed(e, remove('/units/ghost'))
    e.load('/units', null)
    const rep = e.flush()
    expectInternal(rep.faults[0], d.view, 'unknown-key')
    expect(reportOf(rep, d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
  })

  it('W1 an unbuilt projection receives one too, and stays unbuilt', () => {
    const { e, faults } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    feed(e, remove('/units/ghost'))
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expectInternal(rep.faults[0], d.view, 'unknown-key')
    expect(faults).toHaveLength(1)
    expect(d.view.state).toBe('unbuilt')
    expect(reportOf(rep, d.view).path).toBe('wait')
  })

  it('W1 a lost projection receives one too', () => {
    const { e, d } = setup()
    e.load('/units', null)
    e.flush()
    feed(e, reorder('/units', []))
    expect(d.view.state).toBe('invalid') // ruling X3: at once
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expectInternal(rep.faults[0], d.view, 'unknown-key')
    expect(reportOf(rep, d.view).path).toBe('wait')
  })

  it('W1 a disposed projection receives none', () => {
    const { e, d } = setup()
    const b = on(e, '/units', plainList())
    e.flush()
    b.view.dispose()
    feed(e, remove('/units/ghost'))
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expectInternal(rep.faults[0], d.view, 'unknown-key')
  })

  it('W1 two errors on one source before a flush give one fault per projection, the first', () => {
    const { e, d, faults } = setup()
    feed(e, remove('/units/ghost'))
    e.load('/units', abc())
    feed(e, replace('/units', listWire()))
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expectInternal(rep.faults[0], d.view, 'unknown-key')
    expect(faults).toHaveLength(1)
  })

  it('W1 X6 the internal fault of a projection comes before the fault of its turn, the projections in order', () => {
    const { e, faults } = bare()
    const first = on(e, '/units', chain([shape((u: any) => { if (u.score === 99) throw new Error('x'); return rowOf(u) })], listOf()))
    const second = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    feed(e, remove('/units/ghost'))
    e.load('/units', listWire(unit('a', { score: 99 })))
    const rep = e.flush()
    expect(rep.faults.map(f => [f.projection === first.view ? 'first' : 'second', f.internal, f.kind])).toEqual([
      ['first', true, 'unknown-key'],
      ['first', false, 'threw'],
      ['second', true, 'unknown-key'],
    ])
    expect(rep.faults[1].projection).toBe(first.view)
    expect(rep.faults[2].projection).toBe(second.view)
    expect(faults).toHaveLength(3)
    faults.forEach((f, k) => expect(f).toBe(rep.faults[k]))
    expect(reportOf(rep, first.view).path).toBe('fault')
    expect(reportOf(rep, second.view).path).toBe('build')
  })

  it('IE1 IE3 no delta is made from a patch the copy could not take: no phantom row, the sink holds what it held', () => {
    const traced: unknown[] = []
    const { e, d } = setup({ trace: t => { traced.push(t) } })
    feed(e, replace('/units/a/score', 99), replace('/units/ghost/score', 1))
    e.flush()
    expect(traced).toEqual([])
    expect(d.sink.calls).toEqual([])
    expect(d.sink.keys()).toEqual(['a', 'b', 'c'])
  })

  it('FD0 a resolver that throws makes no Fault: feed throws that very error, the live projections are invalid at once', () => {
    const boom = new Error('boom')
    const { e, d, faults } = setup({ resolve: () => { throw boom } })
    expect(thrown(() => feed(e, move('/$limbo/1', '/units/z', null)))).toBe(boom)
    expect(d.view.state).toBe('invalid')
    const rep = e.flush()
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/units'])
  })
})

describe('IE1: a chain of steps is no difficulty', () => {
  it('IE1 a write then the removal of the item, one flush', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.at(1).score = 3 })
    w.step(r => { r.units.splice(1, 1) })
    expect(w.flush().faults).toEqual([])
    expectCoherent(w, d)
  })

  it('IE1 an arrival, a write under it and its removal, one flush: only the build was handed out', () => {
    const w = world({ units: 4 })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    w.step(r => { r.units.at(4).score = 1 })
    w.step(r => { r.units.pop() })
    expect(w.flush().faults).toEqual([])
    expect(d.sink.calls).toHaveLength(1)
  })
})

describe('IE4: a misuse is thrown at once to the caller', () => {
  it('IE4 a misuse never becomes a fault of a projection: no onFault, nothing in the report', () => {
    const { e, d, faults } = setup()
    expect(kindOf(() => e.load('/nobody', abc()))).toBe('lifecycle')
    expect(kindOf(() => e.load('/units', 3))).toBe('bad-source')
    expect(kindOf(() => e.define('units', plainList(), d.sink))).toBe('bad-source')
    expect(kindOf(() => e.define('/units', null as any, d.sink))).toBe('bad-chain')
    const gone = on(e, '/units', plainList())
    gone.view.dispose()
    expect(kindOf(() => gone.view.setContext({ a: 1 }))).toBe('lifecycle')
    expect(faults).toEqual([])
    expect(e.flush().faults).toEqual([])
    expect(d.view.state).toBe('live')
  })
})
