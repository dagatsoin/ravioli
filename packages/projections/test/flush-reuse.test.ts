/**
 * What a flush may share between keys, projections, sources and flushes (spec/VIEWS.md: OP-H6, AT3, AT4, FL4, FL6,
 * FL7), pinned before the closures of a flush are made once: the dirty keys are derived in the order first recorded,
 * and nothing of one pass, whole or cut short, is found in the next one.
 */
import type { Chain, Engine, Terminal, Trace } from '../src/core'
import { abc, add, bare, expectBare, feed, listWire, move, on, remove, reorder, replace, reportOf, unit } from './bare'
import type { BareDefined } from './bare'
import { chain, countAgg, groupOf, listOf, plainList, shape, sumAgg, sumOf, thrown } from './rig'

const mapWire = (...entries: Array<[string, any]>): any => ({ $map: entries.map(([$key, value]) => ({ $key, value })) })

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
const sum = sumOf((row: any) => row.score)

/** The traces since the last take, as `[at, keys]` per projection; the keys are copied when the trace is called. */
function tracer(onTrace: (t: Trace) => void = () => undefined) {
  let seen: Array<{ view: unknown; at: string; keys: Array<string | number> }> = []
  return {
    trace: (t: Trace) => {
      seen.push({ view: t.projection, at: t.at, keys: t.deltas.map(d => d.key) })
      onTrace(t)
    },
    of: (d: BareDefined, at = 'cut'): Array<string | number> =>seen.filter(t => t.view === d.view && t.at === at).flatMap(t => t.keys).sort(),
    clear: () => { seen = [] },
  }
}

const five = (): any => listWire(...['a', 'b', 'c', 'd', 'e'].map((id, i) => unit(id, { score: (i + 1) * 10 })))

describe('the dirty keys are derived in the order first recorded (OP-H6)', () => {
  it('OP-H6 FL5 a list source: batches of writes, an add, a move, a removal and a re-rank; a second projection alike', () => {
    const { e, faults } = bare()
    const one = spy(e, '/units', listOf())
    const two = spy(e, '/units', byScore)
    e.load('/units', five())
    e.flush()
    one.take()
    two.take()
    const check = (calls: string[], order: string[]): void => {
      for (const s of [one, two]) {
        expect(s.take()).toEqual(calls)
        expect((s.view.content() as any).entries).toHaveLength(order.length)
        coherent(e, s)
      }
      expect(one.sink.keys()).toEqual(order)
    }

    feed(e, replace('/units/c/score', 31))
    feed(e, add('/units/z', unit('z', { score: 5 })))
    feed(e, move('/units/b', '/$limbo/1'), move('/$limbo/1', '/units/b', 'e'))
    feed(e, replace('/units/a/score', 11), replace('/units/c/score', 32), replace('/units/z/score', 6))
    feed(e, remove('/units/d'))
    e.flush()
    check(['c', 'z', 'b', 'a'], ['z', 'a', 'c', 'e', 'b'])

    // a key removed and added again keeps the place of its first recording
    feed(e, replace('/units/e/score', 51))
    feed(e, replace('/units/a/score', 12))
    feed(e, remove('/units/e'))
    feed(e, add('/units/e', unit('e', { score: 52 })))
    e.flush()
    check(['e', 'a'], ['e', 'z', 'a', 'c', 'b'])

    // with a reorder, the calls still follow the recordings and not the new order of the source
    feed(e, replace('/units/c/score', 33))
    feed(e, reorder('/units', ['b', 'c', 'a', 'z', 'e']))
    feed(e, replace('/units/a/score', 13))
    const rep = e.flush()
    expect(reportOf(rep, one.view)).toMatchObject({ path: 'delta', reranked: true, derived: 2 })
    check(['c', 'a'], ['b', 'c', 'a', 'z', 'e'])

    e.flush()
    check([], ['b', 'c', 'a', 'z', 'e'])
    expect(faults).toEqual([])
  })

  it('OP-H6 SR8 a map source: writes, a removal and an add, two slots that exchange their items, then one write', () => {
    const { e, faults } = bare()
    const one = spy(e, '/m', listOf())
    const two = spy(e, '/m', sum, { k: 0 })
    e.load('/m', mapWire(['k1', unit('a')], ['k2', unit('b')], ['k3', unit('c')]))
    e.flush()
    one.take()
    two.take()
    const check = (ids: string[]): void => {
      expect(one.take()).toEqual(ids)
      expect(two.take()).toEqual(ids.map(id => `${id}:0`))
      coherent(e, one)
      coherent(e, two)
    }

    feed(e, replace('/m/k3/score', 2))
    feed(e, replace('/m/k1/score', 3))
    feed(e, remove('/m/k2'), add('/m/k4', unit('z'), 'k3'))
    feed(e, replace('/m/k3/score', 4))
    e.flush()
    check(['c', 'a', 'z'])

    feed(e, move('/m/k1', '/$limbo/1'), move('/m/k3', '/$limbo/2'), move('/$limbo/2', '/m/k1', null), move('/$limbo/1', '/m/k3', 'k1'))
    e.flush()
    check(['a', 'c'])
    expect(one.sink.keys()).toEqual(['c', 'a', 'z'])

    feed(e, replace('/m/k4/score', 9))
    e.flush()
    check(['z'])
    expect(faults).toEqual([])
  })
})

