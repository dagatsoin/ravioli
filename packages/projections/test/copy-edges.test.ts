/**
 * The copy of a source (spec/VIEWS.md sections 5, 9 and 13, lot L2a): the edge cases the review of the code found
 * untested. Same ground as `copy.test.ts`: a bare core, hand-written wires and batches, read back by `sourceWire` and
 * `sourceState`.
 */
import { createEngine, ProjectionInternalError } from '../src/core'
import type { Chain, Engine, EngineOptions, Patch, Sink } from '../src/core'
import { copyWire, thrown } from './rig'

const COUNT: Chain = { head: [], terminal: { kind: 'count' } }
const sink: Sink = { assign: () => undefined, patch: () => undefined }

const unit = (id: string, over: Record<string, unknown> = {}): any => ({
  $id: id, name: `n-${id}`, score: 1, sub: { $id: `${id}-sub`, n: 1 }, subs: { $list: [] }, ...over,
})
const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
const mapWire = (entries: Array<[string, any]>): any => ({ $map: entries.map(([$key, value]) => ({ $key, value })) })
const abc = (): any => listWire(unit('a'), unit('b'), unit('c'))
const leaf = (id: string, n: number): any => ({ $id: id, n })

const add = (path: string, value: unknown, after: string | null): Patch => ({ op: 'add', path, value, after })
const remove = (path: string): Patch => ({ op: 'remove', path })
const replace = (path: string, value: unknown): Patch => ({ op: 'replace', path, value })
const move = (from: string, path: string, after?: string | null): Patch =>
  after === undefined ? { op: 'move', from, path } : { op: 'move', from, path, after }
const reorder = (path: string, order: string[]): Patch => ({ op: 'reorder', path, order })
const numberKeys = (p: Patch): Patch => ({ ...p, keys: 'number' }) as Patch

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
const states = (e: Engine, ...paths: string[]): unknown[] => paths.map(p => e.sourceState(p))

describe('a resolver that throws', () => {
  const three = (resolve: (path: string) => unknown): Engine =>
    sources({ '/units': abc(), '/others': listWire(unit('o')), '/gone': null }, { resolve })

  it('SR7 IE3 a hole at an item: feed rethrows, and every source is unloaded, the ones the batch does not concern included', () => {
    const boom = new Error('boom')
    const e = three(() => { throw boom })
    const err = thrown(() => feed(e, replace('/units/a/score', 2), move('/x/z', '/$limbo/z'), move('/$limbo/z', '/units/z', null)))
    expect(err).toBe(boom)
    expect(states(e, '/units', '/others', '/gone')).toEqual(['unloaded', 'unloaded', 'unloaded'])
    expect([copy(e), copy(e, '/others'), copy(e, '/gone')]).toEqual([undefined, undefined, undefined])
    e.load('/units', abc())
    feed(e, remove('/units/a'))
    expect(ids(e)).toEqual(['b', 'c'])
  })

  it('SR7 IE3 a hole under an item and a hole at the path of a source: the same', () => {
    for (const patches of [
      [move('/x/s', '/$limbo/s'), move('/$limbo/s', '/units/a/subs/s', null)],
      [move('/x', '/$limbo/x'), move('/$limbo/x', '/units')],
    ]) {
      const boom = new Error('boom')
      const e = three(() => { throw boom })
      expect(thrown(() => feed(e, ...patches))).toBe(boom)
      expect(states(e, '/units', '/others', '/gone')).toEqual(['unloaded', 'unloaded', 'unloaded'])
    }
  })
})

