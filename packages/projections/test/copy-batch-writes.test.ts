/**
 * Several patches under one item, in one batch and across batches (spec/VIEWS.md, SR4, its permission "inside one batch",
 * with EQ1 and FN1): whatever the engine writes again, nothing that was given, that the copy held before the batch or that
 * was handed out is ever written, and a later batch always shows its new content. Beside `copy.test.ts`.
 */
import { createEngine } from '../src/core'
import type { Delta, Engine, EngineOptions, Patch, Sink, Trace } from '../src/core'
import { add, bare, expectBare, feed, listWire, move, on, remove, replace, reorder, reportOf } from './bare'
import type { BareDefined } from './bare'
import {
  chain, copyWire, countOf, groupOf, itemValue, keep, listOf, sumAgg, sumOf, thrown,
} from './rig'
import { applyPatches, Rng } from './replay-tools'

/** An item that holds an own object (`sub`) and a list: its item value is another object than its wire. */
const deep = (id: string, over: Record<string, unknown> = {}): any => ({
  $id: id, name: `n-${id}`, score: 1, sub: { $id: `${id}-sub`, n: 1, m: 1 }, tags: { $list: [] }, ...over,
})
/** An item of leaves only: its item value is its wire (SR5). */
const flat = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, name: `n-${id}`, score: 1, group: 'x', ...over })
const tag = (id: string, n: number): any => ({ $id: id, n })
const mapWire = (...values: any[]): any => ({ $map: values.map(value => ({ $key: `k-${value.$id}`, value })) })

const COUNT = chain([], countOf)
const nothing: Sink = { assign: () => undefined, patch: () => undefined }

function sources(wires: Record<string, unknown>, options?: EngineOptions): Engine {
  const e = createEngine(options)
  for (const path of Object.keys(wires)) {
    e.define(path, COUNT, nothing)
    e.load(path, wires[path])
  }
  return e
}
const item = (e: Engine, id: string, path = '/units'): any =>
  (e.sourceWire(path) as any).$list.find((c: any) => c.$id === id)?.value
/** The item wires the copy holds (`sourceWire` makes the collection around them anew at each call). */
const wiresOf = (e: Engine, path = '/units'): unknown[] => (e.sourceWire(path) as any).$list.map((c: any) => c.value)

const deepFrozen = (v: any): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

/** Objects held by someone else than the copy, with what they read when they were taken. */
function held(...objects: unknown[]): () => void {
  const was = objects.map(o => copyWire(o))
  return () => {
    objects.forEach((o, i) => {
      expect(o).toEqual(was[i])
      expect(deepFrozen(o)).toBe(true)
    })
  }
}

