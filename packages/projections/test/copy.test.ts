/**
 * The copy of a source (spec/VIEWS.md sections 5 and 9, lot L2a): on a bare core, with no container, hand-written wires
 * and batches, read back by `sourceWire` and `sourceState` alone (the flush is still the stub's).
 */
import { createEngine, ProjectionInternalError, wireAt } from '../src/core'
import type { Chain, Engine, EngineOptions, Patch, Sink } from '../src/core'
import { copyWire, thrown } from './rig'

const COUNT: Chain = { head: [], terminal: { kind: 'count' } }
const sink: Sink = { assign: () => undefined, patch: () => undefined }

const unit = (id: string, over: Record<string, unknown> = {}): any => ({
  $id: id, name: `n-${id}`, score: 1, sub: { $id: `${id}-sub`, n: 1 }, subs: { $list: [] }, ...over,
})
const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
const mapWire = (entries: Array<[string, any]>, keys?: 'number'): any =>
  keys === undefined
    ? { $map: entries.map(([$key, value]) => ({ $key, value })) }
    : { $map: entries.map(([$key, value]) => ({ $key, value })), $keys: keys }
const abc = (): any => listWire(unit('a'), unit('b'), unit('c'))

const add = (path: string, value: unknown, after: string | null): Patch => ({ op: 'add', path, value, after })
const remove = (path: string): Patch => ({ op: 'remove', path })
const replace = (path: string, value: unknown): Patch => ({ op: 'replace', path, value })
const move = (from: string, path: string, after?: string | null): Patch =>
  after === undefined ? { op: 'move', from, path } : { op: 'move', from, path, after }
const reorder = (path: string, order: string[]): Patch => ({ op: 'reorder', path, order })

/** An engine whose sources are read and loaded. */
function sources(wires: Record<string, unknown>, options?: EngineOptions): Engine {
  const e = createEngine(options)
  for (const path of Object.keys(wires)) {
    e.define(path, COUNT, sink)
    e.load(path, wires[path])
  }
  return e
}
const units = (options?: EngineOptions): Engine => sources({ '/units': abc() }, options)
const feed = (e: Engine, ...patches: Patch[]): void => e.feed({ patches })

const copy = (e: Engine, path = '/units'): any => e.sourceWire(path)
const ids = (e: Engine, path = '/units'): string[] => (copy(e, path)?.$list ?? []).map((c: any) => c.$id)
const item = (e: Engine, id: string, path = '/units'): any => copy(e, path)?.$list.find((c: any) => c.$id === id)?.value

const deepFrozen = (v: any): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