describe('a patch that is not of the type', () => {
  const two = (): Engine => sources({ '/units': abc(), '/others': listWire(unit('o')) })

  it('IE2 a malformed patch with no path unloads every source', () => {
    for (const bad of [{ op: 'remove' }, { op: 'add', value: 1, after: null }, { op: 'reorder', order: [] }, null]) {
      const e = two()
      feed(e, bad as any)
      expect([bad, ...states(e, '/units', '/others')]).toEqual([bad, 'unloaded', 'unloaded'])
    }
  })

  it('IE2 an add or a replace without value unloads only the source it concerns', () => {
    for (const bad of [
      { op: 'add', path: '/units/d', after: null },
      { op: 'replace', path: '/units/a' },
      { op: 'replace', path: '/units/a/score' },
    ]) {
      const e = two()
      feed(e, bad as any)
      expect([bad, ...states(e, '/units', '/others')]).toEqual([bad, 'unloaded', 'present'])
      expect(copy(e, '/others')).toEqual(listWire(unit('o')))
    }
  })

  it('IE2 a move without from unloads only the source it concerns', () => {
    const e = two()
    feed(e, { op: 'move', path: '/units/a', after: null } as any)
    expect(states(e, '/units', '/others')).toEqual(['unloaded', 'present'])
    expect(copy(e, '/others')).toEqual(listWire(unit('o')))
  })
})

describe('the wires that load refuses', () => {
  const bad: Array<[string, () => any]> = [
    ['a duplicate slot in a list', () => listWire(unit('x'), unit('x'))],
    ['a duplicate slot in a map', () => mapWire([['k', unit('x')], ['k', unit('y')]])],
    ['two map rows with the same $id', () => mapWire([['k', unit('x')], ['l', unit('x')]])],
    ['a list entry without value', () => ({ $list: [{ $id: 'x', value: unit('x') }, { $id: 'y' }] })],
    ['a map entry without value', () => ({ $map: [{ $key: 'k', value: unit('x') }, { $key: 'l' }] })],
    ['$keys on a list', () => ({ ...listWire(unit('x')), $keys: 'number' })],
    ["$keys: 'text'", () => ({ ...mapWire([['k', unit('x')]]), $keys: 'text' })],
  ]

  it.each(bad)('SR3 SR8 IE4 load refuses %s: bad-source, and nothing changes', (_name, wire) => {
    const e = sources({ '/units': abc(), '/m': mapWire([['k', unit('k')]]), '/gone': null })
    e.define('/waiting', COUNT, sink)
    const a = item(e, 'a')
    for (const path of ['/units', '/m', '/gone', '/waiting']) {
      const err = thrown(() => e.load(path, wire()))
      expect([path, err instanceof ProjectionInternalError, err?.kind]).toEqual([path, true, 'bad-source'])
    }
    expect(states(e, '/units', '/m', '/gone', '/waiting')).toEqual(['present', 'present', 'absent', 'unloaded'])
    expect(copy(e)).toEqual(abc())
    expect(item(e, 'a')).toBe(a)
    expect(copy(e, '/m')).toEqual(mapWire([['k', unit('k')]]))
  })
})

describe('the hole at the path of a source: the answer is final (SR7)', () => {
  const P = '/board/units'
  const answer = (): any => listWire(unit('q'), unit('r'))
  const hole = (): Patch[] => [move('/board', '/$limbo/old'), move('/spare', '/$limbo/new'), move('/$limbo/new', '/board')]
  const under = (): Patch[] => [
    add(`${P}/s`, unit('s'), null),
    remove(`${P}/q`),
    replace(`${P}/r/score`, 99),
    move(`${P}/r`, '/$limbo/r'),
    move('/$limbo/r', `${P}/r`, null),
  ]
  const onBoard = (asked: string[]): Engine =>
    sources({ [P]: abc() }, { resolve: p => { asked.push(p); return answer() } })

  it('SR7 once resolve(P) has answered, the later add, remove, replace and move under P of the batch are not applied', () => {
    const asked: string[] = []
    const e = onBoard(asked)
    feed(e, ...hole(), ...under())
    expect(asked).toEqual([P])
    expect(e.sourceState(P)).toBe('present')
    expect(copy(e, P)).toEqual(answer())
    // the next batch is applied as usual
    feed(e, replace(`${P}/r/score`, 7))
    expect(item(e, 'r', P).score).toBe(7)
  })

  it('SR7 a later remove at P is applied', () => {
    const e = onBoard([])
    feed(e, ...hole(), remove(P))
    expect([e.sourceState(P), copy(e, P)]).toEqual(['absent', null])
  })

  it('SR7 a later add at P is applied, and so are the patches under it', () => {
    const e = onBoard([])
    feed(e, ...hole(), remove(P), add(P, listWire(unit('z')), null), replace(`${P}/z/score`, 3))
    expect(ids(e, P)).toEqual(['z'])
    expect(item(e, 'z', P).score).toBe(3)
  })
})

