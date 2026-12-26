/**
 * Three cases the review of lot 3 asks beside `flush-reuse.test.ts` (spec/VIEWS.md: OP-H6, FL6, AT3, AT5, SR8, FB1):
 * calls refused while a pass over the dirty keys is under way, a `group` on the source of a fault, and the fold of a
 * map source whose slots lose and exchange items.
 */
import type { Chain, Engine, Terminal } from '../src/core'
import { abc, add, bare, expectBare, feed, listWire, move, on, remove, replace, reportOf, unit } from './bare'
import type { BareDefined } from './bare'
import { chain, countAgg, groupOf, listOf, plainList, shape, sumAgg, sumOf, thrown } from './rig'

/** A projection whose one `shape` records the keys it is called with, and its context's `k` when there is one. */
interface Spy extends BareDefined {
  /** the calls since the last `take` */
  take(): string[]
}

function spy(
  e: Engine, path: string, terminal: Terminal, context?: unknown, hook: (u: any, c: any) => void = () => undefined,
): Spy {
  let seen: string[] = []
  const ch: Chain = chain([shape((u: any, c: any) => {
    seen.push(c === undefined ? u.$id : `${u.$id}:${c.k}`)
    hook(u, c)
    return { name: u.name, score: u.score + (c === undefined ? 0 : c.k), group: u.group }
  })], terminal)
  const d = on(e, path, ch, context)
  return { ...d, take: () => { const out = seen; seen = []; return out } }
}

/** `expectBare`, then the calls its recomputation made are dropped. */
function coherent(e: Engine, s: Spy): void {
  expectBare(e, s)
  s.take()
}

const byScore = listOf((row: any) => row.score)
const ops = (s: Spy): string[] => s.sink.lastPatches().map(p => `${p.op} ${p.path}`).sort()
const content = (s: Spy): Array<[string, unknown]> => (s.view.content() as any).entries.map((x: any) => [x.key, x.row])

describe('calls refused while the dirty keys are being derived (FL6, OP-H6)', () => {
  it('FL6 OP-H6 feed, load and dispose from a stage: refused, and the pass goes on over the keys it had', () => {
    const { e, faults } = bare()
    let armed = false
    let refused: any[] = []
    let victim: BareDefined
    const hook = (u: any): void => {
      if (!armed || u.$id !== 'b') return
      refused.push(
        thrown(() => feed(e, replace('/units/c/score', 99))),
        thrown(() => e.load('/units', abc())),
        thrown(() => victim.view.dispose()),
      )
    }
    const sorted = spy(e, '/units', byScore, undefined, hook)
    const inSource = spy(e, '/units', listOf(), undefined, hook)
    victim = on(e, '/units', plainList())
    // `b` and `c` tie on their sort key: the move of `b` is seen in both lists
    e.load('/units', listWire(unit('a', { score: 10 }), unit('b', { score: 20 }), unit('c', { score: 20 })))
    e.flush()
    sorted.take()
    inSource.take()

    armed = true
    feed(e, move('/units/b', '/$limbo/1'), move('/$limbo/1', '/units/b', 'c'), replace('/units/c/name', 'cc'))
    const rep = e.flush()
    armed = false

    expect(refused.map(x => x?.kind)).toEqual(Array(6).fill('reentrant'))
    expect(rep.faults).toEqual([])
    expect(faults).toEqual([])
    expect(victim.view.state).toBe('live')
    for (const s of [sorted, inSource]) {
      expect(s.take()).toEqual(['b', 'c'])
      expect(reportOf(rep, s.view)).toMatchObject({ path: 'delta', derived: 2 })
      expect(ops(s)).toEqual(['move /b', 'replace /c'])
      expect(s.sink.keys()).toEqual(['a', 'c', 'b'])
      coherent(e, s)
    }
    expectBare(e, victim)

    const next = e.flush()
    expect(next.projections.map(p => p.path)).toEqual(['idle', 'idle', 'idle'])
    expect([sorted.take(), inSource.take()]).toEqual([[], []])
  })
})

