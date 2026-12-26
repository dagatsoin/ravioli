/**
 * The identity of an item value (spec/VIEWS.md, SR5, SR4, SR7, FN1, FN2, OP-H6), pinned before the value of a whole
 * item is also held on its slot: the same wire object gives the same value object wherever it sits and whoever asks,
 * and a slot whose wire changed gives the value of the new wire.
 *
 * A row whose content did not change stays the held object (IN3), which would hide a lost identity: identity is
 * therefore read on what a function RECEIVES, on a projection defined later, and on `recompute`.
 */
import { createEngine } from '../src/core'
import type { Chain, Engine, Patch, Projection } from '../src/core'
import { chain, keep, keysOf, listOf, recSink } from './rig'
import type { RecSink } from './rig'

// ---- wires -----------------------------------------------------------------------------------------------------------

const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
const mapWire = (...entries: Array<[string, any]>): any => ({ $map: entries.map(([$key, value]) => ({ $key, value })) })

/** Items whose value is another object than their wire, one per reason. */
const FLAVOURS: Array<[string, (id: string) => any]> = [
  ['a list', id => ({ $id: id, name: 'n', subs: { $list: [{ $id: id + 'c', value: { $id: id + 'c', n: 1 } }] } })],
  ['a map', id => ({ $id: id, name: 'n', dict: { $map: [{ $key: 'k', value: { $id: id + 'm', n: 1 } }] } })],
  ['a set', id => ({ $id: id, name: 'n', tags: { $set: ['x', 'y'] } })],
  ['added keys', id => ({ $id: id, name: 'n', $added: [{ $key: 'extra', value: 1 }] })],
  ['$nullable', id => ({ $id: id, $nullable: ['name'], name: 'n' })],
  ['a list two objects down', id => ({ $id: id, name: 'n', sub: { $id: id + 's', deep: { $id: id + 'd', l: { $list: [] } } } })],
]

/** An item with a list: its value is another object than its wire. */
const rich = (id: string, name = id): any => ({
  $id: id, name, subs: { $list: [{ $id: id + 'c', value: { $id: id + 'c', n: 1 } }] },
})
/** An item of leaves. */
const leaves = (id: string, name = id): any => ({ $id: id, name })

// ---- projections that record what their function receives -------------------------------------------------------------

interface Spy {
  p: Projection
  sink: RecSink
  /** every value the function received since the last `take` */
  take(): any[]
}

/** A `list` of the items themselves, behind a `keep` that records its input. */
function spy(e: Engine, path: string): Spy {
  let seen: any[] = []
  const sink = recSink()
  const ch: Chain = chain([keep((u: any) => { seen.push(u); return true })], listOf())
  const p = e.define(path, ch, sink, { n: 0 })
  return { p, sink, take: () => { const out = seen; seen = []; return out } }
}

const rows = (p: Projection): any[] => (p.content() as any).entries.map((x: any) => x.row)
const recomputed = (e: Engine, p: Projection): any[] => (e.recompute(p) as any).entries.map((x: any) => x.row)
const same = (got: readonly any[], want: readonly any[]): void => {
  expect(got).toHaveLength(want.length)
  got.forEach((v, i) => expect(v).toBe(want[i]))
}
let n = 0
const fold = (e: Engine, ...spies: Spy[]): void => {
  n++
  for (const s of spies) s.p.setContext({ n })
  const rep = e.flush()
  expect(rep.faults).toEqual([])
  for (const s of spies) expect(rep.projections.find(x => x.projection === s.p)!.path).toBe('fold')
}
const feed = (e: Engine, ...patches: Patch[]): void => { e.feed({ patches }) }
const flush = (e: Engine): void => { expect(e.flush().faults).toEqual([]) }

/** One projection on `path`, loaded and built. */
function built(path: string, wire: unknown): { e: Engine; s: Spy } {
  const e = createEngine()
  const s = spy(e, path)
  e.load(path, wire)
  flush(e)
  return { e, s }
}

const move = (from: string, path: string, after?: string | null): Patch =>
  (after === undefined ? { op: 'move', from, path } : { op: 'move', from, path, after }) as Patch
const through = (from: string, to: string, after?: string | null): Patch[] =>
  [move(from, '/$limbo/1'), move('/$limbo/1', to, after)]

// ---- one wire, one value ---------------------------------------------------------------------------------------------