describe('the hole under an item: the answer is final (SR7)', () => {
  it('SR7 a second hole in the same item, and a node from the limbo landing under it, are skipped; resolve is called once', () => {
    const asked: string[] = []
    const answer = (): any => unit('a', { subs: listWire(leaf('s9', 9), leaf('s8', 8), leaf('s1', 1)) })
    const e = sources(
      { '/units': listWire(unit('a'), unit('b', { subs: listWire(leaf('s1', 1)) })) },
      { resolve: p => { asked.push(p); return answer() } },
    )
    feed(
      e,
      move('/x/s9', '/$limbo/s9'), move('/$limbo/s9', '/units/a/subs/s9', null),
      move('/x/s8', '/$limbo/s8'), move('/$limbo/s8', '/units/a/subs/s8', 's9'),
      move('/units/b/subs/s1', '/$limbo/s1'), move('/$limbo/s1', '/units/a/subs/s1', 's8'),
    )
    expect(asked).toEqual(['/units/a'])
    expect(e.sourceState('/units')).toBe('present')
    expect(item(e, 'a')).toEqual(answer())
    expect(item(e, 'b').subs).toEqual(listWire())
  })
})

describe('two ancestors of the source leave in one batch (FD5)', () => {
  // D is the node at /groups/g1/area (it leaves first), A the node at /groups/g1 (it leaves second)
  const P = '/groups/g1/area/units'
  const both = (): Patch[] => [move('/groups/g1/area', '/$limbo/area'), move('/groups/g1', '/$limbo/g1')]
  const aBack = move('/$limbo/g1', '/groups/g1', null)
  const aElsewhere = move('/$limbo/g1', '/archive/g1', null)
  const dBack = move('/$limbo/area', '/groups/g1/area')
  const dElsewhere = move('/$limbo/area', '/archive/area')
  const source = (resolve?: (path: string) => unknown): Engine => sources({ [P]: abc() }, { resolve })

  /** A source with a resolver that counts its calls and would answer something else than the copy, or with none. */
  function counted(withResolver: boolean): { e: Engine; asked: string[] } {
    const asked: string[] = []
    const e = source(withResolver ? p => { asked.push(p); return listWire(unit('q')) } : undefined)
    return { e, asked }
  }

  it.each([['with a resolver', true], ['with no resolver', false]])(
    'FD5 both come back where they left, %s: present with the very item wires of before, resolve never asked',
    (_name, withResolver) => {
      const { e, asked } = counted(withResolver as boolean)
      const before = ['a', 'b', 'c'].map(id => item(e, id, P))
      feed(e, ...both(), aBack, dBack)
      expect([e.sourceState(P), asked]).toEqual(['present', []])
      expect(ids(e, P)).toEqual(['a', 'b', 'c'])
      ;['a', 'b', 'c'].forEach((id, i) => expect(item(e, id, P)).toBe(before[i]))
    },
  )

  it.each([['with a resolver', true], ['with no resolver', false]])(
    'FD5 the second comes back where it left, then the first goes elsewhere, %s: absent, resolve never asked',
    (_name, withResolver) => {
      const { e, asked } = counted(withResolver as boolean)
      feed(e, ...both(), aBack, dElsewhere)
      expect([e.sourceState(P), copy(e, P), asked]).toEqual(['absent', null, []])
    },
  )

  it.each([['with a resolver', true], ['with no resolver', false]])(
    'FD5 the first goes elsewhere, then the second comes back where it left, %s: absent, resolve never asked',
    (_name, withResolver) => {
      const { e, asked } = counted(withResolver as boolean)
      feed(e, ...both(), dElsewhere, aBack)
      expect([e.sourceState(P), copy(e, P), asked]).toEqual(['absent', null, []])
    },
  )

  it('FD5 both go elsewhere, in either order: absent, and resolve is not asked', () => {
    for (const patches of [[dElsewhere, aElsewhere], [aElsewhere, dElsewhere]]) {
      const asked: string[] = []
      const e = source(p => { asked.push(p); return abc() })
      feed(e, ...both(), ...patches)
      expect([e.sourceState(P), asked]).toEqual(['absent', []])
    }
  })
})