describe('SR4: two patches of one batch under one item', () => {
  const cases: Array<[string, any, Patch[], any, string[]]> = [
    [
      'two members',
      deep('a'),
      [replace('/units/a/score', 2), replace('/units/a/name', 'new')],
      deep('a', { score: 2, name: 'new' }),
      ['sub', 'tags'],
    ],
    [
      'a member then a deeper leaf',
      deep('a'),
      [replace('/units/a/score', 2), replace('/units/a/sub/n', 9)],
      deep('a', { score: 2, sub: { $id: 'a-sub', n: 9, m: 1 } }),
      ['tags'],
    ],
    [
      'two deeper leaves then a member',
      deep('a'),
      [replace('/units/a/sub/n', 9), replace('/units/a/sub/m', 8), replace('/units/a/score', 2)],
      deep('a', { score: 2, sub: { $id: 'a-sub', n: 9, m: 8 } }),
      ['tags'],
    ],
    [
      'the elements of a list under the item',
      deep('a', { tags: listWire(tag('t1', 1), tag('t2', 2)) }),
      [add('/units/a/tags/t3', tag('t3', 3), 't2'), add('/units/a/tags/t0', tag('t0', 0), null), remove('/units/a/tags/t1'),
        reorder('/units/a/tags', ['t3', 't2', 't0']), replace('/units/a/tags/t2/n', 20)],
      deep('a', { tags: listWire(tag('t3', 3), tag('t2', 20), tag('t0', 0)) }),
      ['sub'],
    ],
    [
      'the added keys of an object',
      { $id: 'a', sub: { $id: 's', n: 1 }, $added: [{ $key: 'x', value: 1 }] },
      [replace('/units/a/x', 2), add('/units/a/y', 3, 'x'), replace('/units/a/y', 4)],
      { $id: 'a', sub: { $id: 's', n: 1 }, $added: [{ $key: 'x', value: 2 }, { $key: 'y', value: 4 }] },
      ['sub'],
    ],
  ]

  it.each(cases)('SR4 %s: the wire of before is unchanged and frozen; the wire after is another object, deep-frozen, shares what no patch touched', (_name, wire, patches, after, shared) => {
    const e = sources({ '/units': listWire(wire, deep('b')) })
    const before = item(e, 'a')
    const other = item(e, 'b')
    const unchanged = held(before, other)
    feed(e, ...copyWire(patches))
    unchanged()
    const now = item(e, 'a')
    expect(now).not.toBe(before)
    expect(now).toEqual(after)
    expect(deepFrozen(now)).toBe(true)
    for (const k of shared) expect(now[k]).toBe(before[k])
    expect(item(e, 'b')).toBe(other)
  })

  it('SR4 the snapshot given to load is never written', () => {
    const wire = listWire(deep('a'), flat('b'))
    const unchanged = held(wire, wire.$list[0].value, wire.$list[1].value)
    const e = sources({ '/units': wire })
    feed(e, replace('/units/a/sub/n', 2), replace('/units/a/sub/m', 3), replace('/units/b/score', 4), replace('/units/b/name', 'y'))
    unchanged()
    expect(item(e, 'a').sub).toEqual({ $id: 'a-sub', n: 2, m: 3 })
    expect(item(e, 'b')).toEqual(flat('b', { score: 4, name: 'y' }))
  })
})

