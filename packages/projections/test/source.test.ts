/**
 * What a developer function receives (spec/VIEWS.md section 5: FN1 to FN4, SR5), a late hydration on a bare core
 * (HY2, HY3), and the container adapter on its plain course (section 15, AD1 to AD4), as lot L2b1 owes them. The copy
 * itself is `copy.test.ts`'s; the identity of an item at a fold is `fallbacks.test.ts`'s, a path in `stale`
 * `lifecycle.test.ts`'s.
 */
import { createEngine, ProjectionInternalError, sameContent, stateOf } from '../src/core'
import type { Chain, Engine, Projection } from '../src/core'
import {
  chain, copyWire, expectCoherent, itemValue, keep, keysOf, listOf, names, plainList, recSink, rowOf, shape, thrown, unitInput,
  Unit, walkWire, world,
} from './rig'
import type { RecSink } from './rig'

const rows = (p: Projection): any[] => (p.content() as any).entries.map((e: any) => e.row)
/** a `list` with no `shape`: the rows are the item values (OP-H7) */
const RAW: Chain = chain([], listOf())
const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
const deepFrozen = (v: any): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

/** A bare core with one projection on `/units`, loaded and built. */
function built(wire: unknown, ch: Chain = RAW): { e: Engine; p: Projection; sink: RecSink } {
  const e = createEngine()
  const sink = recSink()
  const p = e.define('/units', ch, sink)
  e.load('/units', wire)
  e.flush()
  return { e, p, sink }
}

const fullItem = (): any => ({
  $id: 'a',
  $nullable: ['nothing'],
  name: 'n',
  score: 0,
  on: false,
  nothing: null,
  sub: { $id: 's', n: 1 },
  subs: { $list: [{ $id: 'c1', value: { $id: 'c1', n: 2 } }, { $id: 'c2', value: { $id: 'c2', n: 3 } }] },
  tags: { $set: ['x', 'y'] },
  dict: { $map: [{ $key: 'k2', value: { $id: 'm2', n: 4 } }, { $key: 'k1', value: 5 }] },
  ref: { $ref: 'elsewhere' },
  handle: { $opaque: 'socket' },
  when: { $custom: 'Date', state: 1000 },
  $added: [{ $key: 'z', value: 1 }, { $key: 'b', value: { $list: [] } }],
})

const fullValue = {
  $id: 'a',
  name: 'n',
  score: 0,
  on: false,
  nothing: null,
  sub: { $id: 's', n: 1 },
  subs: [{ $id: 'c1', n: 2 }, { $id: 'c2', n: 3 }],
  tags: ['x', 'y'],
  dict: { k2: { $id: 'm2', n: 4 }, k1: 5 },
  ref: { $ref: 'elsewhere' },
  handle: { $opaque: 'socket' },
  when: { $custom: 'Date', state: 1000 },
  z: 1,
  b: [],
}