describe('one wire gives one value (SR5)', () => {
  it.each(FLAVOURS)(
    'SR5 an item with %s: a fold, a second projection of the same flush, a later one and recompute receive one object',
    (_what, make) => {
      const e = createEngine()
      const a = spy(e, '/units')
      const b = spy(e, '/units')
      e.load('/units', listWire(make('a'), make('b')))
      flush(e)
      const first = a.take()
      expect(first).toHaveLength(2)
      same(b.take(), first)

      // the delta path, after a patch of one item only
      feed(e, { op: 'replace', path: '/units/a/name', value: 'm' })
      flush(e)
      const [changed] = a.take()
      expect(changed).not.toBe(first[0])
      expect(changed.name).toBe('m')
      same(b.take(), [changed])

      const now = [changed, first[1]]
      fold(e, a, b)
      same(a.take(), now)
      same(b.take(), now)

      same(recomputed(e, a.p), now)
      a.take()

      const late = spy(e, '/units')
      flush(e)
      same(late.take(), now)
      same(rows(late.p), now)
    },
  )

  it.each(FLAVOURS)('SR5 an item with %s: a value first made by recompute is the one the flush hands out', (_what, make) => {
    const { e, s } = built('/units', listWire(make('a')))
    s.take()
    feed(e, { op: 'replace', path: '/units/a/name', value: 'm' })
    // between the feed and the flush: the value of the new wire, not the one of the last flush
    const [early] = recomputed(e, s.p)
    expect(early.name).toBe('m')
    s.take()
    flush(e)
    same(s.take(), [early])
    same(rows(s.p), [early])
  })

  it.each(FLAVOURS)('SR5 SR7 an item with %s: the same value after a move through the limbo inside a list', (_what, make) => {
    const { e, s } = built('/units', listWire(make('a'), make('b'), make('c')))
    const [va, vb, vc] = s.take()
    feed(e, ...through('/units/a', '/units/a', 'c'))
    flush(e)
    same(s.take(), [va])
    expect(keysOf(s.p.content())).toEqual(['b', 'c', 'a'])
    expect(s.sink.lastPatches().map(p => p.op)).toEqual(['move'])
    fold(e, s)
    same(s.take(), [vb, vc, va])
    same(recomputed(e, s.p), [vb, vc, va])
  })

  it.each(FLAVOURS)('SR5 SR8 an item with %s: the same value after a move to another slot of a map', (_what, make) => {
    const { e, s } = built('/m', mapWire(['k1', make('a')], ['k2', make('b')]))
    const [va, vb] = s.take()
    feed(e, ...through('/m/k1', '/m/k9', 'k2'))
    flush(e)
    same(s.take(), [va])
    fold(e, s)
    same(s.take(), [vb, va])
    same(recomputed(e, s.p), [vb, va])
  })

  it('SR5 SR8 two slots of a map that exchange their items through the limbo: each value follows its wire', () => {
    const { e, s } = built('/m', mapWire(['k1', rich('a')], ['k2', rich('b')]))
    const [va, vb] = s.take()
    feed(e, move('/m/k1', '/$limbo/1'), move('/m/k2', '/$limbo/2'), move('/$limbo/2', '/m/k1', null), move('/$limbo/1', '/m/k2', 'k1'))
    flush(e)
    s.take()
    fold(e, s)
    same(s.take(), [vb, va])
    same(recomputed(e, s.p), [vb, va])
    expect(keysOf(s.p.content())).toEqual(['b', 'a'])
  })

  it.each(FLAVOURS)('SR5 SR7 an item with %s: the same value in the source it moves to', (_what, make) => {
    const e = createEngine()
    const units = spy(e, '/units')
    const others = spy(e, '/others')
    e.load('/units', listWire(make('a'), make('b')))
    e.load('/others', listWire())
    flush(e)
    const [va, vb] = units.take()
    feed(e, ...through('/units/a', '/others/a', null))
    flush(e)
    same(others.take(), [va])
    same(rows(others.p), [va])
    units.take()
    fold(e, units, others)
    same(units.take(), [vb])
    same(others.take(), [va])
    // and back
    feed(e, ...through('/others/a', '/units/a', 'b'))
    flush(e)
    same(units.take(), [va])
    same(recomputed(e, units.p), [vb, va])
  })

  it.each(FLAVOURS)('SR5 SR4 an item with %s held by two sources: one value, and it stays for the one that keeps the wire', (_what, make) => {
    const shared = make('a')
    const e = createEngine()
    const one = spy(e, '/one')
    const two = spy(e, '/two')
    e.load('/one', listWire(shared))
    e.load('/two', listWire(shared))
    flush(e)
    const [v] = one.take()
    same(two.take(), [v])
    feed(e, { op: 'replace', path: '/one/a/name', value: 'm' })
    flush(e)
    expect(one.take()[0].name).toBe('m')
    expect(rows(one.p)[0].name).toBe('m')
    expect(two.take()).toEqual([])
    fold(e, one, two)
    expect(one.take()[0]).not.toBe(v)
    same(two.take(), [v])
    same(recomputed(e, two.p), [v])
  })

  it('SR5 an item of a source is the same object as the part it is of an item of a source above it', () => {
    const child = rich('c1')
    const leaf = leaves('c2')
    const parent = { $id: 'a', name: 'a', subs: listWire(child, leaf) }
    const e = createEngine()
    const above = spy(e, '/units')
    const below = spy(e, '/units/a/subs')
    e.load('/units', listWire(parent))
    e.load('/units/a/subs', parent.subs)
    flush(e)
    const [va] = above.take()
    same(below.take(), [va.subs[0], va.subs[1]])
    fold(e, above, below)
    same(above.take(), [va])
    same(below.take(), [va.subs[0], va.subs[1]])
  })

  it('SR5 SR7 an item moved under an item of another source and out again keeps its value as a part and as an item', () => {
    const e = createEngine()
    const units = spy(e, '/units')
    const others = spy(e, '/others')
    e.load('/units', listWire({ $id: 'a', name: 'a', child: null }))
    e.load('/others', listWire(rich('x')))
    flush(e)
    units.take()
    const [vx] = others.take()
    feed(e, ...through('/others/x', '/units/a/child'))
    flush(e)
    const [va] = units.take()
    expect(va.child).toBe(vx)
    feed(e, ...through('/units/a/child', '/others/x', null))
    flush(e)
    same(others.take(), [vx])
    expect(units.take()[0].child).toBeNull()
  })

  it('SR5 SR3 a load that gives the very same item wires gives the very same values; a copy of them gives new ones', () => {
    const item = rich('a')
    const { e, s } = built('/units', listWire(item))
    const [v] = s.take()
    e.load('/units', listWire(item))
    flush(e)
    same(s.take(), [v])
    same(rows(s.p), [v])
    e.load('/units', listWire(rich('a')))
    flush(e)
    const [w] = s.take()
    expect(w).not.toBe(v)
    expect(w).toStrictEqual(v)
  })
})