describe('a group on the source of a fault (AT3, AT5, OP-G3, OP-G6)', () => {
  const grouped = groupOf((r: any) => r.group, [countAgg, sumAgg((r: any) => r.score)], (_key, values) => values[1])

  it.each(['delta', 'fold'] as const)('AT3 AT5 on the %s path: a group cut short is rebuilt right, the group after it is right', path => {
    const { e, faults } = bare()
    const bad = spy(e, '/units', grouped, { k: 1, poison: true }, (u, c) => {
      if (c.poison && u.score === -1) throw new Error('poison')
    })
    const good = spy(e, '/units', grouped, { k: 2 })
    e.load('/units', listWire(
      unit('a', { score: 10, group: 'x' }), unit('b', { score: 20, group: 'y' }),
      unit('c', { score: 30, group: 'x' }), unit('d', { score: 40, group: 'y' }),
    ))
    e.flush()
    bad.take()
    good.take()
    bad.sink.calls.length = 0

    const step = path === 'fold' ? 10 : 0
    const k = 2 + step
    if (path === 'fold') {
      bad.view.setContext({ k: 1 + step, poison: true })
      good.view.setContext({ k })
    }
    // before the fault: an arrival in a new group, a leaver, and a member that changes of group
    feed(e, add('/units/z', unit('z', { score: 5, group: 'w' })), remove('/units/a'))
    feed(e, replace('/units/b/group', 'x'), replace('/units/c/score', -1), replace('/units/d/score', 41))
    const rep = e.flush()
    expect(faults).toHaveLength(1)
    expect(faults[0]).toMatchObject({ projection: bad.view, kind: 'threw', stage: 0, key: 'c' })
    expect(rep.faults).toHaveLength(1)
    expect(bad.view.state).toBe('invalid')
    expect(bad.sink.calls).toEqual([])
    expect(content(good)).toEqual([['w', [1, 5 + k]], ['x', [2, 19 + 2 * k]], ['y', [1, 41 + k]]])
    coherent(e, good)

    feed(e, replace('/units/c/score', 30))
    const next = e.flush()
    expect(next.faults).toEqual([])
    expect(reportOf(next, bad.view)).toMatchObject({ path: 'build', derived: 4 })
    expect(bad.sink.calls.map(c => c.kind)).toEqual(['assign'])
    const b = 1 + step
    expect(content(bad)).toEqual([['w', [1, 5 + b]], ['y', [1, 41 + b]], ['x', [2, 50 + 2 * b]]])
    expect(content(good)).toEqual([['w', [1, 5 + k]], ['y', [1, 41 + k]], ['x', [2, 50 + 2 * k]]])
    coherent(e, bad)
    coherent(e, good)
  })
})

describe('the fold of a map source (FB1, SR8, OP-H6)', () => {
  const mapWire = (...entries: Array<[string, any]>): any => ({ $map: entries.map(([$key, value]) => ({ $key, value })) })

  it('FB1 SR8 OP-H6 a leaver and two slots that exchange their items: content, order and calls of the full pass', () => {
    let traced: Array<{ view: unknown; keys: Array<string | number> }> = []
    const { e, faults } = bare({ trace: t => { traced.push({ view: t.projection, keys: t.deltas.map(d => d.key) }) } })
    const inSource = spy(e, '/m', listOf(), { k: 0 })
    const sorted = spy(e, '/m', byScore, { k: 0 })
    const total = spy(e, '/m', sumOf((r: any) => r.score), { k: 0 })
    const all = [inSource, sorted, total]
    e.load('/m', mapWire(
      ['k1', unit('a', { score: 10 })], ['k2', unit('b', { score: 20 })],
      ['k3', unit('c', { score: 30 })], ['k4', unit('d', { score: 40 })],
    ))
    e.flush()
    for (const s of all) s.take()

    for (const s of all) s.view.setContext({ k: 1 })
    feed(e, remove('/m/k2'))
    feed(e, move('/m/k1', '/$limbo/1'), move('/m/k3', '/$limbo/2'), move('/$limbo/2', '/m/k1', null), move('/$limbo/1', '/m/k3', 'k1'))
    const rep = e.flush()

    expect(faults).toEqual([])
    for (const s of all) {
      expect(s.take()).toEqual(['c:1', 'a:1', 'd:1'])
      expect(reportOf(rep, s.view)).toMatchObject({ path: 'fold', derived: 3 })
      expect(traced.filter(t => t.view === s.view).flatMap(t => t.keys).sort()).toEqual(['a', 'b', 'c', 'd'])
      expect(s.view.held).toBe(3)
    }
    expect(inSource.sink.keys()).toEqual(['c', 'a', 'd'])
    expect(sorted.sink.keys()).toEqual(['a', 'c', 'd'])
    expect(content(sorted).map(([, row]) => (row as any).score)).toEqual([11, 31, 41])
    expect(total.sink.scalar).toBe(83)
    for (const s of all) coherent(e, s)

    traced = []
    for (const s of all) s.sink.calls.length = 0
    expect(e.flush().projections.map(p => p.path)).toEqual(['idle', 'idle', 'idle'])
    for (const s of all) expect([s.take(), s.sink.calls]).toEqual([[], []])

    feed(e, replace('/m/k1/score', 35))
    e.flush()
    for (const s of all) {
      expect(s.take()).toEqual(['c:1'])
      expect(traced.filter(t => t.view === s.view).flatMap(t => t.keys)).toEqual(['c'])
      coherent(e, s)
    }
    expect(total.sink.scalar).toBe(88)
  })
})