describe('an unloaded source', () => {
  it('SR3 FD5 ignores add, replace and remove above its path: it stays unloaded', () => {
    const P = '/groups/g1/units'
    const groups = (): any => listWire({ $id: 'g1', units: abc() })
    const e = createEngine()
    e.define(P, COUNT, sink)
    for (const patch of [
      add('/groups', groups(), null),
      replace('/groups', groups()),
      add('/groups/g1', { $id: 'g1', units: abc() }, null),
      replace('/groups/g1', { $id: 'g1', units: null }),
      remove('/groups/g1'),
      remove('/groups'),
    ]) {
      feed(e, patch)
      expect([patch, e.sourceState(P), e.sourceWire(P)]).toEqual([patch, 'unloaded', undefined])
    }
    e.load(P, abc())
    expect(ids(e, P)).toEqual(['a', 'b', 'c'])
  })

  it('SR3 FD5 a move that lands at its path or above it leaves it unloaded and asks no resolver', () => {
    const P = '/groups/g1/units'
    const asked: string[] = []
    const e = createEngine({ resolve: p => { asked.push(p); return abc() } })
    e.define(P, COUNT, sink)
    e.define('/spare', COUNT, sink)
    e.load('/spare', listWire({ $id: 'g1', units: abc() }))
    for (const patches of [
      // a node no source holds, at the path, then above it
      [move('/x/u', '/$limbo/u'), move('/$limbo/u', P)],
      [move('/x/g', '/$limbo/g'), move('/$limbo/g', '/groups/g1', null)],
      [move('/x/all', '/$limbo/all'), move('/$limbo/all', '/groups')],
      // a node the engine holds
      [move('/spare/g1', '/$limbo/h'), move('/$limbo/h', '/groups/g1', null)],
    ]) {
      feed(e, ...patches)
      expect([patches, e.sourceState(P), e.sourceWire(P), asked]).toEqual([patches, 'unloaded', undefined, []])
    }
  })
})

describe('a node the engine holds lands at or above a source', () => {
  const archived = '/archive/g1/units'
  const groups = (): any => listWire({ $id: 'g1', units: abc() }, { $id: 'g2', label: 'no units' })

  /** `/groups` loaded, the other source absent, and a resolver that must not be asked: it counts and throws. */
  function world(path: string): { e: Engine; asked: string[] } {
    const asked: string[] = []
    const e = sources({ '/groups': groups(), [path]: null }, { resolve: p => { asked.push(p); throw new Error(`resolve ${p}`) } })
    return { e, asked }
  }

  it('SR7 FD5 landing above the path, the source loads from the held wire: the very item wires, resolve not asked', () => {
    const { e, asked } = world(archived)
    const held = item(e, 'g1', '/groups').units.$list.map((c: any) => c.value)
    feed(e, move('/groups/g1', '/$limbo/g1'), move('/$limbo/g1', '/archive/g1', null))
    expect([e.sourceState(archived), asked]).toEqual(['present', []])
    expect(ids(e, archived)).toEqual(['a', 'b', 'c'])
    copy(e, archived).$list.forEach((c: any, i: number) => expect(c.value).toBe(held[i]))
    expect(ids(e, '/groups')).toEqual(['g2'])
  })

  it('SR7 FD5 landing at the path itself, the same', () => {
    const { e, asked } = world(archived)
    const held = item(e, 'g1', '/groups').units.$list.map((c: any) => c.value)
    feed(e, move('/groups/g1/units', '/$limbo/u'), move('/$limbo/u', archived))
    expect([e.sourceState(archived), asked]).toEqual(['present', []])
    expect(ids(e, archived)).toEqual(['a', 'b', 'c'])
    copy(e, archived).$list.forEach((c: any, i: number) => expect(c.value).toBe(held[i]))
    expect(item(e, 'g1', '/groups').units).toBeNull()
  })

  it('SR7 FD5 a held node that has nothing at the rest of the path makes the source absent, resolve not asked', () => {
    const path = '/archive/g2/units'
    const { e, asked } = world(path)
    feed(e, move('/groups/g2', '/$limbo/g2'), move('/$limbo/g2', '/archive/g2', null))
    expect([e.sourceState(path), copy(e, path), asked]).toEqual(['absent', null, []])
    expect(ids(e, '/groups')).toEqual(['g1'])
  })
})