// ---- a slot whose wire changed ---------------------------------------------------------------------------------------

const SOURCES: Array<[string, string, (...items: any[]) => any]> = [
  ['list', '/units', listWire],
  ['map', '/m', (...items: any[]) => mapWire(...items.map((v): [string, any] => [v.$id, v]))],
]
const ITEMS: Array<[string, (id: string, name?: string) => any]> = [['with a list', rich], ['of leaves', leaves]]

describe.each(SOURCES)('a slot whose wire changed gives the value of the new wire, in a %s (SR5)', (_kind, path, wrap) => {
  /** What the changed slot must give everywhere, `kept` being the untouched item that follows it. */
  function expectNew(e: Engine, s: Spy, old: any, name: string, kept: any): any {
    const got = s.take()
    expect(got).toHaveLength(1)
    const [v] = got
    expect(v).not.toBe(old)
    expect(v.name).toBe(name)
    const all = rows(s.p)
    expect(all.find(r => r.$id === 'a')).toBe(v)
    expect(all.find(r => r.$id === 'b')).toBe(kept)
    for (const r of recomputed(e, s.p)) expect(r).toBe(r.$id === 'a' ? v : kept)
    s.take()
    fold(e, s)
    const folded = s.take()
    expect(folded).toHaveLength(2)
    expect(folded.find(r => r.$id === 'a')).toBe(v)
    expect(folded.find(r => r.$id === 'b')).toBe(kept)
    const late = spy(e, path)
    flush(e)
    same(late.take(), folded)
    return v
  }

  function start(make: (id: string, name?: string) => any): { e: Engine; s: Spy; va: any; vb: any } {
    const { e, s } = built(path, wrap(make('a'), make('b')))
    const [va, vb] = s.take()
    // a fold first: what the slot may hold of the value has been read again
    fold(e, s)
    same(s.take(), [va, vb])
    return { e, s, va, vb }
  }

  it.each(ITEMS)('SR5 a replace at the slot, an item %s', (_what, make) => {
    const { e, s, va, vb } = start(make)
    feed(e, { op: 'replace', path: path + '/a', value: make('a', 'r') })
    flush(e)
    expectNew(e, s, va, 'r', vb)
  })

  it.each(ITEMS)('SR5 a patch under the item, an item %s, and a second one', (_what, make) => {
    const { e, s, va, vb } = start(make)
    feed(e, { op: 'replace', path: path + '/a/name', value: 'p' })
    flush(e)
    const v = expectNew(e, s, va, 'p', vb)
    feed(e, { op: 'replace', path: path + '/a/name', value: 'q' })
    flush(e)
    expectNew(e, s, v, 'q', vb)
    expect(va.name).toBe('a')
    expect(v.name).toBe('p')
  })

  it.each(ITEMS)('SR5 a remove then an add of the same id in two batches, an item %s', (_what, make) => {
    const { e, s, va, vb } = start(make)
    feed(e, { op: 'remove', path: path + '/a' })
    flush(e)
    s.take()
    feed(e, { op: 'add', path: path + '/a', value: make('a', 'again'), after: null })
    flush(e)
    expectNew(e, s, va, 'again', vb)
  })

  it.each(ITEMS)('SR5 the same, with no flush between the two batches, an item %s', (_what, make) => {
    const { e, s, va, vb } = start(make)
    feed(e, { op: 'remove', path: path + '/a' })
    feed(e, { op: 'add', path: path + '/a', value: make('a', 'again'), after: null })
    flush(e)
    expectNew(e, s, va, 'again', vb)
  })

  it.each(ITEMS)('SR5 a load, an item %s', (_what, make) => {
    const { e, s, va, vb } = start(make)
    e.load(path, wrap(make('a', 'loaded'), make('b')))
    flush(e)
    const [v, w] = s.take()
    expect(v).not.toBe(va)
    expect(w).not.toBe(vb)
    expect(v.name).toBe('loaded')
    expect(w).toStrictEqual(vb)
    same(rows(s.p), [v, w])
    same(recomputed(e, s.p), [v, w])
  })

  it('SR5 SR4 a wire given again after another one took its slot gives the value it gave before', () => {
    const first = rich('a', 'first')
    const { e, s } = built(path, wrap(first))
    const [v] = s.take()
    feed(e, { op: 'replace', path: path + '/a', value: rich('a', 'second') })
    flush(e)
    expect(s.take()[0].name).toBe('second')
    feed(e, { op: 'replace', path: path + '/a', value: first })
    flush(e)
    same(s.take(), [v])
    same(rows(s.p), [v])
  })
})