describe('SR4: an object that was given is never written, even in the batch that gives it', () => {
  it.each([['of leaves', flat], ['with parts', deep]] as Array<[string, typeof flat]>)('SR4 an item %s that arrives by add and is patched in the same batch', (_name, make) => {
    const e = sources({ '/units': listWire(deep('a')) })
    const value = make('d')
    feed(e, add('/units/d', value, 'a'), replace('/units/d/score', 2), replace('/units/d/name', 'new'))
    expect(value).toEqual(make('d'))
    expect(deepFrozen(value)).toBe(true)
    const now = item(e, 'd')
    expect(now).not.toBe(value)
    expect(now).toEqual(make('d', { score: 2, name: 'new' }))
    expect(deepFrozen(now)).toBe(true)
  })

  it('SR4 the value of a replace at the slot, and of a node replace under the item, patched in the same batch', () => {
    const e = sources({ '/units': listWire(deep('a'), deep('b')) })
    const whole = deep('a', { score: 5 })
    const node = { $id: 'b-sub2', n: 5, m: 5 }
    feed(e, replace('/units/a', whole), replace('/units/a/name', 'new'), replace('/units/a/sub/n', 6),
      replace('/units/b/sub', node), replace('/units/b/sub/n', 6), replace('/units/b/sub/m', 7))
    expect(whole).toEqual(deep('a', { score: 5 }))
    expect(node).toEqual({ $id: 'b-sub2', n: 5, m: 5 })
    expect(item(e, 'a')).toEqual(deep('a', { score: 5, name: 'new', sub: { $id: 'a-sub', n: 6, m: 1 } }))
    expect(item(e, 'b').sub).toEqual({ $id: 'b-sub2', n: 6, m: 7 })
    expect(deepFrozen(item(e, 'a'))).toBe(true)
    expect(deepFrozen(item(e, 'b'))).toBe(true)
  })

  it('SR4 an item patched, moved out through the limbo and back, then patched again in one batch', () => {
    const e = sources({ '/units': listWire(deep('a'), deep('b'), deep('c')) })
    const before = item(e, 'a')
    const unchanged = held(before)
    feed(e, replace('/units/a/score', 2), replace('/units/a/sub/n', 3), move('/units/a', '/$limbo/a'),
      move('/$limbo/a', '/units/a', 'c'), replace('/units/a/score', 4), replace('/units/a/sub/m', 5))
    unchanged()
    expect((e.sourceWire('/units') as any).$list.map((c: any) => c.$id)).toEqual(['b', 'c', 'a'])
    expect(item(e, 'a')).toEqual(deep('a', { score: 4, sub: { $id: 'a-sub', n: 3, m: 5 } }))
    expect(deepFrozen(item(e, 'a'))).toBe(true)
  })

  it('SR4 an item patched, moved to another source, then patched there in one batch', () => {
    const e = sources({ '/units': listWire(deep('a')), '/others': listWire() })
    const before = item(e, 'a')
    const unchanged = held(before)
    feed(e, replace('/units/a/score', 2), move('/units/a', '/$limbo/a'), move('/$limbo/a', '/others/a', null),
      replace('/others/a/name', 'there'), replace('/others/a/sub/n', 3))
    unchanged()
    expect(item(e, 'a', '/others')).toEqual(deep('a', { score: 2, name: 'there', sub: { $id: 'a-sub', n: 3, m: 1 } }))
    expect(deepFrozen(item(e, 'a', '/others'))).toBe(true)
  })

  it('SR4 one object given at two places: the patches under each are its own', () => {
    const e = sources({ '/units': listWire(), '/others': listWire() })
    const value = deep('s')
    feed(e, add('/units/s', value, null), add('/others/s', value, null), replace('/units/s/score', 2),
      replace('/units/s/sub/n', 3), replace('/others/s/score', 4), replace('/others/s/sub/m', 5))
    expect(value).toEqual(deep('s'))
    expect(item(e, 's')).toEqual(deep('s', { score: 2, sub: { $id: 's-sub', n: 3, m: 1 } }))
    expect(item(e, 's', '/others')).toEqual(deep('s', { score: 4, sub: { $id: 's-sub', n: 1, m: 5 } }))
  })

  it('SR4 SR7 the answer of the resolver is not written by the batches that follow', () => {
    const answer = deep('z')
    const e = sources({ '/units': listWire(deep('a')) }, { resolve: () => answer })
    feed(e, move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', 'a'))
    expect(item(e, 'z')).toBe(answer)
    feed(e, replace('/units/z/score', 2), replace('/units/z/sub/n', 3))
    expect(answer).toEqual(deep('z'))
    expect(item(e, 'z')).toEqual(deep('z', { score: 2, sub: { $id: 'z-sub', n: 3, m: 1 } }))
  })
})

describe('SR4: what a resolver reads in the middle of a batch', () => {
  it('SR4 SR7 the wire read through sourceWire is frozen, and a later patch under the same item does not change it', () => {
    const read: any[] = []
    let unchanged: () => void = () => { throw new Error('the resolver was not asked') }
    const e: Engine = sources({ '/units': listWire(deep('a'), deep('b')) }, {
      resolve: () => {
        const a = item(e, 'a')
        read.push(a)
        unchanged = held(a, ...wiresOf(e))
        return deep('z')
      },
    })
    feed(e, replace('/units/a/score', 2), replace('/units/a/sub/n', 3),
      move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null),
      replace('/units/a/score', 4), replace('/units/a/sub/m', 5))
    expect(read).toHaveLength(1)
    expect(read[0]).toEqual(deep('a', { score: 2, sub: { $id: 'a-sub', n: 3, m: 1 } }))
    unchanged()
    expect(item(e, 'a')).toEqual(deep('a', { score: 4, sub: { $id: 'a-sub', n: 3, m: 5 } }))
    expect(deepFrozen(item(e, 'a'))).toBe(true)
  })
})