describe('the item value (FN2, FN3)', () => {
  it('FN2 each wire form gives its plain value: model with $id, nested list, set, map, reference, opaque, date, added keys', () => {
    const { p } = built(listWire(fullItem()))
    const v = rows(p)[0]
    expect(v).toStrictEqual(fullValue)
    expect(Object.keys(v)).toEqual(Object.keys(fullValue))
    expect(Object.keys(v.dict)).toEqual(['k2', 'k1'])
  })

  it('FN2 an object of a free container: its $id then its keys in the order of $added, a null key included', () => {
    const item = { $id: 'f', $added: [{ $key: 'title', value: 't' }, { $key: 'none', value: null }, { $key: 'o', value: { $id: 'o', $added: [] } }] }
    const { p } = built(listWire(item))
    const v = rows(p)[0]
    expect(v).toStrictEqual({ $id: 'f', title: 't', none: null, o: { $id: 'o' } })
    expect(Object.keys(v)).toEqual(['$id', 'title', 'none', 'o'])
  })

  it('FN2 an element that is a leaf is its own value', () => {
    const { p } = built({ $list: [{ $id: 'x', value: { $ref: 'there' } }, { $id: 'y', value: { $custom: 'Date', state: 5 } }] })
    expect(rows(p)).toEqual([{ $ref: 'there' }, { $custom: 'Date', state: 5 }])
    expect(keysOf(p.content())).toEqual(['x', 'y'])
  })

  it('FN2 the value follows the patches under an item: a leaf, a nested list, an added key', () => {
    const { e, p } = built(listWire(fullItem()))
    e.feed({
      patches: [
        { op: 'replace', path: '/units/a/sub/n', value: 10 },
        { op: 'remove', path: '/units/a/subs/c1' },
        { op: 'add', path: '/units/a/extra', value: 'new', after: 'z' },
      ],
    })
    e.flush()
    const v = rows(p)[0]
    expect(v).toStrictEqual({ ...fullValue, sub: { $id: 's', n: 10 }, subs: [{ $id: 'c2', n: 3 }], extra: 'new' })
    expect(Object.keys(v).slice(-3)).toEqual(['z', 'extra', 'b'])
  })

  it('FN3 a function sees arrays, records and ids, never a method of a Crafter collection nor the node', () => {
    const w = world({ units: [unitInput(0, { subs: [{ n: 7 }] })] })
    const seen: any[] = []
    w.define(chain([shape((u: any) => { seen.push(u); return rowOf(u) })], listOf()))
    w.flush()
    expect(seen).toHaveLength(1)
    const u = seen[0]
    expect(u).not.toBe(w.root.units.at(0))
    expect(Array.isArray(u.subs)).toBe(true)
    expect([u.subs.toArray, u.subs.getById, u.get]).toEqual([undefined, undefined, undefined])
    expect(u.$id).toBe(w.idOfUnit(0))
  })

  it('FN4 the model side (the adapter) and the client side (a bare core on the same wire) give the same value', () => {
    const w = world({ units: [unitInput(0, { subs: [{ n: 7 }] }), unitInput(1)] })
    const model = w.define(RAW)
    w.flush()
    const wire = copyWire(walkWire(w.c.getHydration().state, '/units'))
    const client = built(copyWire(wire))
    expect(rows(model.view)).toHaveLength(2)
    expect(rows(client.p)).toHaveLength(2)
    rows(client.p).forEach((v, i) => {
      expect(sameContent(v, rows(model.view)[i])).toBe(true)
      expect(Object.keys(v)).toEqual(Object.keys(rows(model.view)[i]))
      expect(v).toStrictEqual(itemValue(wire.$list[i].value))
    })
  })
})

describe('the values are frozen, a write is a fault (FN1)', () => {
  it('FN1 the item value is deep-frozen, at the build and after a patch', () => {
    const { e, p } = built(listWire(fullItem()))
    expect(rows(p)).toHaveLength(1)
    expect(deepFrozen(rows(p)[0])).toBe(true)
    e.feed({ patches: [{ op: 'replace', path: '/units/a/dict/k2/n', value: 40 }] })
    e.flush()
    expect(rows(p)[0].dict.k2.n).toBe(40)
    expect(deepFrozen(rows(p)[0])).toBe(true)
  })

  it.each<[string, (u: any, c: any) => void]>([
    ['a field of the item', u => { u.name = 'x' }],
    ['a nested object', u => { u.sub.n = 9 }],
    ['a nested array', u => { u.subs.push(1) }],
    ['a record', u => { u.dict.k3 = 1 }],
    ['the context', (_u, c) => { c.list.push(1) }],
  ])('FN1 AT2 a write into %s is a fault of kind threw', (_what, write) => {
    const e = createEngine()
    const sink = recSink()
    const p = e.define('/units', chain([shape((u: any, c: any) => { write(u, c); return { ok: 1 } })], listOf()), sink, { list: [] })
    e.load('/units', listWire(fullItem()))
    const rep = e.flush()
    expect(rep.faults).toHaveLength(1)
    expect(rep.faults[0]).toMatchObject({ kind: 'threw', stage: 0, key: 'a', internal: false })
    expect(rep.faults[0].error).toBeInstanceOf(TypeError)
    expect(p.state).toBe('invalid')
    expect(sink.calls).toEqual([])
  })
})