describe('a source: registered by define, loaded by a snapshot', () => {
  it('SR1 LC2 define registers the path and computes nothing: unbuilt, no member, the source unloaded; a path nobody reads is unknown', () => {
    const e = createEngine()
    const p = e.define('/units', COUNT, sink)
    expect([p.state, p.held, p.path]).toEqual(['unbuilt', 0, '/units'])
    expect(e.sourceState('/units')).toBe('unloaded')
    expect(e.sourceState('/others')).toBeUndefined()
  })

  it('LC2 IE4 a path that is not a JSON Pointer is bad-source', () => {
    const e = createEngine()
    const err = thrown(() => e.define('units', COUNT, sink))
    expect(err).toBeInstanceOf(ProjectionInternalError)
    expect(err.kind).toBe('bad-source')
  })

  it('SR1 two projections of one path share one source', () => {
    const e = createEngine()
    e.define('/units', COUNT, sink)
    e.define('/units', COUNT, sink)
    e.load('/units', abc())
    feed(e, remove('/units/a'))
    expect(ids(e)).toEqual(['b', 'c'])
    expect(e.sourceState('/units')).toBe('present')
  })

  it('SR2 SR3 a list, a map and an absent collection are loaded; the root can be a source', () => {
    const map = mapWire([['x', unit('a')], ['y', unit('b')]])
    const e = sources({ '/units': abc(), '/byKey': copyWire(map), '/gone': null })
    expect([e.sourceState('/units'), e.sourceState('/byKey'), e.sourceState('/gone')]).toEqual(['present', 'present', 'absent'])
    expect(copy(e)).toEqual(abc())
    expect(copy(e, '/byKey')).toEqual(map)
    const root = sources({ '': abc() })
    expect(root.sourceWire('')).toEqual(abc())
    feed(root, remove('/b'))
    expect(ids(root, '')).toEqual(['a', 'c'])
  })

  it('SR3 a load replaces the whole copy', () => {
    const e = units()
    e.load('/units', listWire(unit('z')))
    expect(ids(e)).toEqual(['z'])
    e.load('/units', null)
    expect(e.sourceState('/units')).toBe('absent')
  })

  it('SR3 IE4 a load of something that is no collection is bad-source; a load of a path no projection reads is lifecycle', () => {
    const e = units()
    for (const bad of [5, 'x', { $id: 'm' }, { $set: [1] }]) {
      const err = thrown(() => e.load('/units', bad))
      expect([bad, err instanceof ProjectionInternalError, err?.kind]).toEqual([bad, true, 'bad-source'])
    }
    const err = thrown(() => e.load('/nobody', abc()))
    expect(err).toBeInstanceOf(ProjectionInternalError)
    expect(err.kind).toBe('lifecycle')
  })

  it('SR3 sourceWire is null for an absent source, undefined for an unloaded one and for a path nobody reads', () => {
    const e = sources({ '/gone': null })
    e.define('/waiting', COUNT, sink)
    expect([e.sourceState('/gone'), e.sourceWire('/gone')]).toEqual(['absent', null])
    expect([e.sourceState('/waiting'), e.sourceWire('/waiting')]).toEqual(['unloaded', undefined])
    expect([e.sourceState('/nobody'), e.sourceWire('/nobody')]).toEqual([undefined, undefined])
  })

  // the third element has no $id: the two before it must not be left in the copy
  const halfMap = (): any => mapWire([['x', unit('x')], ['y', unit('y')], ['z', 1]])

  it('SR3 IE4 a load that throws changes nothing: a present source keeps its state and its copy', () => {
    const e = sources({ '/units': abc(), '/m': mapWire([['k', unit('k')]]) })
    const a = item(e, 'a')
    for (const bad of [5, { $id: 'o' }]) expect(thrown(() => e.load('/units', bad))?.kind).toBe('bad-source')
    expect(thrown(() => e.load('/m', halfMap()))?.kind).toBe('bad-source')
    expect([e.sourceState('/units'), e.sourceState('/m')]).toEqual(['present', 'present'])
    expect(copy(e)).toEqual(abc())
    expect(item(e, 'a')).toBe(a)
    expect(copy(e, '/m')).toEqual(mapWire([['k', unit('k')]]))
  })

  it('SR3 IE4 a load that throws changes nothing: an unloaded source stays unloaded, with no copy', () => {
    const e = createEngine()
    e.define('/units', COUNT, sink)
    e.define('/m', COUNT, sink)
    for (const [path, bad] of [['/units', 5], ['/units', { $set: [1] }], ['/m', halfMap()]] as Array<[string, unknown]>) {
      expect(thrown(() => e.load(path, bad))?.kind).toBe('bad-source')
      expect([e.sourceState(path), e.sourceWire(path)]).toEqual(['unloaded', undefined])
    }
  })

  it('SR3 IE4 the path is judged before the wire: a bad wire at a path nobody reads is lifecycle', () => {
    const e = units()
    for (const bad of [5, halfMap()]) {
      const err = thrown(() => e.load('/nobody', bad))
      expect(err).toBeInstanceOf(ProjectionInternalError)
      expect(err.kind).toBe('lifecycle')
    }
    expect(e.sourceState('/nobody')).toBeUndefined()
    expect(copy(e)).toEqual(abc())
  })

  it('SR3 the patches at or under the path of an unloaded source are ignored', () => {
    const e = createEngine()
    e.define('/units', COUNT, sink)
    feed(e, add('/units/a', unit('a'), null), replace('/units/ghost/score', 2), reorder('/units', ['q']))
    expect(e.sourceState('/units')).toBe('unloaded')
    e.load('/units', abc())
    expect(copy(e)).toEqual(abc())
  })

  it('LC6 reset drops every copy: every source is unloaded, then loads again', () => {
    const e = sources({ '/units': abc(), '/gone': null })
    e.reset()
    expect([e.sourceState('/units'), e.sourceState('/gone')]).toEqual(['unloaded', 'unloaded'])
    feed(e, remove('/units/a'))
    e.load('/units', abc())
    expect(ids(e)).toEqual(['a', 'b', 'c'])
  })

  it('HY2 a copy loaded late from the state after b batches, then fed, equals a copy fed from the start', () => {
    const batches: Patch[][] = [
      [replace('/units/a/score', 2)],
      [add('/units/d', unit('d'), 'a')],
      [remove('/units/b'), replace('/units/c/sub/n', 9)],
    ]
    const early = units()
    for (const patches of batches) feed(early, ...copyWire(patches))
    const after1 = listWire(unit('a', { score: 2 }), unit('b'), unit('c'))
    const late = sources({ '/units': after1 })
    for (const patches of batches.slice(1)) feed(late, ...copyWire(patches))
    const expected = listWire(unit('a', { score: 2 }), unit('d'), unit('c', { sub: { $id: 'c-sub', n: 9 } }))
    expect(copy(early)).toEqual(expected)
    expect(copy(late)).toEqual(expected)
  })

  it('FD0 the core reads the patches of a batch only: id, epoch, origin and inverse are never read, and no number is checked', () => {
    const e = units()
    const boom = (): never => { throw new Error('read') }
    const batch = { patches: [remove('/units/a')], get id(): number { return boom() }, get epoch(): number { return boom() }, get origin(): string { return boom() }, get inverse(): Patch[] { return boom() } }
    e.feed(batch)
    expect(ids(e)).toEqual(['b', 'c'])
  })
})