/** A bare engine that keeps the deltas of the cut. */
function traced(): { e: Engine; deltas: () => Array<Delta<any>> } {
  const traces: Trace[] = []
  const { e } = bare({ trace: t => { traces.push(t) } })
  return { e, deltas: () => traces.splice(0).filter(t => t.at === 'cut').flatMap(t => [...t.deltas]) as Array<Delta<any>> }
}

const PLAIN = chain([], listOf())

describe('a chain with no shape: the row is the item value', () => {
  const kinds: Array<[string, (id: string) => any, (n: number) => Patch[], (n: number) => any]> = [
    [
      'an item of leaves', id => flat(id),
      n => [replace('/units/a/score', n), replace('/units/a/name', `v${n}`)],
      n => flat('a', { score: n, name: `v${n}` }),
    ],
    [
      'an item with parts', id => deep(id),
      n => [replace('/units/a/sub/n', n), replace('/units/a/sub/m', n)],
      n => ({ ...deep('a', { sub: { $id: 'a-sub', n, m: n } }), tags: [] }),
    ],
  ]

  it.each(kinds)('SR4 EQ1 FN1 %s, two batches with a flush between: each delta leaves, old still reads the content before, cur is another object', (_name, make, writes, value) => {
    const t = traced()
    const d = on(t.e, '/units', PLAIN)
    t.e.load('/units', listWire(make('a'), make('b')))
    t.e.flush()
    const first = d.sink.rows()[0] as any
    const firstUnchanged = held(first)
    let shown = first
    for (const n of [2, 3]) {
      const unchanged = held(shown)
      feed(t.e, ...writes(n))
      // nothing handed out moves before the flush either
      unchanged()
      t.e.flush()
      unchanged()
      firstUnchanged()
      const deltas = t.deltas()
      expect(deltas.map(x => x.key)).toEqual(['a'])
      expect(deltas[0].old).toBe(shown)
      expect(deltas[0].cur).not.toBe(shown)
      expect(deltas[0].cur).toEqual(value(n))
      expect(d.sink.lastPatches()).toEqual([{ op: 'replace', path: '/a', value: value(n) }])
      shown = d.sink.rows()[0]
      expect(shown).toBe(deltas[0].cur)
      expectBare(t.e, d)
    }
  })

  it.each(kinds)('SR4 EQ1 FN1 %s, two batches and no flush between: one delta, from the row the sink holds to the last content', (_name, make, writes, value) => {
    const t = traced()
    const d = on(t.e, '/units', PLAIN)
    t.e.load('/units', listWire(make('a'), make('b')))
    t.e.flush()
    const first = d.sink.rows()[0] as any
    const unchanged = held(first)
    feed(t.e, ...writes(2))
    feed(t.e, ...writes(3))
    unchanged()
    t.e.flush()
    unchanged()
    const deltas = t.deltas()
    expect(deltas.map(x => x.key)).toEqual(['a'])
    expect(deltas[0].old).toBe(first)
    expect(deltas[0].cur).not.toBe(first)
    expect(deltas[0].cur).toEqual(value(3))
    expect(d.sink.lastPatches()).toEqual([{ op: 'replace', path: '/a', value: value(3) }])
    expectBare(t.e, d)
  })

  it.each(kinds)('EQ1 %s, written then written back across two batches with no flush: no delta, the row held stays', (_name, make, writes) => {
    const t = traced()
    const d = on(t.e, '/units', PLAIN)
    t.e.load('/units', listWire(make('a'), make('b')))
    t.e.flush()
    const first = d.sink.rows()[0]
    feed(t.e, ...writes(2))
    feed(t.e, ...writes(1).map(p => (p.op === 'replace' && p.path === '/units/a/name' ? replace(p.path, 'n-a') : p)))
    t.e.flush()
    expect(t.deltas()).toEqual([])
    expect(d.sink.calls).toHaveLength(1)
    expect(d.sink.rows()[0]).toBe(first)
    expectBare(t.e, d)
  })

  it('SR4 SR8 a map source: each of two batches that write two members of one item leaves its delta', () => {
    const t = traced()
    const d = on(t.e, '/m', PLAIN)
    t.e.load('/m', mapWire(flat('a'), deep('b')))
    t.e.flush()
    for (const n of [2, 3]) {
      const unchanged = held(...d.sink.rows())
      feed(t.e, replace('/m/k-a/score', n), replace('/m/k-a/name', `v${n}`), replace('/m/k-b/sub/n', n), replace('/m/k-b/score', n))
      t.e.flush()
      unchanged()
      expect(t.deltas().map(x => x.key)).toEqual(['a', 'b'])
      expect(d.sink.rows()).toEqual([flat('a', { score: n, name: `v${n}` }), { ...deep('b', { score: n, sub: { $id: 'b-sub', n, m: 1 } }), tags: [] }])
      expectBare(t.e, d)
    }
  })

  it('SR4 EQ1 over several batches, with and without a flush, every terminal reads the new content and wakes for the touched item alone', () => {
    const { e, faults } = bare()
    const defined: Record<string, BareDefined> = {
      list: on(e, '/units', PLAIN),
      sorted: on(e, '/units', chain([], listOf(x => x.score))),
      kept: on(e, '/units', chain([keep(x => x.score > 15)], listOf())),
      count: on(e, '/units', chain([keep(x => x.group === 'x')], countOf)),
      sum: on(e, '/units', chain([], sumOf(x => x.score))),
      group: on(e, '/units', chain([], groupOf(x => x.group, [sumAgg(x => x.score)]))),
    }
    e.load('/units', listWire(flat('a', { score: 10 }), flat('b', { score: 20 }), flat('c', { score: 30 })))
    e.flush()
    const writes = (score: number, group: string): Patch[] => [replace('/units/b/score', score), replace('/units/b/group', group)]
    const rounds: Array<Array<Patch[]>> = [
      [writes(5, 'y')],
      [writes(40, 'x')],
      [writes(12, 'y'), writes(50, 'y')],
      [writes(8, 'x'), writes(25, 'x'), writes(1, 'z')],
    ]
    for (const batches of rounds) {
      const unchanged = held(...defined.list.sink.rows(), ...defined.sorted.sink.rows(), ...defined.kept.sink.rows())
      for (const patches of batches) feed(e, ...patches)
      const report = e.flush()
      unchanged()
      for (const name of Object.keys(defined)) {
        const d = defined[name]
        expect([name, reportOf(report, d.view).path, reportOf(report, d.view).derived]).toEqual([name, 'delta', 1])
        expectBare(e, d)
      }
      for (const name of ['list', 'sorted', 'kept']) {
        for (const p of defined[name].sink.lastPatches()) expect([name, (p as any).path]).toEqual([name, '/b'])
      }
      const last = batches[batches.length - 1]
      const [score, group] = last.map(p => (p as any).value)
      expect(defined.list.sink.rows()[1]).toEqual(flat('b', { score, group }))
      expect(defined.sum.sink.scalar).toBe(40 + score)
      expect(defined.count.sink.scalar).toBe(group === 'x' ? 3 : 2)
    }
    expect(faults).toEqual([])
  })
})