describe('the order of the cases of FD5', () => {
  it('FD5 an ancestor back before the node it was set aside with, with an outer source that holds them: P keeps its own item wires, resolve not asked', () => {
    const Q = '/groups'
    const P = '/groups/g1/area/units'
    const groups = (): any => listWire({ $id: 'g1', area: { $id: 'area', units: abc() } })
    const asked: string[] = []
    const e = sources(
      { [Q]: groups(), [P]: groups().$list[0].value.area.units },
      { resolve: p => { asked.push(p); throw new Error(`resolve ${p}`) } },
    )
    const before = ['a', 'b', 'c'].map(id => item(e, id, P))
    feed(
      e,
      move('/groups/g1/area', '/$limbo/area'), move('/groups/g1', '/$limbo/g1'),
      move('/$limbo/g1', '/groups/g1', null), move('/$limbo/area', '/groups/g1/area'),
    )
    expect([...states(e, Q, P), asked]).toEqual(['present', 'present', []])
    expect(ids(e, P)).toEqual(['a', 'b', 'c'])
    ;['a', 'b', 'c'].forEach((id, i) => expect(item(e, id, P)).toBe(before[i]))
    expect(copy(e, Q)).toEqual(groups())
  })

  it('FD5 SR7 while the source is set aside, another node the engine holds lands at P: loaded from it, set aside no more, present', () => {
    const P = '/board/units'
    const asked: string[] = []
    const e = sources(
      { [P]: abc(), '/groups': listWire({ $id: 'g1', units: listWire(unit('x'), unit('y')) }) },
      { resolve: p => { asked.push(p); throw new Error(`resolve ${p}`) } },
    )
    const held = item(e, 'g1', '/groups').units.$list.map((c: any) => c.value)
    feed(
      e,
      move(P, '/$limbo/u'),
      move('/groups/g1/units', '/$limbo/v'), move('/$limbo/v', P),
      // a patch under P is taken: the source is not set aside any more
      replace(`${P}/x/score`, 7),
    )
    expect([e.sourceState(P), asked]).toEqual(['present', []])
    expect(ids(e, P)).toEqual(['x', 'y'])
    expect(item(e, 'x', P).score).toBe(7)
    expect(item(e, 'y', P)).toBe(held[1])
  })
})

describe('a batch that is none', () => {
  it.each([['a string', 'patches'], ['an object', { length: 0 }]])(
    'FD0 patches that are %s: feed throws a TypeError and every source is unloaded',
    (_name, patches) => {
      const e = sources({ '/units': abc(), '/others': listWire(unit('o')), '/gone': null })
      const err = thrown(() => e.feed({ patches: patches as any }))
      expect(err === undefined ? 'no error' : err.constructor.name).toBe('TypeError')
      expect(states(e, '/units', '/others', '/gone')).toEqual(['unloaded', 'unloaded', 'unloaded'])
    },
  )
})

describe('a wire that is wrong costs one source', () => {
  const cyclic = (): any => {
    const value: any = unit('d')
    value.self = value
    return value
  }
  const cases: Array<[string, () => any, () => Patch]> = [
    [
      'a patch under a list that holds null',
      () => listWire(unit('a', { subs: { $list: [null] } })),
      () => replace('/units/a/subs/s1/n', 2),
    ],
    ['an add whose value holds itself', abc, () => add('/units/d', cyclic(), null)],
  ]

  it.each(cases)('IE2 IE3 FD0 %s: feed does not throw, that source alone is unloaded, and a load heals', (_name, wire, patch) => {
    const e = sources({ '/units': wire(), '/others': listWire(unit('o'), unit('p')) })
    const o = item(e, 'o', '/others')
    const p = item(e, 'p', '/others')
    const err = thrown(() => feed(e, patch(), replace('/others/p/score', 5)))
    expect(err === undefined ? 'no error' : String(err)).toBe('no error')
    expect(states(e, '/units', '/others')).toEqual(['unloaded', 'present'])
    expect(item(e, 'o', '/others')).toBe(o)
    expect(item(e, 'p', '/others')).not.toBe(p)
    expect(item(e, 'p', '/others').score).toBe(5)
    e.load('/units', abc())
    feed(e, remove('/units/a'))
    expect(ids(e)).toEqual(['b', 'c'])
  })
})