describe('a slot of a map that takes another item (SR5, SR8)', () => {
  it('SR5 SR8 a remove then a move into the freed slot: the slot gives the value of the item that arrived', () => {
    const { e, s } = built('/m', mapWire(['k1', rich('a')], ['k2', rich('b')]))
    const [, vb] = s.take()
    feed(e, { op: 'remove', path: '/m/k1' }, ...through('/m/k2', '/m/k1', null))
    flush(e)
    s.take()
    fold(e, s)
    same(s.take(), [vb])
    same(rows(s.p), [vb])
    same(recomputed(e, s.p), [vb])
  })

  it('SR5 SR8 a replace at a slot by an item of another $id: the value is the new item\'s', () => {
    const { e, s } = built('/m', mapWire(['k1', rich('a')]))
    const [va] = s.take()
    feed(e, { op: 'replace', path: '/m/k1', value: rich('z') })
    flush(e)
    const [vz] = s.take()
    expect(vz).not.toBe(va)
    expect(vz.$id).toBe('z')
    same(rows(s.p), [vz])
    same(recomputed(e, s.p), [vz])
  })
})

// ---- parts, forms, calls ---------------------------------------------------------------------------------------------

describe('the parts of a touched item (SR5, SR4)', () => {
  it('SR5 SR4 a nested object of leaves stays the same object when a sibling inside its parent is written', () => {
    const item = {
      $id: 'a', name: 'a',
      box: { $id: 'bx', n: 1, inner: { $id: 'in', m: 2 }, list: { $list: [] } },
    }
    const { e, s } = built('/units', listWire(item))
    const [v] = s.take()
    feed(e, { op: 'replace', path: '/units/a/box/n', value: 3 })
    flush(e)
    const [w] = s.take()
    expect(w).not.toBe(v)
    expect(w.box).not.toBe(v.box)
    expect(w.box.inner).toBe(v.box.inner)
    expect(w.box.list).toBe(v.box.list)
    expect(w.box.n).toBe(3)
    expect(v.box.n).toBe(1)
    feed(e, { op: 'replace', path: '/units/a/name', value: 'z' })
    flush(e)
    const [x] = s.take()
    expect(x).not.toBe(w)
    expect(x.box).toBe(w.box)
  })
})