describe('the wire after each batch: nothing made by one feed is written by a later one', () => {
  it.each([['of leaves', flat], ['with parts', deep]] as Array<[string, typeof flat]>)('SR4 an item %s, three batches and no flush: another deep-frozen object after each, the earlier ones unchanged', (_name, make) => {
    const e = sources({ '/units': listWire(make('a')) })
    const wires = [item(e, 'a')]
    const checks = [held(wires[0])]
    for (const n of [2, 3, 4]) {
      feed(e, replace('/units/a/score', n), replace('/units/a/name', `v${n}`))
      const now = item(e, 'a')
      expect(now).not.toBe(wires[wires.length - 1])
      expect(deepFrozen(now)).toBe(true)
      expect(now).toEqual(make('a', { score: n, name: `v${n}` }))
      for (const unchanged of checks) unchanged()
      wires.push(now)
      checks.push(held(now))
    }
  })

  it('SR4 IN3 what recompute and a projection defined between two batches read is not written by the next batch', () => {
    const { e } = bare()
    const d = on(e, '/units', PLAIN)
    e.load('/units', listWire(flat('a'), deep('b')))
    e.flush()
    feed(e, replace('/units/a/score', 2), replace('/units/b/sub/n', 2))
    const recomputed = (e.recompute(d.view) as any).entries.map((x: any) => x.row)
    const late = on(e, '/units', PLAIN)
    e.flush()
    const unchanged = held(...recomputed, ...late.sink.rows())
    feed(e, replace('/units/a/score', 3), replace('/units/a/name', 'z'), replace('/units/b/sub/n', 3), replace('/units/b/sub/m', 3))
    unchanged()
    e.flush()
    unchanged()
    expect(late.sink.rows()).toEqual([flat('a', { score: 3, name: 'z' }), { ...deep('b', { sub: { $id: 'b-sub', n: 3, m: 3 } }), tags: [] }])
    expectBare(e, d)
    expectBare(e, late)
  })
})