describe('under an item (FD3)', () => {
  it('FD3 AR2 a reorder at P/<slot> orders the keys of an item object', () => {
    const e = sources({ '/units': listWire({ $id: 'a', $added: [{ $key: 'x', value: 1 }, { $key: 'y', value: 2 }, { $key: 'z', value: 3 }] }) })
    feed(e, reorder('/units/a', ['z', 'x', 'y']))
    expect(e.sourceState('/units')).toBe('present')
    expect(item(e, 'a')).toEqual({ $id: 'a', $added: [{ $key: 'z', value: 3 }, { $key: 'x', value: 1 }, { $key: 'y', value: 2 }] })
  })

  it('FD3 a $set under an item: add by String(value) with after, remove, reorder', () => {
    const e = sources({ '/units': listWire({ $id: 'a', tags: { $set: [1, 2, 3] }, words: { $set: ['u'] } }) })
    feed(e, add('/units/a/tags/4', 4, '2'), add('/units/a/tags/0', 0, null), add('/units/a/words/v', 'v', 'u'))
    expect(item(e, 'a').tags).toEqual({ $set: [0, 1, 2, 4, 3] })
    expect(item(e, 'a').words).toEqual({ $set: ['u', 'v'] })
    feed(e, remove('/units/a/tags/1'), remove('/units/a/words/u'))
    expect(item(e, 'a').tags).toEqual({ $set: [0, 2, 4, 3] })
    expect(item(e, 'a').words).toEqual({ $set: ['v'] })
    feed(e, reorder('/units/a/tags', ['3', '0', '4', '2']))
    expect(item(e, 'a').tags).toEqual({ $set: [3, 0, 4, 2] })
    expect(e.sourceState('/units')).toBe('present')
  })

  it('FD3 a model field: remove leaves it null, and a node added into it fills it', () => {
    const e = units()
    feed(e, remove('/units/a/sub'))
    expect(item(e, 'a')).toEqual(unit('a', { sub: null }))
    feed(e, add('/units/a/sub', leaf('new', 5), null))
    expect(item(e, 'a').sub).toEqual(leaf('new', 5))
    expect(e.sourceState('/units')).toBe('present')
  })

  it('FD3 a model field: a node moved out of it leaves it null, and is placed into the empty field of another item', () => {
    const e = units()
    const moved = item(e, 'b').sub
    feed(e, remove('/units/a/sub'))
    feed(e, move('/units/b/sub', '/$limbo/s'), move('/$limbo/s', '/units/a/sub', null))
    expect(e.sourceState('/units')).toBe('present')
    expect(item(e, 'a').sub).toBe(moved)
    expect(item(e, 'b')).toEqual(unit('b', { sub: null }))
  })

  it('IE2 FD3 an add, or a move, into a model field that is not null is a route error: the source is unloaded', () => {
    for (const patches of [
      [add('/units/a/sub', leaf('new', 5), null)],
      [move('/units/b/sub', '/$limbo/s'), move('/$limbo/s', '/units/a/sub', null)],
    ]) {
      const e = units()
      feed(e, ...patches)
      expect([patches, e.sourceState('/units')]).toEqual([patches, 'unloaded'])
    }
  })

  it("IE2 keys: 'number' on a list source, by add or by move: the source is unloaded", () => {
    for (const patches of [
      [numberKeys(add('/units/d', unit('d'), 'a'))],
      [move('/units/a', '/$limbo/a'), numberKeys(move('/$limbo/a', '/units/a', 'c'))],
    ]) {
      const e = units()
      feed(e, ...patches)
      expect([patches, e.sourceState('/units')]).toEqual([patches, 'unloaded'])
    }
  })

  it("IE2 keys: 'number' under an item on something that is no map (a list, a set, an object): the source is unloaded", () => {
    for (const patches of [
      [numberKeys(add('/units/a/subs/1', leaf('1', 1), null))],
      [numberKeys(add('/units/a/tags/2', 2, null))],
      [numberKeys(add('/units/a/extra', 2, null))],
      [move('/units/a/subs/s1', '/$limbo/s1'), numberKeys(move('/$limbo/s1', '/units/a/subs/s1', null))],
    ]) {
      const e = sources({ '/units': listWire(unit('a', { subs: listWire(leaf('s1', 1)), tags: { $set: [1] } })) })
      feed(e, ...patches)
      expect([patches, e.sourceState('/units')]).toEqual([patches, 'unloaded'])
    }
  })
})