describe('the forms of FN2 that lie between a wire that is its own value and one that is not (FN1, FN2)', () => {
  const deepFrozen = (v: any): boolean =>
    v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v).every(deepFrozen))

  it('FN2 SR5 an item of leaves with a member that is an object of leaves is the given object itself', () => {
    const item = { $id: 'a', name: 'n', none: null, sub: { $id: 's', n: 1, ref: { $ref: 'x' } } }
    const { e, s } = built('/units', listWire(item))
    const [v] = s.take()
    expect(v).toBe(item)
    expect(v.sub).toBe(item.sub)
    expect(deepFrozen(v)).toBe(true)
    expect(() => { v.sub.n = 2 }).toThrow(TypeError)
    fold(e, s)
    same(s.take(), [item])
    same(recomputed(e, s.p), [item])
  })

  it('FN2 $nullable and $added on the item and below it: dropped from the value, every value frozen', () => {
    const item = {
      $id: 'a', $nullable: ['none'], none: null,
      sub: { $id: 's', $nullable: ['k'], k: null, $added: [{ $key: 'z', value: { $id: 'z', n: 1 } }] },
      plain: { $id: 'p', n: 1 },
    }
    const { e, s } = built('/units', listWire(item))
    const [v] = s.take()
    expect(v).toStrictEqual({ $id: 'a', none: null, sub: { $id: 's', k: null, z: { $id: 'z', n: 1 } }, plain: { $id: 'p', n: 1 } })
    expect(Object.keys(v)).toEqual(['$id', 'none', 'sub', 'plain'])
    expect(deepFrozen(v)).toBe(true)
    for (const o of [v, v.sub, v.sub.z, v.plain]) expect(() => { o.added = 1 }).toThrow(TypeError)
    fold(e, s)
    same(s.take(), [v])
  })

  it.each<[string, () => any, (v: any) => any]>([
    ['a member of an item of leaves', () => JSON.parse('{"$id":"a","__proto__":"p"}'), v => v],
    ['a member beside a list', () => JSON.parse('{"$id":"a","__proto__":"p","l":{"$list":[]}}'), v => v],
    ['an added key', () => ({ $id: 'a', $added: [{ $key: '__proto__', value: 'p' }] }), v => v],
    ['a key of a map', () => ({ $id: 'a', d: { $map: [{ $key: '__proto__', value: 'p' }] } }), v => v.d],
  ])('FN2 a key __proto__ as %s is an own member of the value, frozen, and the value keeps its identity', (_what, make, at) => {
    const { e, s } = built('/units', listWire(make()))
    const [v] = s.take()
    const holder = at(v)
    expect(Object.prototype.hasOwnProperty.call(holder, '__proto__')).toBe(true)
    expect(Object.getOwnPropertyDescriptor(holder, '__proto__')!.value).toBe('p')
    expect(Object.getPrototypeOf(holder)).toBe(Object.prototype)
    expect(Object.isFrozen(holder)).toBe(true)
    fold(e, s)
    same(s.take(), [v])
    same(recomputed(e, s.p), [v])
  })

  it('FN2 an element that is a leaf is its own value, at a fold and after a replace', () => {
    const { e, s } = built('/units', { $list: [{ $id: 'x', value: 0 }, { $id: 'y', value: '' }, { $id: 'z', value: false }, { $id: 'n', value: null }] })
    expect(s.take()).toEqual([0, '', false, null])
    fold(e, s)
    expect(s.take()).toEqual([0, '', false, null])
    feed(e, { op: 'replace', path: '/units/x', value: 7 })
    flush(e)
    expect(s.take()).toEqual([7])
    fold(e, s)
    expect(s.take()).toEqual([7, '', false, null])
  })
})

describe('the calls of the head at a fold (OP-H6)', () => {
  it('OP-H6 SR6 once per key, in source order, after adds, removes, rewrites, a move and a reorder', () => {
    const { e, s } = built('/units', listWire(rich('a'), leaves('b'), rich('c'), leaves('d')))
    const [va, , vc, vd] = s.take()
    feed(e, { op: 'remove', path: '/units/b' }, { op: 'add', path: '/units/e', value: rich('e'), after: null })
    feed(e, { op: 'replace', path: '/units/c/name', value: 'cc' })
    feed(e, ...through('/units/a', '/units/a', 'd'))
    flush(e)
    s.take()
    fold(e, s)
    const got = s.take()
    expect(got.map(v => v.$id)).toEqual(['e', 'c', 'd', 'a'])
    expect(got[1]).not.toBe(vc)
    expect(got[1].name).toBe('cc')
    same([got[2], got[3]], [vd, va])

    feed(e, { op: 'reorder', path: '/units', order: ['a', 'd', 'c', 'e'] })
    flush(e)
    s.take()
    fold(e, s)
    same(s.take(), [got[3], got[2], got[1], got[0]])
    expect(keysOf(s.p.content())).toEqual(['a', 'd', 'c', 'e'])
    expect(s.sink.errors).toEqual([])
  })
})