describe('a feed that fails midway', () => {
  const start = (options?: EngineOptions) => {
    const { e } = bare(options)
    const d = on(e, '/units', PLAIN)
    const o = on(e, '/others', PLAIN)
    e.load('/units', listWire(flat('a'), deep('b')))
    e.load('/others', listWire(flat('o')))
    e.flush()
    return { e, d, o }
  }
  const writes = (): Patch[] => [
    replace('/units/a/score', 2), replace('/units/a/name', 'x'), replace('/units/b/sub/n', 2), replace('/units/b/score', 2),
  ]

  it('SR4 FD0 a resolver that throws: the rows handed out and the wires held before are unchanged and frozen', () => {
    const boom = new Error('boom')
    const { e, d, o } = start({ resolve: () => { throw boom } })
    const unchanged = held(...d.sink.rows(), ...o.sink.rows(), ...wiresOf(e), ...wiresOf(e, '/others'))
    expect(thrown(() => feed(e, ...writes(), replace('/others/o/score', 7),
      move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null)))).toBe(boom)
    unchanged()
    expect([e.sourceState('/units'), e.sourceState('/others')]).toEqual(['unloaded', 'unloaded'])
    e.load('/units', listWire(flat('a', { score: 9 })))
    e.load('/others', listWire(flat('o')))
    e.flush()
    unchanged()
    expect(d.sink.rows()).toEqual([flat('a', { score: 9 })])
    expectBare(e, d)
  })

  it('SR4 IE3 an internal error: the rows handed out are unchanged and frozen, the other source takes its patches', () => {
    const { e, d, o } = start()
    const unchanged = held(...d.sink.rows(), ...o.sink.rows(), ...wiresOf(e), ...wiresOf(e, '/others'))
    feed(e, ...writes(), replace('/others/o/score', 7), remove('/units/ghost'), replace('/others/o/name', 'w'))
    unchanged()
    expect([e.sourceState('/units'), e.sourceState('/others')]).toEqual(['unloaded', 'present'])
    e.flush()
    unchanged()
    expect(o.sink.rows()).toEqual([flat('o', { score: 7, name: 'w' })])
    expectBare(e, o)
    e.load('/units', listWire(flat('a', { score: 9 })))
    e.flush()
    expect(d.sink.rows()).toEqual([flat('a', { score: 9 })])
    expectBare(e, d)
  })
})