describe('a reorder of a collection that is not there', () => {
  it('IE1 IE2 a reorder at the path of an absent source leaves it unloaded', () => {
    const loaded = sources({ '/units': null })
    feed(loaded, reorder('/units', []))
    expect(loaded.sourceState('/units')).toBe('unloaded')
    const removed = units()
    feed(removed, remove('/units'), reorder('/units', ['a']))
    expect(removed.sourceState('/units')).toBe('unloaded')
  })

  it('IE1 FD5 a reorder at the path of a source set aside leaves it unloaded, not absent', () => {
    const e = units()
    feed(e, move('/units', '/$limbo/u'), reorder('/units', ['c', 'b', 'a']))
    expect([e.sourceState('/units'), copy(e)]).toEqual(['unloaded', undefined])
  })
})

describe('a source inside an item of another source', () => {
  const G = '/groups'
  const U = '/groups/g1/units'
  const group = (id: string, ...values: any[]): any => ({ $id: id, units: listWire(...values) })
  const start = (): any => listWire(group('g1', unit('a'), unit('b'), unit('c')), group('g2', unit('x')))

  /** An engine that reads both paths, in the order given. */
  function reading(paths: string[]): Engine {
    const e = createEngine({ resolve: p => { throw new Error(`resolve ${p}`) } })
    for (const path of paths) e.define(path, COUNT, sink)
    for (const path of paths) e.load(path, path === G ? start() : start().$list[0].value.units)
    return e
  }
  /** Both copies equal a fresh load of the document `expected`. */
  function expectLoaded(e: Engine, expected: any): void {
    const fresh = sources({ [G]: copyWire(expected), [U]: copyWire(expected.$list.find((c: any) => c.$id === 'g1').value.units) })
    expect(states(e, G, U)).toEqual(['present', 'present'])
    expect(copy(e, G)).toEqual(copy(fresh, G))
    expect(copy(e, U)).toEqual(copy(fresh, U))
  }

  it.each([['outer first', [G, U]], ['inner first', [U, G]]])(
    'FD2 FD3 SR1 /groups and /groups/g1/units, %s: both copies stay right under one batch touching both',
    (_name, paths) => {
      const e = reading(paths as string[])
      feed(
        e,
        replace(`${U}/a/score`, 5),
        add(`${U}/d`, unit('d'), 'a'),
        remove(`${U}/c`),
        move(`${U}/b`, '/$limbo/b'), move('/$limbo/b', `${U}/b`, null),
        move('/groups/g2/units/x', '/$limbo/x'), move('/$limbo/x', `${U}/x`, 'd'),
        move(`${U}/d`, '/$limbo/d'), move('/$limbo/d', '/groups/g2/units/d', null),
        replace(`${U}/x/sub/n`, 4),
      )
      expectLoaded(e, listWire(
        group('g1', unit('b'), unit('a', { score: 5 }), unit('x', { sub: { $id: 'x-sub', n: 4 } })),
        group('g2', unit('d')),
      ))
    },
  )

  it.each([['outer first', [G, U]], ['inner first', [U, G]]])(
    'FD5 FD3 /groups and /groups/g1/units, %s: the group moves in its list and its units change in the same batch',
    (_name, paths) => {
      const e = reading(paths as string[])
      feed(
        e,
        replace(`${U}/a/score`, 5),
        move('/groups/g1', '/$limbo/g1'), move('/$limbo/g1', '/groups/g1', 'g2'),
        remove(`${U}/b`),
      )
      expectLoaded(e, listWire(group('g2', unit('x')), group('g1', unit('a', { score: 5 }), unit('c'))))
    },
  )
})