describe('the table of the feed (FD2, FD3)', () => {
  it('FD3 a leaf, deeper or not: replace makes the value of the item', () => {
    const e = units()
    feed(e, replace('/units/b/score', 7), replace('/units/b/sub/n', 8))
    expect(item(e, 'b')).toEqual(unit('b', { score: 7, sub: { $id: 'b-sub', n: 8 } }))
    expect(ids(e)).toEqual(['a', 'b', 'c'])
  })

  it('FD3 the node replace of a model field takes the wire of the node', () => {
    const e = units()
    feed(e, replace('/units/a/sub', { $id: 'new-sub', n: 5 }))
    expect(item(e, 'a').sub).toEqual({ $id: 'new-sub', n: 5 })
  })

  it('FD3 the elements of a collection under an item: add by after, move, remove, reorder', () => {
    const e = sources({ '/units': listWire(unit('a', { subs: listWire({ $id: 's1', n: 1 }, { $id: 's2', n: 2 }) })) })
    feed(e, add('/units/a/subs/s3', { $id: 's3', n: 3 }, 's1'), add('/units/a/subs/s0', { $id: 's0', n: 0 }, null))
    expect(item(e, 'a').subs.$list.map((c: any) => c.$id)).toEqual(['s0', 's1', 's3', 's2'])
    feed(e, remove('/units/a/subs/s1'), move('/units/a/subs/s2', '/$limbo/s2'), move('/$limbo/s2', '/units/a/subs/s2', null))
    expect(item(e, 'a').subs.$list.map((c: any) => c.$id)).toEqual(['s2', 's0', 's3'])
    feed(e, reorder('/units/a/subs', ['s3', 's0', 's2']))
    expect(item(e, 'a').subs).toEqual(listWire({ $id: 's3', n: 3 }, { $id: 's0', n: 0 }, { $id: 's2', n: 2 }))
  })

  it('FD3 AR2 the added keys of an object under an item: add placed by after, value replaced, removed', () => {
    const e = sources({ '/units': listWire({ $id: 'a', $added: [{ $key: 'x', value: 1 }] }) })
    feed(e, add('/units/a/z', 3, 'x'), add('/units/a/y', 2, 'x'))
    expect(item(e, 'a')).toEqual({ $id: 'a', $added: [{ $key: 'x', value: 1 }, { $key: 'y', value: 2 }, { $key: 'z', value: 3 }] })
    feed(e, replace('/units/a/y', 20), remove('/units/a/x'))
    expect(item(e, 'a')).toEqual({ $id: 'a', $added: [{ $key: 'y', value: 20 }, { $key: 'z', value: 3 }] })
  })

  it('FD3 keys number is recorded on the map wire it concerns', () => {
    const e = sources({ '/units': listWire(unit('a', { m: { $map: [] } })) })
    feed(e, { op: 'add', path: '/units/a/m/3', value: 1, after: null, keys: 'number' })
    expect(item(e, 'a').m).toEqual(mapWire([['3', 1]], 'number'))
  })

  it('FD3 a node moved out of an item and into another waits in the limbo, held by the engine', () => {
    const e = sources({ '/units': listWire(unit('a', { subs: listWire({ $id: 's1', n: 1 }) }), unit('b')) })
    feed(e, move('/units/a/subs/s1', '/$limbo/s1'), move('/$limbo/s1', '/units/b/subs/s1', null))
    expect(item(e, 'a').subs.$list).toEqual([])
    expect(item(e, 'b').subs.$list).toEqual([{ $id: 's1', value: { $id: 's1', n: 1 } }])
  })

  it('FD3 SR6 add places a slot after `after`, or first', () => {
    const e = units()
    feed(e, add('/units/d', unit('d'), 'a'), add('/units/e', unit('e'), null), add('/units/f', unit('f'), 'c'))
    expect(ids(e)).toEqual(['e', 'a', 'd', 'b', 'c', 'f'])
    expect(item(e, 'd')).toEqual(unit('d'))
  })

  it('FD3 remove takes the slot out', () => {
    const e = units()
    feed(e, remove('/units/b'))
    expect(ids(e)).toEqual(['a', 'c'])
  })

  it('FD3 SR6 a move inside the source, through the limbo, puts the held wire after `after`', () => {
    const e = units()
    const b = item(e, 'b')
    feed(e, move('/units/b', '/$limbo/b'), move('/$limbo/b', '/units/b', 'c'))
    expect(ids(e)).toEqual(['a', 'c', 'b'])
    expect(item(e, 'b')).toBe(b)
    expect(b).toEqual(unit('b'))
  })

  it('FD3 OUT2 a move whose two ends are the same path puts the slot after `after`', () => {
    const e = units()
    feed(e, move('/units/c', '/units/c', null))
    expect(ids(e)).toEqual(['c', 'a', 'b'])
    feed(e, move('/units/c', '/units/c', 'a'))
    expect(ids(e)).toEqual(['a', 'c', 'b'])
  })

  it('FD3 a node moved to a collection no projection reads is a leaver', () => {
    const e = units()
    feed(e, move('/units/b', '/$limbo/b'), move('/$limbo/b', '/elsewhere/b', null))
    expect(ids(e)).toEqual(['a', 'c'])
  })

  it('FD3 replace of an element of a primitive list becomes its value', () => {
    const e = sources({ '/tags': { $list: [{ $id: 't1', value: 'x' }, { $id: 't2', value: 'y' }] } })
    feed(e, replace('/tags/t2', 'z'))
    expect(copy(e, '/tags')).toEqual({ $list: [{ $id: 't1', value: 'x' }, { $id: 't2', value: 'z' }] })
  })

  it('FD3 SR6 reorder gives the order of the slots', () => {
    const e = units()
    feed(e, reorder('/units', ['c', 'a', 'b']))
    expect(ids(e)).toEqual(['c', 'a', 'b'])
    feed(e, add('/units/d', unit('d'), 'c'))
    expect(ids(e)).toEqual(['c', 'd', 'a', 'b'])
  })

  it('FD2 RFC 6901: a slot with a slash or a tilde is read back from its escaped segment', () => {
    const e = sources({ '/m': mapWire([['a/b', unit('1')], ['~x', unit('2')]]) })
    feed(e, replace('/m/a~1b/score', 5), remove('/m/~0x'))
    expect(copy(e, '/m')).toEqual(mapWire([['a/b', unit('1', { score: 5 })]]))
  })

  it('FD2 FD3 patches elsewhere change nothing, a path that only starts like the source included, and a move whose two ends are elsewhere', () => {
    const e = units()
    feed(e, replace('/unitsOld/a/score', 9), replace('/other', 1), move('/x/q', '/$limbo/q'), move('/$limbo/q', '/y/q', null), add('/unitsOld/z', unit('z'), null))
    expect(copy(e)).toEqual(abc())
    expect(e.sourceState('/units')).toBe('present')
  })
})