describe('the identity of an item value (SR5)', () => {
  const two = (): any => listWire(fullItem(), { $id: 'q', name: 'q', sub: { $id: 'qs', n: 0 } })

  it('SR5 LC3 an item that no patch touched gives the very same value to a projection defined later', () => {
    const { e, p } = built(two())
    e.feed({ patches: [{ op: 'replace', path: '/units/q/name', value: 'qq' }] })
    e.flush()
    const late = e.define('/units', RAW, recSink())
    e.flush()
    expect(rows(late)).toHaveLength(2)
    expect(rows(late)[0]).toBe(rows(p)[0])
    expect(rows(late)[1]).toBe(rows(p)[1])
  })

  it('SR5 an untouched part of a touched item is the same object; the touched branch is new', () => {
    const { e, p } = built(two())
    const before = rows(p)[0]
    e.feed({ patches: [{ op: 'replace', path: '/units/a/sub/n', value: 10 }] })
    e.flush()
    const after = rows(p)[0]
    expect(after).not.toBe(before)
    expect(after.sub).not.toBe(before.sub)
    for (const k of ['subs', 'tags', 'dict', 'ref', 'handle', 'when', 'b']) expect([k, after[k] === before[k]]).toEqual([k, true])
    expect(after.sub.n).toBe(10)
  })

  it('SR5 a part of an item value is the same object for a function that reads it again after another patch', () => {
    const { e, p } = built(two(), chain([shape((u: any) => ({ name: u.name, subs: u.subs }))], listOf()))
    const before = rows(p)[0]
    e.feed({ patches: [{ op: 'replace', path: '/units/a/name', value: 'm' }] })
    e.flush()
    expect(rows(p)[0]).not.toBe(before)
    expect(rows(p)[0].subs).toBe(before.subs)
  })

  it('SR4 IN3 a row that kept a part of an old value still reads the old content', () => {
    const { e, p } = built(two(), chain([shape((u: any) => ({ sub: u.sub }))], listOf()))
    const before = rows(p)[0]
    e.feed({ patches: [{ op: 'replace', path: '/units/a/sub/n', value: 10 }] })
    e.flush()
    expect(rows(p)[0].sub.n).toBe(10)
    expect(before.sub.n).toBe(1)
  })
})

describe('a client that joins late (HY2, HY3)', () => {
  const unit = (id: string, n: number): any => ({ $id: id, n })
  const ch = (): Chain => chain([keep((u: any) => u.n > 0), shape((u: any) => ({ d: u.n * 2 }))], listOf((r: any) => r.d))

  it('HY2 HY3 a source loaded at batch b then fed the batches after b holds what an engine fed from the start holds', () => {
    const first = built(listWire(unit('a', 3), unit('b', 1), unit('c', 0)), ch())
    first.e.feed({ patches: [{ op: 'add', path: '/units/d', value: unit('d', 2), after: 'a' }] })
    first.e.flush()
    first.e.feed({ patches: [{ op: 'replace', path: '/units/c/n', value: 5 }] })
    // the state as batch 2 left it, as a hydration would carry it
    const hydration = copyWire(first.e.sourceWire('/units'))
    first.e.flush()
    const late = built(hydration, ch())
    expect(late.sink.calls).toEqual([{ kind: 'assign', state: stateOf(first.p.content()), date: undefined }])
    for (const patches of [
      [{ op: 'remove' as const, path: '/units/a' }],
      [{ op: 'replace' as const, path: '/units/b/n', value: 9 }],
    ]) {
      first.e.feed({ patches })
      late.e.feed({ patches: copyWire(patches) })
    }
    first.e.flush()
    late.e.flush()
    expect(keysOf(first.p.content())).toEqual(['d', 'c', 'b'])
    expect(keysOf(late.p.content())).toEqual(['d', 'c', 'b'])
    expect(sameContent(stateOf(late.p.content()), stateOf(first.p.content()))).toBe(true)
    expect(late.sink.errors).toEqual([])
    expect(late.sink.keys()).toEqual(first.sink.keys())
  })
})