describe('several projections and sources in one flush, the first one faulting (AT3, AT4, FL4)', () => {
  it.each(['delta', 'fold'] as const)('AT3 AT4 OP-H6 on the %s path: the others are right, then and in the flushes after', path => {
    const t = tracer()
    const { e, faults } = bare({ trace: t.trace })
    const poison = (u: any, c: any): void => { if (c.poison && u.score === -1) throw new Error('poison') }
    const bad = spy(e, '/units', byScore, { k: 1, poison: true }, poison)
    const list = spy(e, '/units', byScore, { k: 2 })
    const total = spy(e, '/units', sum, { k: 3 })
    const other = spy(e, '/others', groupOf((r: any) => r.group, [countAgg, sumAgg((r: any) => r.score)]), { k: 4 })
    const all = [bad, list, total, other]
    e.load('/units', listWire(...['a', 'b', 'c', 'd'].map((id, i) => unit(id, { score: (i + 1) * 10 }))))
    e.load('/others', abc())
    e.flush()
    for (const s of all) {
      s.take()
      s.sink.calls.length = 0
    }
    t.clear()

    const step = path === 'fold' ? 10 : 0
    const k = { bad: 1 + step, list: 2 + step, total: 3 + step, other: 4 + step }
    if (path === 'fold') {
      bad.view.setContext({ k: k.bad, poison: true })
      list.view.setContext({ k: k.list })
      total.view.setContext({ k: k.total })
      other.view.setContext({ k: k.other })
    }
    // the fault comes after an arrival, a leaver and a change were taken in
    feed(e, add('/units/z', unit('z', { score: 5 })), remove('/units/a'))
    feed(e, replace('/units/d/score', 41), replace('/units/c/score', -1), replace('/units/b/score', 21))
    feed(e, replace('/others/b/score', 22))
    const rep = e.flush()

    const calls = (ids: string[], n: number): string[] => ids.map(id => `${id}:${n}`)
    const derived = path === 'delta' ? ['z', 'd', 'c', 'b'] : ['z', 'b', 'c', 'd']
    expect(bad.take()).toEqual(calls(derived.slice(0, derived.indexOf('c') + 1), k.bad))
    expect(list.take()).toEqual(calls(derived, k.list))
    expect(total.take()).toEqual(calls(derived, k.total))
    expect(other.take()).toEqual(calls(path === 'delta' ? ['b'] : ['a', 'b', 'c'], k.other))

    expect(rep.faults).toHaveLength(1)
    expect(faults).toHaveLength(1)
    expect(faults[0]).toMatchObject({ projection: bad.view, kind: 'threw', stage: 0, key: 'c' })
    expect(bad.view.state).toBe('invalid')
    expect(bad.sink.calls).toEqual([])
    expect(t.of(bad)).toEqual([])
    for (const s of [list, total]) {
      expect(reportOf(rep, s.view)).toMatchObject({ path, derived: 4 })
      expect(t.of(s)).toEqual(['a', 'b', 'c', 'd', 'z'])
    }
    expect(t.of(other)).toEqual(path === 'delta' ? ['b'] : ['a', 'b', 'c'])
    expect(t.of(other, 'group')).toEqual(path === 'delta' ? ['y'] : ['x', 'y'])
    expect(total.sink.lastPatches()).toEqual([{ op: 'replace', path: '', value: 5 + 21 - 1 + 41 + 4 * k.total }])
    for (const s of [list, total, other]) coherent(e, s)

    // the next flush: the faulted one is built from the whole source, the others see only what was written
    for (const s of all) s.sink.calls.length = 0
    t.clear()
    feed(e, replace('/units/c/score', 30))
    const next = e.flush()
    expect(next.faults).toEqual([])
    expect(bad.take()).toEqual(calls(['z', 'b', 'c', 'd'], k.bad))
    expect(reportOf(next, bad.view)).toMatchObject({ path: 'build', derived: 4 })
    expect(bad.sink.calls.map(c => c.kind)).toEqual(['assign'])
    for (const [s, n] of [[list, k.list], [total, k.total]] as const) {
      expect(s.take()).toEqual(calls(['c'], n))
      expect(reportOf(next, s.view)).toMatchObject({ path: 'delta', derived: 1 })
      expect(t.of(s)).toEqual(['c'])
    }
    expect(list.sink.lastPatches().map(p => `${p.op} ${p.path}`)).toEqual(['replace /c', 'move /c'])
    expect(total.sink.lastPatches()).toEqual([{ op: 'replace', path: '', value: 5 + 21 + 30 + 41 + 4 * k.total }])
    expect(other.take()).toEqual([])
    expect(other.sink.calls).toEqual([])
    for (const s of all) coherent(e, s)

    for (const s of all) s.sink.calls.length = 0
    t.clear()
    expect(e.flush().projections.map(p => p.path)).toEqual(['idle', 'idle', 'idle', 'idle'])
    for (const s of all) {
      expect(s.take()).toEqual([])
      expect(s.sink.calls).toEqual([])
    }
  })
})