describe('the values given become the engine’s (SR4)', () => {
  it('SR4 a snapshot is deep-frozen in place and kept as it is, not copied', () => {
    const wire = abc()
    const first = wire.$list[0].value
    const e = sources({ '/units': wire })
    expect(deepFrozen(wire)).toBe(true)
    expect(item(e, 'a')).toBe(first)
  })

  it('SR4 the value of a patch is frozen and kept as it is', () => {
    const e = units()
    const value = unit('d')
    feed(e, add('/units/d', value, null))
    expect(deepFrozen(value)).toBe(true)
    expect(item(e, 'd')).toBe(value)
  })

  it('SR4 a patch under an item makes a new branch only: untouched parts are the same objects, the wire of before is not rewritten', () => {
    const e = units()
    const before = item(e, 'b')
    const other = item(e, 'a')
    feed(e, replace('/units/b/sub/n', 9))
    const after = item(e, 'b')
    expect(after).not.toBe(before)
    expect(after.sub).not.toBe(before.sub)
    expect(after.subs).toBe(before.subs)
    expect(item(e, 'a')).toBe(other)
    expect(before).toEqual(unit('b'))
    expect(deepFrozen(after)).toBe(true)
    feed(e, replace('/units/b/score', 3))
    expect(item(e, 'b').sub).toBe(after.sub)
    expect(after).toEqual(unit('b', { sub: { $id: 'b-sub', n: 9 } }))
  })
})