describe('the differential of the copy on batches that write several members of one item (new seeds)', () => {
  const IDS = ['a', 'b', 'c', 'd', 'e', 'f']
  const start = (): any => ({
    $id: 'r',
    units: listWire(...IDS.map((id, i) => (i % 2 === 0 ? flat(id) : deep(id, { group: 'x', tags: listWire(tag(`${id}-t`, 0)) })))),
  })
  const entries = (document: any): any[] => document.units.$list.map((c: any) => c.value)

  /** One batch: some items, several writes under each. */
  function batch(rng: Rng, document: any, fresh: () => number): { patches: Patch[]; touched: Set<string> } {
    const patches: Patch[] = []
    const touched = new Set<string>()
    /** the tags of each item as the patches of the batch leave them: an item can be drawn twice */
    const tagsOf = new Map<string, string[]>()
    const count = rng.range(1, 3)
    for (let i = 0; i < count; i++) {
      const it = rng.pick(entries(document))
      const base = `/units/${it.$id}`
      touched.add(it.$id)
      const tags: string[] = tagsOf.get(it.$id) ?? (it.tags === undefined ? [] : it.tags.$list.map((c: any) => c.$id))
      tagsOf.set(it.$id, tags)
      const writes = rng.range(2, 5)
      for (let w = 0; w < writes; w++) {
        const kind = it.sub === undefined ? rng.int(3) : rng.int(8)
        const v = rng.int(4)
        if (kind === 0) patches.push(replace(`${base}/score`, v))
        else if (kind === 1) patches.push(replace(`${base}/name`, `v${v}`))
        else if (kind === 2) patches.push(replace(`${base}/group`, v < 2 ? 'x' : 'y'))
        else if (kind === 3) patches.push(replace(`${base}/sub/n`, v))
        else if (kind === 4) patches.push(replace(`${base}/sub/m`, v))
        else if (kind === 5) {
          const id = `t${fresh()}`
          patches.push(add(`${base}/tags/${id}`, tag(id, v), tags.length === 0 ? null : tags[tags.length - 1]))
          tags.push(id)
        } else if (kind === 6 && tags.length > 0 && !patches.some(p => p.path === `${base}/tags/${tags[0]}`)) {
          // never the element this very batch added: Crafter emits no such pair
          patches.push(remove(`${base}/tags/${tags.shift()}`))
        } else if (tags.length > 1) {
          tags.push(tags.shift()!)
          patches.push(reorder(`${base}/tags`, [...tags]))
        }
      }
    }
    return { patches, touched }
  }

  it.each([900001, 900002, 900003, 900004, 900005, 900006])('SR4 EQ1 seed %p: the copy is the document, no earlier wire or row is written, the views read it', seed => {
    const rng = new Rng(seed)
    let n = 0
    let document = start()
    const { e, faults } = bare()
    const list = on(e, '/units', PLAIN)
    const sum = on(e, '/units', chain([], sumOf(x => x.score)))
    const groups = on(e, '/units', chain([], groupOf(x => x.group, [sumAgg(x => x.score)])))
    e.load('/units', copyWire(document.units))
    e.flush()
    const kept: Array<() => void> = []
    for (let step = 0; step < 60; step++) {
      const before = new Map<string, unknown>(IDS.map(id => [id, item(e, id)]))
      kept.push(held(...before.values()))
      const { patches, touched } = batch(rng, document, () => ++n)
      document = applyPatches(document, copyWire(patches) as any)
      feed(e, ...copyWire(patches))
      expect(e.sourceWire('/units')).toEqual(document.units)
      expect(wiresOf(e).every(deepFrozen)).toBe(true)
      for (const id of IDS) if (!touched.has(id)) expect(item(e, id)).toBe(before.get(id))
      if (rng.bool(0.6)) {
        kept.push(held(...list.sink.rows()))
        e.flush()
        expect(list.sink.rows()).toEqual(entries(document).map(itemValue))
        for (const d of [list, sum, groups]) expectBare(e, d)
      }
    }
    for (const unchanged of kept) unchanged()
    expect(faults).toEqual([])
  })
})