interface Interruption {
  name: string
  /** `true`: the projection it strikes is dropped and built again by the next flush */
  faults: boolean
  /** `true`: the flush throws what an observer threw */
  throws: boolean
  /** where it strikes, once */
  at: 'stage' | 'sink' | 'trace' | 'stage and onFault'
  act?: (e: Engine) => void
}

const boom = (): never => { throw new Error('boom') }
const INTERRUPTIONS: Interruption[] = [
  { name: 'a stage that throws', at: 'stage', faults: true, throws: false, act: boom },
  { name: 'a stage that lets a reentrant refusal out', at: 'stage', faults: true, throws: false, act: e => { e.flush() } },
  { name: 'a stage that catches a reentrant refusal', at: 'stage', faults: false, throws: false, act: e => { thrown(() => e.flush()) } },
  { name: 'a sink that throws', at: 'sink', faults: true, throws: false },
  { name: 'a trace that throws', at: 'trace', faults: false, throws: true, act: boom },
  { name: 'a trace that lets a reentrant refusal out', at: 'trace', faults: false, throws: true, act: e => { e.flush() } },
  { name: 'an onFault that throws', at: 'stage and onFault', faults: true, throws: true },
]

describe('the flush after one that was disturbed (AT3, AT5, FL6, FL7)', () => {
  it.each(INTERRUPTIONS)('OP-H6 FL7 after $name: the next flush holds nothing of the one before', interruption => {
    const { at, act } = interruption
    let armed = false
    let struck: unknown
    const fire = (): void => {
      armed = false
      act!(e)
    }
    const t = tracer(x => { if (armed && at === 'trace' && x.projection === struck) fire() })
    const { e, faults } = bare({ trace: t.trace, onFault: () => { if (at === 'stage and onFault') boom() } })
    const hit = spy(e, '/units', listOf(), undefined, u => {
      if (!armed || u.$id !== 'b') return
      if (at === 'stage') fire()
      if (at === 'stage and onFault') { armed = false; boom() }
    })
    struck = hit.view
    const list = spy(e, '/units', listOf())
    const total = spy(e, '/units', sum)
    const other = spy(e, '/others', listOf())
    const all = [hit, list, total, other]
    e.load('/units', abc())
    e.load('/others', abc())
    e.flush()
    for (const s of all) s.take()

    armed = true
    if (at === 'sink') hit.sink.throwNext = new Error('sink')
    feed(e, add('/units/z', unit('z', { score: 5 })), remove('/units/a'), replace('/units/b/score', 21))
    feed(e, replace('/others/a/score', 12))
    expect(thrown(() => e.flush()) !== undefined).toBe(interruption.throws)
    expect(faults).toHaveLength(interruption.faults ? 1 : 0)
    expect(hit.view.state).toBe(interruption.faults ? 'invalid' : 'live')
    for (const s of interruption.faults ? [list, total, other] : all) coherent(e, s)

    for (const s of all) {
      s.take()
      s.sink.calls.length = 0
    }
    t.clear()
    feed(e, replace('/units/c/score', 35))
    const next = e.flush()
    expect(next.faults).toEqual([])
    expect(faults).toHaveLength(interruption.faults ? 1 : 0)

    for (const s of [list, total]) {
      expect(s.take()).toEqual(['c'])
      expect(reportOf(next, s.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
      expect(t.of(s)).toEqual(['c'])
    }
    expect(list.sink.lastPatches().map(p => `${p.op} ${p.path}`)).toEqual(['replace /c'])
    expect(total.sink.lastPatches()).toEqual([{ op: 'replace', path: '', value: 5 + 21 + 35 }])
    expect(other.take()).toEqual([])
    expect(other.sink.calls).toEqual([])

    if (interruption.faults) {
      expect(hit.take()).toEqual(['z', 'b', 'c'])
      expect(reportOf(next, hit.view)).toMatchObject({ path: 'build', derived: 3 })
      expect(hit.sink.calls.map(c => c.kind)).toEqual(['assign'])
    } else {
      expect(hit.take()).toEqual(['c'])
      expect(reportOf(next, hit.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
      expect(hit.sink.lastPatches().map(p => `${p.op} ${p.path}`)).toEqual(['replace /c'])
      expect(t.of(hit)).toEqual(['c'])
    }
    for (const s of all) coherent(e, s)
  })
})

describe('a pass that is under way while another one runs (FL6, RC4)', () => {
  it.each(['delta', 'fold'] as const)(
    'OP-H6 FL6 another engine flushed and a recompute asked from a stage, on the %s path: neither pass is disturbed',
    path => {
      const inner = bare()
      const nested = spy(inner.e, '/units', byScore, { k: 0 })
      inner.e.load('/units', listWire(unit('p', { score: 1 }), unit('q', { score: 2 }), unit('r', { score: 3 })))
      inner.e.flush()
      nested.take()

      const t = tracer()
      const { e, faults } = bare({ trace: t.trace })
      let armed = false
      let recomputed: any
      const outer = spy(e, '/units', byScore, { k: 0 }, u => {
        if (!armed || u.$id !== 'b') return
        armed = false
        feed(inner.e, remove('/units/p'), replace('/units/r/score', 0), add('/units/s', unit('s', { score: 9 })))
        expect(inner.e.flush().faults).toEqual([])
        recomputed = e.recompute(outer.view, plainList())
      })
      e.load('/units', five())
      e.flush()
      outer.take()
      t.clear()

      armed = true
      if (path === 'fold') outer.view.setContext({ k: 100 })
      feed(e, replace('/units/d/score', 1), remove('/units/a'))
      feed(e, replace('/units/b/score', 99), add('/units/z', unit('z', { score: 5 })), replace('/units/c/score', 2))
      expect(e.flush().faults).toEqual([])

      expect(outer.take()).toEqual((path === 'delta' ? ['d:0', 'b:0', 'z:0', 'c:0'] : ['z:100', 'b:100', 'c:100', 'd:100', 'e:100']))
      expect(t.of(outer)).toEqual(path === 'delta' ? ['a', 'b', 'c', 'd', 'z'] : ['a', 'b', 'c', 'd', 'e', 'z'])
      expect(recomputed.entries.map((x: any) => x.key)).toEqual(['z', 'b', 'c', 'd', 'e'])
      expect(nested.take()).toEqual(['r:0', 's:0'])
      coherent(e, outer)
      coherent(inner.e, nested)
      expect(nested.sink.keys()).toEqual(['r', 'q', 's'])
      expect([...faults, ...inner.faults]).toEqual([])
    },
  )
})