describe('the container adapter on its plain course (AD1 to AD4)', () => {
  it('AD1 define takes a live collection and defines at its path', () => {
    const w = world({ units: 2 })
    const units = w.define(RAW)
    const others = w.define(RAW, { source: r => r.others })
    expect([units.view.path, others.view.path]).toEqual(['/units', '/others'])
    w.flush()
    expect([units.view.held, others.view.held]).toEqual([2, 0])
  })

  it('AD1 IE4 define of what has no path in the container is bad-source', () => {
    const w = world({ units: 1 })
    for (const bad of [{}, [1], { units: [] }]) {
      const e = thrown(() => w.engine.define(bad, RAW, recSink()))
      expect(e).toBeInstanceOf(ProjectionInternalError)
      expect(e.kind).toBe('bad-source')
    }
  })

  it('AD3 the source is unloaded until the flush, which loads it from the container and builds', () => {
    const w = world({ units: 2 })
    w.step(r => { r.units.at(0).score = 77 }) // consumed before anything read the path
    const d = w.define(plainList())
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    w.flush()
    expect(w.engine.engine.sourceState('/units')).toBe('present')
    expect((rows(d.view)[0] as any).score).toBe(77)
    expectCoherent(w, d)
  })

  it('AD3 no snapshot while the container is ahead of the feed; once the batch is fed, the flush loads and builds', () => {
    const w = world({ units: 2, autoFeed: false })
    const d = w.define(plainList())
    w.step(r => { r.units.at(0).score = 77 }) // sealed, not fed yet
    w.flush()
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    expect(d.sink.calls).toEqual([])
    w.feedPending()
    w.flush()
    expect(d.view.state).toBe('live')
    expect((rows(d.view)[0] as any).score).toBe(77)
    expectCoherent(w, d)
  })

  it('AD2 each successor batch is fed: what was written is delivered as patches, no new build', () => {
    const w = world({ units: 2 })
    const d = w.define(plainList())
    w.flush()
    w.step(r => { r.units.at(0).score = 1 })
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9))) })
    w.step(r => { r.units.splice(1, 1) })
    w.flush()
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch'])
    expect(names(d.view.content())).toEqual(['u0', 'u9'])
    expectCoherent(w, d)
  })

  it('AD2 an item moved in from a collection no projection reads is resolved from the container, at the batch being fed', () => {
    const w = world({ units: 2 })
    w.step(r => { r.others.push(w.c.create(Unit, unitInput(9))) })
    const d = w.define(plainList())
    w.flush()
    const rep = w.go(r => { const [u] = r.others.splice(0, 1); r.units.unshift(u) })
    expect(rep.faults).toEqual([])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch'])
    expect(names(d.view.content())).toEqual(['u9', 'u0', 'u1'])
    expectCoherent(w, d)
  })

  it('AD4 a flush subscribes to nothing: an autorun that flushes is woken neither by what the flush nor a function reads', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape((u: any) => ({ name: u.name, level: w.root.player.level }))], listOf()))
    let runs = 0
    const stop = w.c.autorun(() => { runs++; w.engine.flush() })
    w.step(r => { r.player.level = 3 })
    w.step(r => { r.units.at(2).score = 9 })
    w.step(r => { r.units.move(0, 2) })
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9))) })
    expect(runs).toBe(1)
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.view.held).toBe(3)
    stop()
  })
})