describe('the hole: a node that enters without its content (SR7)', () => {
  it('SR7 an arrival from a place no source covers asks the resolver for the item', () => {
    const asked: string[] = []
    const e = units({ resolve: path => { asked.push(path); return unit('z', { score: 4 }) } })
    feed(e, move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', 'a'))
    expect(asked).toEqual(['/units/z'])
    expect(ids(e)).toEqual(['a', 'z', 'b', 'c'])
    expect(item(e, 'z')).toEqual(unit('z', { score: 4 }))
  })

  it('SR7 the answer is final: the later patches of the batch under that item are not applied', () => {
    const e = units({ resolve: () => unit('z', { score: 4 }) })
    feed(e, move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null), replace('/units/z/score', 99), replace('/units/a/score', 2))
    expect(item(e, 'z').score).toBe(4)
    expect(item(e, 'a').score).toBe(2)
    feed(e, replace('/units/z/score', 5))
    expect(item(e, 'z').score).toBe(5)
  })

  it('SR7 with no resolver, or an answer undefined, the source becomes unloaded and waits for a snapshot', () => {
    for (const options of [undefined, { resolve: () => undefined }]) {
      const e = units(options)
      feed(e, move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null))
      expect(e.sourceState('/units')).toBe('unloaded')
      feed(e, remove('/units/a'))
      e.load('/units', abc())
      expect(ids(e)).toEqual(['a', 'b', 'c'])
    }
  })

  it('SR7 an item that arrives is a node: an answer that is not an object is read as undefined, the source unloaded', () => {
    for (const answer of [null, 5]) {
      const e = units({ resolve: () => answer })
      feed(e, move('/elsewhere/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null))
      expect([answer, e.sourceState('/units')]).toEqual([answer, 'unloaded'])
      e.load('/units', abc())
      expect(ids(e)).toEqual(['a', 'b', 'c'])
    }
  })

  it('SR7 a hole under an item: the resolver answers the whole item', () => {
    const asked: string[] = []
    const e = units({ resolve: path => { asked.push(path); return unit('a', { subs: listWire({ $id: 's9', n: 9 }) }) } })
    feed(e, move('/elsewhere/s9', '/$limbo/s9'), move('/$limbo/s9', '/units/a/subs/s9', null))
    expect(asked).toEqual(['/units/a'])
    expect(item(e, 'a').subs).toEqual(listWire({ $id: 's9', n: 9 }))
  })

  it('SR7 a move between two sources needs no resolver: the wire is carried by the engine', () => {
    const asked: string[] = []
    const e = sources({ '/units': abc(), '/others': listWire() }, { resolve: p => { asked.push(p); return undefined } })
    const b = item(e, 'b')
    feed(e, move('/units/b', '/$limbo/b'), move('/$limbo/b', '/others/b', null))
    expect(asked).toEqual([])
    expect(ids(e)).toEqual(['a', 'c'])
    expect(item(e, 'b', '/others')).toBe(b)
    expect(b).toEqual(unit('b'))
  })
})

describe('a Map source (SR8)', () => {
  const byKey = (): any => mapWire([['x', unit('a')], ['y', unit('b')]])

  it('SR8 FD3 add by after, remove, move inside, reorder, with the slot the map key', () => {
    const e = sources({ '/m': byKey() })
    feed(e, add('/m/z', unit('c'), 'x'))
    expect(copy(e, '/m')).toEqual(mapWire([['x', unit('a')], ['z', unit('c')], ['y', unit('b')]]))
    feed(e, move('/m/x', '/$limbo/a'), move('/$limbo/a', '/m/w', 'y'))
    expect(copy(e, '/m')).toEqual(mapWire([['z', unit('c')], ['y', unit('b')], ['w', unit('a')]]))
    feed(e, reorder('/m', ['w', 'z', 'y']), remove('/m/z'))
    expect(copy(e, '/m')).toEqual(mapWire([['w', unit('a')], ['y', unit('b')]]))
  })

  it('SR8 a number-key map keeps its keys kind', () => {
    const e = sources({ '/m': mapWire([['1', unit('a')]], 'number') })
    feed(e, add('/m/2', unit('b'), '1'))
    expect(copy(e, '/m')).toEqual(mapWire([['1', unit('a')], ['2', unit('b')]], 'number'))
  })

  it('SR8 IE4 an element without $id makes load throw bad-source', () => {
    const e = createEngine()
    e.define('/m', COUNT, sink)
    const err = thrown(() => e.load('/m', mapWire([['x', 1]])))
    expect(err).toBeInstanceOf(ProjectionInternalError)
    expect(err.kind).toBe('bad-source')
  })

  it('SR8 IE2 a patch that brings an element without $id, or a second slot with the same $id, is an internal error: unloaded', () => {
    for (const bad of [add('/m/z', 5, null), add('/m/z', unit('a'), null), replace('/m/y', unit('a'))]) {
      const e = sources({ '/m': byKey() })
      feed(e, bad)
      expect([bad, e.sourceState('/m')]).toEqual([bad, 'unloaded'])
    }
  })
})

describe('wireAt (SR9)', () => {
  const doc = {
    $id: 'r',
    board: { $id: 'b', units: listWire(unit('a')), byKey: mapWire([['k/1', unit('m')]]) },
    $added: [{ $key: 'extra', value: { $id: 'e', $added: [{ $key: 'n', value: 3 }] } }],
  }

  it('SR9 walks a member, an added key, a list by id, a map by key, with escaped segments; the empty path is the wire', () => {
    expect(wireAt(doc, '')).toBe(doc)
    expect(wireAt(doc, '/board')).toBe(doc.board)
    expect(wireAt(doc, '/board/units/a/sub/n')).toBe(1)
    expect(wireAt(doc, '/board/byKey/k~11/name')).toBe('n-m')
    expect(wireAt(doc, '/extra/n')).toBe(3)
    expect(wireAt(doc, '/board/units/nobody')).toBeUndefined()
    expect(wireAt(doc, '/board/nothing/x')).toBeUndefined()
    expect(wireAt(doc, '/board/units/a/name/deeper')).toBeUndefined()
  })
})

describe('at the path of the source, and above it (FD5)', () => {
  const board = (): any => ({ $id: 'b', units: abc() })
  const onBoard = (options?: EngineOptions): Engine => sources({ '/board/units': abc() }, options)
  const P = '/board/units'
  const groups = (options?: EngineOptions): Engine => sources({ '/groups/g1/units': abc() }, options)
  const G = '/groups/g1/units'

  it('FD5 add at the path loads the source from the value: a list or a map', () => {
    const e = sources({ '/units': null })
    feed(e, add('/units', abc(), null))
    expect(e.sourceState('/units')).toBe('present')
    expect(copy(e)).toEqual(abc())
    const m = sources({ '/m': null })
    const map = mapWire([['x', unit('a')], ['y', unit('b')]])
    feed(m, add('/m', copyWire(map), null))
    expect(m.sourceState('/m')).toBe('present')
    expect(copy(m, '/m')).toEqual(map)
  })

  it('FD5 add at the path of something that is neither a list nor a map makes it absent, and is no error', () => {
    for (const value of [1, 'x', null, { $id: 'o' }, { $set: [] }]) {
      const e = units()
      feed(e, remove('/units'), add('/units', value, null))
      expect([value, e.sourceState('/units')]).toEqual([value, 'absent'])
      feed(e, remove('/units'), add('/units', abc(), null))
      expect(ids(e)).toEqual(['a', 'b', 'c'])
    }
  })

  it('FD5 remove at the path, or above it, makes the source absent', () => {
    for (const path of [P, '/board']) {
      const e = onBoard()
      feed(e, remove(path))
      expect([path, e.sourceState(P)]).toEqual([path, 'absent'])
    }
  })

  it('FD5 add or replace above the path loads from wireAt of the value, or makes it absent', () => {
    const e = onBoard()
    feed(e, replace('/board', { $id: 'b2', units: listWire(unit('z')) }))
    expect(ids(e, P)).toEqual(['z'])
    feed(e, replace('/board', { $id: 'b3', units: null }))
    expect(e.sourceState(P)).toBe('absent')
    feed(e, remove('/board'), add('/board', board(), null))
    expect(ids(e, P)).toEqual(['a', 'b', 'c'])
    feed(e, remove('/board'), add('/board', 5, null))
    expect(e.sourceState(P)).toBe('absent')
  })

  it('FD5 a reorder above the path does nothing', () => {
    const e = groups()
    const before = item(e, 'a', G)
    feed(e, reorder('/groups', ['g2', 'g1']))
    expect(item(e, 'a', G)).toBe(before)
    expect(ids(e, G)).toEqual(['a', 'b', 'c'])
  })

  it('FD5 an ancestor moved inside its list lands where it left: nothing happened for the source', () => {
    const asked: string[] = []
    const e = groups({ resolve: p => { asked.push(p); return undefined } })
    const before = item(e, 'a', G)
    feed(e, move('/groups/g1', '/$limbo/g1'), move('/$limbo/g1', '/groups/g1', 'g2'))
    expect(asked).toEqual([])
    expect(e.sourceState(G)).toBe('present')
    expect(item(e, 'a', G)).toBe(before)
  })

  it('FD5 the source itself moved inside its place lands where it left: nothing happened', () => {
    const e = onBoard()
    feed(e, move(P, '/$limbo/u'), move('/$limbo/u', P))
    expect(e.sourceState(P)).toBe('present')
    expect(ids(e, P)).toEqual(['a', 'b', 'c'])
  })

  it('FD5 a source set aside and not put back when the batch ends is absent', () => {
    for (const patches of [
      [move('/groups/g1', '/$limbo/g1'), move('/$limbo/g1', '/archive/g1', null)],
      [move(G, '/$limbo/u'), move('/$limbo/u', '/archive/x/units', null)],
    ]) {
      const e = groups()
      feed(e, ...patches)
      expect(e.sourceState(G)).toBe('absent')
    }
  })

  it('FD5 SR7 another node landing above the path is a hole at the path: resolve answers the collection', () => {
    const asked: string[] = []
    const e = onBoard({ resolve: p => { asked.push(p); return listWire(unit('q')) } })
    feed(e, move('/board', '/$limbo/old'), move('/spare', '/$limbo/new'), move('/$limbo/new', '/board'), move('/$limbo/old', '/spare'))
    expect(asked).toEqual([P])
    expect(ids(e, P)).toEqual(['q'])
  })

  it('FD5 SR7 the hole at the path: null is absent, no resolver is unloaded', () => {
    const patches = (): Patch[] => [move('/board', '/$limbo/old'), move('/spare', '/$limbo/new'), move('/$limbo/new', '/board')]
    const gone = onBoard({ resolve: () => null })
    feed(gone, ...patches())
    expect(gone.sourceState(P)).toBe('absent')
    const waiting = onBoard()
    feed(waiting, ...patches())
    expect(waiting.sourceState(P)).toBe('unloaded')
  })

  it('FD5 SR7 the hole at the path: an answer that is neither a list, a map nor undefined is read as null, absent', () => {
    for (const answer of [5, 'x', true, { $id: 'o' }, { $set: [] }]) {
      const e = onBoard({ resolve: () => answer })
      feed(e, move('/board', '/$limbo/old'), move('/spare', '/$limbo/new'), move('/$limbo/new', '/board'))
      expect([answer, e.sourceState(P), e.sourceWire(P)]).toEqual([answer, 'absent', null])
    }
  })

  it('FD5 IE2 a replace at the path itself is an internal error', () => {
    const e = units()
    feed(e, replace('/units', abc()))
    expect(e.sourceState('/units')).toBe('unloaded')
  })
})

describe('internal errors leave their source unloaded and the others as they were (IE1, IE2, IE3)', () => {
  const two = (): Engine => sources({ '/units': abc(), '/others': listWire(unit('o')) })
  const check = (name: string, ...patches: Patch[]): [string, () => void] => [name, () => {
    const e = two()
    feed(e, ...patches)
    expect(e.sourceState('/units')).toBe('unloaded')
    expect(e.sourceState('/others')).toBe('present')
    expect(copy(e, '/others')).toEqual(listWire(unit('o')))
    e.load('/units', abc())
    expect(ids(e)).toEqual(['a', 'b', 'c'])
  }]
  const cases = (rows: Array<[string, () => void]>): void => { it.each(rows)('%s', (_n, run) => run()) }

  cases([
    check('IE1 IE3 remove of a slot the copy does not hold', remove('/units/ghost')),
    check('IE1 IE3 replace of a slot the copy does not hold', replace('/units/ghost', unit('ghost'))),
    check('IE1 IE3 a move from a slot the copy does not hold', move('/units/ghost', '/$limbo/ghost')),
    check('IE1 IE3 a replace under a slot the copy does not hold', replace('/units/ghost/score', 2)),
    check('IE1 IE3 an add under a slot the copy does not hold', add('/units/ghost/subs/s1', { $id: 's1', n: 1 }, null)),
    check('IE1 IE3 a path under an item that leads nowhere', replace('/units/a/nothing/n', 2)),
    check('IE1 IE3 an add whose after names a slot the copy does not hold', add('/units/d', unit('d'), 'ghost')),
    check('IE1 IE3 a move whose after names a slot the copy does not hold', move('/units/a', '/units/a', 'ghost')),
    check('IE1 IE3 a move from a place under an item that holds nothing', move('/units/a/subs/ghost', '/$limbo/ghost')),
    check('IE2 IE3 an add at a slot the copy holds', add('/units/a', unit('a'), null)),
    check('IE2 IE3 the arriving end of a move at a slot the copy holds', move('/units/a', '/$limbo/a'), move('/$limbo/a', '/units/b', null)),
    check('IE2 IE3 a reorder that misses a slot', reorder('/units', ['a', 'b'])),
    check('IE2 IE3 a reorder that names an unknown slot', reorder('/units', ['a', 'b', 'z'])),
    check('IE2 IE3 a reorder that names a slot twice', reorder('/units', ['a', 'b', 'b'])),
    check('IE2 IE3 a patch of no known type', { op: 'bogus', path: '/units/a' } as any),
  ])

  it('IE1 IE3 an absent source takes no patch under its path', () => {
    const e = sources({ '/units': null })
    feed(e, replace('/units/a/score', 1))
    expect(e.sourceState('/units')).toBe('unloaded')
  })

  it('IE3 the rest of the batch is ignored for that source, and applied to the others', () => {
    const e = two()
    feed(e, remove('/units/ghost'), add('/units/d', unit('d'), null), replace('/others/o/score', 5))
    expect(e.sourceState('/units')).toBe('unloaded')
    expect(item(e, 'o', '/others').score).toBe(5)
  })
})
