/**
 * Tests of the reference applier, on batches written by hand (they do not depend on the core).
 * The seven emission cases below are the difficult ones of the plan's emission rule: detach deepest first,
 * attach shallowest first, then values; nothing for what is born and dies in the same step.
 */
import {
  applyPatches, escapeSegment, fingerprint, fullPrint, parsePointer, Patch, PatchError, pointer, toUserSnapshot, unescapeSegment,
} from './applier'

// ---- builders of wire forms -----------------------------------------------------------------------
const list = (items: any[]): any => ({ $list: items.map(i => ({ $id: i.$id, value: i })) })
const item = (id: string, n: number, kids: any[] = [], ref: any = null): any => ({ $id: id, n, ref, kids: list(kids) })
const root = (parts: { a?: any[]; b?: any[]; opt?: any; dict?: any[]; tags?: any[] } = {}): any => ({
  $id: 'r',
  a: list(parts.a || []),
  b: list(parts.b || []),
  opt: parts.opt === undefined ? null : parts.opt,
  dict: { $map: parts.dict || [] },
  tags: { $set: parts.tags || [] },
})
const ids = (wire: any, field: string): string[] => wire[field].$list.map((c: any) => c.$id)

describe('pointers', () => {
  it('escapes and unescapes segments', () => {
    expect(escapeSegment('a/b~c')).toBe('a~1b~0c')
    expect(unescapeSegment('a~1b~0c')).toBe('a/b~c')
    expect(pointer('a', 'b/c')).toBe('/a/b~1c')
    expect(parsePointer('/a/b~1c')).toEqual(['a', 'b/c'])
    expect(parsePointer('')).toEqual([])
  })
})

describe('the six (plus one) hard cases of the emission rule', () => {
  const x = (k: any[] = []): any[] => [item('x1', 1, k), item('x2', 2), item('x3', 3)]

  it('1. swap of two list elements goes through the limbo, deepest detach first, left to right attach', () => {
    const s0 = root({ a: x() })
    const patches: Patch[] = [
      { op: 'move', from: '/a/x1', path: '/$limbo/0' },
      { op: 'move', from: '/a/x3', path: '/$limbo/1' },
      { op: 'move', from: '/$limbo/1', path: '/a/x3', after: null },
      { op: 'move', from: '/$limbo/0', path: '/a/x1', after: 'x2' },
    ]
    const s1 = applyPatches(s0, patches)
    expect(ids(s1, 'a')).toEqual(['x3', 'x2', 'x1'])
    expect(s1.a.$list[0].value).toEqual(s0.a.$list[2].value) // same node, content untouched
  })

  it('2. a node moved to another list and edited: the value patch uses the final path', () => {
    const s0 = root({ a: x(), b: [item('y1', 1)] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x2', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/b/x2', after: 'y1' },
      { op: 'replace', path: '/b/x2/n', value: 20 },
    ])
    expect(ids(s1, 'a')).toEqual(['x1', 'x3'])
    expect(ids(s1, 'b')).toEqual(['y1', 'x2'])
    expect(s1.b.$list[1].value.n).toBe(20)
  })

  it('3. a child leaves its parent, then the parent is removed: child detached first, then the parent', () => {
    const s0 = root({ a: x([item('k1', 5)]), b: [item('y1', 1)] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x1/kids/k1', path: '/$limbo/0' },
      { op: 'remove', path: '/a/x1' },
      { op: 'move', from: '/$limbo/0', path: '/b/k1', after: 'y1' },
    ])
    expect(ids(s1, 'a')).toEqual(['x2', 'x3'])
    expect(ids(s1, 'b')).toEqual(['y1', 'k1'])
  })

  it('4. add then fill in one step: one add carrying the final state, nothing else; add then remove: nothing', () => {
    const s0 = root({ a: x() })
    const z1 = item('z1', 9, [item('z2', 4)])
    const s1 = applyPatches(s0, [{ op: 'add', path: '/a/z1', value: z1, after: 'x3' }])
    expect(ids(s1, 'a')).toEqual(['x1', 'x2', 'x3', 'z1'])
    expect(s1.a.$list[3].value.kids.$list[0].$id).toBe('z2')
    expect(applyPatches(s0, [])).toEqual(s0)
  })

  it('5. a node and its descendant both move: descendant leaves first, ancestor placed first', () => {
    const s0 = root({ a: x([item('k1', 5)]), b: [item('y1', 1)] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x1/kids/k1', path: '/$limbo/0' },
      { op: 'move', from: '/a/x1', path: '/$limbo/1' },
      { op: 'move', from: '/$limbo/1', path: '/opt' },
      { op: 'move', from: '/$limbo/0', path: '/b/k1', after: 'y1' },
    ])
    expect(s1.opt.$id).toBe('x1')
    expect(s1.opt.kids.$list).toEqual([])
    expect(ids(s1, 'b')).toEqual(['y1', 'k1'])
  })

  it('6. references: a moved target emits nothing for its referrers; nullify is a replace after the removal; a born target comes first', () => {
    const s0 = root({ a: x(), b: [item('y1', 1, [], { $ref: 'x2' })] })
    // (a) the target moves, the reference is untouched
    const moved = applyPatches(s0, [
      { op: 'move', from: '/a/x2', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/b/x2', after: 'y1' },
    ])
    expect(moved.b.$list[0].value.ref).toEqual({ $ref: 'x2' })
    // (b) nullify: the target is removed, the reference becomes null with a replace
    const nullified = applyPatches(s0, [
      { op: 'remove', path: '/a/x2' },
      { op: 'replace', path: '/b/y1/ref', value: null },
    ])
    expect(nullified.b.$list[0].value.ref).toBeNull()
    expect(ids(nullified, 'a')).toEqual(['x1', 'x3'])
    // (c) a born target is added, then the reference is replaced
    const born = applyPatches(s0, [
      { op: 'add', path: '/a/z1', value: item('z1', 0), after: 'x3' },
      { op: 'replace', path: '/b/y1/ref', value: { $ref: 'z1' } },
    ])
    expect(born.b.$list[0].value.ref).toEqual({ $ref: 'z1' })
  })

  it('7. a node moves into a node that moves too: the container is placed first, then its new content', () => {
    const s0 = root({ a: x(), b: [item('y1', 1)] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x1', path: '/$limbo/0' },
      { op: 'move', from: '/a/x2', path: '/$limbo/1' },
      { op: 'move', from: '/$limbo/1', path: '/b/x2', after: 'y1' },
      { op: 'move', from: '/$limbo/0', path: '/b/x2/kids/x1', after: null },
    ])
    expect(ids(s1, 'a')).toEqual(['x3'])
    expect(s1.b.$list[1].value.kids.$list[0].$id).toBe('x1')
  })
})

describe('applier: operations', () => {
  it('does not mutate its input', () => {
    const s0 = root({ a: [item('x1', 1)] })
    const frozen = JSON.stringify(s0)
    applyPatches(s0, [{ op: 'replace', path: '/a/x1/n', value: 3 }])
    expect(JSON.stringify(s0)).toBe(frozen)
  })

  it('add into a list honours after (head and neighbour)', () => {
    const s0 = root({ a: [item('x1', 1), item('x2', 2)] })
    const s1 = applyPatches(s0, [
      { op: 'add', path: '/a/h', value: item('h', 0), after: null },
      { op: 'add', path: '/a/m', value: item('m', 0), after: 'x1' },
    ])
    expect(ids(s1, 'a')).toEqual(['h', 'x1', 'm', 'x2'])
  })

  it('replace sets a leaf, including the value of a primitive list element and of a map entry', () => {
    const s0 = root({ dict: [{ $key: 'k', value: 1 }] })
    s0.a = { $list: [{ $id: 'p1', value: 'a' }] }
    const s1 = applyPatches(s0, [
      { op: 'replace', path: '/a/p1', value: 'b' },
      { op: 'replace', path: '/dict/k', value: 2 },
    ])
    expect(s1.a.$list[0]).toEqual({ $id: 'p1', value: 'b' })
    expect(s1.dict.$map[0]).toEqual({ $key: 'k', value: 2 })
  })

  it('replaces markers as leaves: $opaque, $custom, $ref', () => {
    const s0 = root({ a: [item('x1', 1, [], { $ref: 'x1' })] })
    s0.o = { $opaque: 'Sock' }
    s0.c = { $custom: 'Counter', state: { n: 1 } }
    const s1 = applyPatches(s0, [
      { op: 'replace', path: '/o', value: { $opaque: 'Sock' } },
      { op: 'replace', path: '/c', value: { $custom: 'Counter', state: { n: 2 } } },
      { op: 'replace', path: '/a/x1/ref', value: null },
    ])
    expect(s1.c.state.n).toBe(2)
    expect(s1.a.$list[0].value.ref).toBeNull()
  })

  it('remove of a model field holding a node leaves null; add refills it', () => {
    const s0 = root({ opt: item('o1', 1) })
    const s1 = applyPatches(s0, [{ op: 'remove', path: '/opt' }])
    expect(s1.opt).toBeNull()
    const s2 = applyPatches(s0, [
      { op: 'remove', path: '/opt' },
      { op: 'add', path: '/opt', value: item('o2', 2) },
    ])
    expect(s2.opt.$id).toBe('o2')
  })

  it('handles map keys and set values with escaping and insertion order', () => {
    const s0 = root({ dict: [{ $key: 'k0', value: 1 }], tags: [1, 2] })
    const s1 = applyPatches(s0, [
      { op: 'add', path: '/dict/a~1b~0c', value: 7, after: 'k0' },
      { op: 'add', path: '/dict/first', value: 8, after: null },
      { op: 'add', path: '/tags/3', value: 3, after: '1' },
      { op: 'remove', path: '/tags/2' },
    ])
    expect(s1.dict.$map.map((c: any) => c.$key)).toEqual(['first', 'k0', 'a/b~c'])
    expect(s1.tags.$set).toEqual([1, 3])
  })

  it('moves a map entry to the end (delete and re-set)', () => {
    const s0 = root({ dict: [{ $key: 'k0', value: item('m0', 0) }, { $key: 'k1', value: item('m1', 1) }] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/dict/k0', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/dict/k0', after: 'k1' },
    ])
    expect(s1.dict.$map.map((c: any) => c.$key)).toEqual(['k1', 'k0'])
    expect(s1.dict.$map[1].value.$id).toBe('m0')
  })

  it('moves a node between a list and a map; the path decides the key, the node keeps its id', () => {
    const s0 = root({ a: [item('x1', 1)] })
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x1', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/dict/named', after: null },
    ])
    expect(s1.dict.$map[0].$key).toBe('named')
    expect(s1.dict.$map[0].value.$id).toBe('x1')
  })

  it('violations throw: the applier is strict', () => {
    const s0 = root({ a: [item('x1', 1), item('x2', 2)], opt: item('o', 0) })
    const bad = (patches: Patch[]): void => expect(() => applyPatches(s0, patches)).toThrow()
    bad([{ op: 'move', from: '/a/nope', path: '/$limbo/0' }]) // unknown source
    bad([{ op: 'move', from: '/a/x1', path: '/$limbo/0' }]) // limbo not empty at the end
    bad([{ op: 'move', from: '/$limbo/0', path: '/a/x1', after: null }]) // empty limbo slot
    bad([{ op: 'add', path: '/a/x1', value: item('x1', 1), after: null }]) // duplicate id
    bad([{ op: 'add', path: '/a/z', value: item('z', 1) }]) // after is mandatory in a list
    bad([{ op: 'add', path: '/a/z', value: item('z', 1), after: 'ghost' }]) // unknown neighbour
    bad([{ op: 'add', path: '/a/z', value: item('other', 1), after: null }]) // id differs from the path segment
    bad([{ op: 'add', path: '/opt', value: item('o2', 1) }]) // field not empty
    bad([{ op: 'replace', path: '/opt', value: null }]) // replace never applies to a node
    bad([{ op: 'replace', path: '/a/x1', value: item('x1', 9) }]) // nor to a list element that is a node
    bad([{ op: 'remove', path: '/a/x1/n' }]) // leaves use replace
    bad([{ op: 'replace', path: '/a/x1/ghost', value: 1 }]) // unknown field
    bad([{ op: 'replace', path: '/a/x1/$id', value: 'z' }]) // reserved key
    bad([{ op: 'move', from: '/a/x1', path: '/$limbo/0' }, { op: 'move', from: '/a/x2', path: '/$limbo/0' }]) // limbo slot reused
    bad([{ op: 'replace', path: '', value: 1 }]) // root
  })
})

describe('applier: replace on a model field (spec/API.md section 6, "Replacing a node"; choice 62)', () => {
  const s0 = root({ a: [item('x1', 1, [item('k1', 2)])], b: [item('y1', 1)], opt: item('o', 0, [item('ok', 1)]) })
  const bad = (patches: Patch[]): void => expect(() => applyPatches(s0, patches)).toThrow(PatchError)

  it('replaces the node a model field holds by the wire of another node: the old ids are gone, the new ones are in', () => {
    const s1 = applyPatches(s0, [{ op: 'replace', path: '/opt', value: item('o2', 5, [item('o2k', 6)]) }])
    expect(s1.opt.$id).toBe('o2')
    expect(s1.opt.kids.$list.map((c: any) => c.$id)).toEqual(['o2k'])
    expect(s0.opt.$id).toBe('o') // the input is not touched
    // a node moved out of the old one first stays alive where it went
    const s2 = applyPatches(s0, [
      { op: 'move', from: '/opt/kids/ok', path: '/$limbo/0' },
      { op: 'replace', path: '/opt', value: item('o2', 5) },
      { op: 'move', from: '/$limbo/0', path: '/b/ok', after: 'y1' },
    ])
    expect(ids(s2, 'b')).toEqual(['y1', 'ok'])
    expect(s2.opt.$id).toBe('o2')
  })

  it('refuses what is not a replacement of a node by a node, never skips it', () => {
    bad([{ op: 'replace', path: '/opt', value: null }]) // a node leaves a nullable field by remove
    bad([{ op: 'replace', path: '/opt', value: 5 }]) // a leaf in a node field
    bad([{ op: 'replace', path: '/a/x1', value: item('x1', 9) }]) // a list element
    bad([{ op: 'replace', path: '/dict', value: item('d', 1) }]) // a collection field
    bad([{ op: 'replace', path: '/a', value: list([]) }]) // a collection by a collection
    bad([{ op: 'replace', path: '/opt', value: { n: 1 } }]) // not a wire of a node (no $id)
    const empty = root()
    expect(() => applyPatches(empty, [{ op: 'replace', path: '/opt', value: item('o', 0) }])).toThrow(PatchError) // an empty field takes an add
    bad([{ op: 'replace', path: '/n', value: item('o2', 1) }]) // no such field
  })

  it('refuses an id that an instance alive at that point holds, the node replaced and its descendants included', () => {
    bad([{ op: 'replace', path: '/opt', value: item('o', 0) }]) // the node replaced
    bad([{ op: 'replace', path: '/opt', value: item('o2', 0, [item('ok', 1)]) }]) // one of its descendants
    bad([{ op: 'replace', path: '/opt', value: item('x1', 0) }]) // a node elsewhere
    bad([{ op: 'replace', path: '/opt', value: item('o2', 0, [item('k1', 1)]) }]) // a descendant of a node elsewhere
    bad([{ op: 'remove', path: '/b/y1' }, { op: 'replace', path: '/opt', value: item('y1', 0) }]) // an id never leaves and comes back in one batch
  })

  it('refuses a patch at or under the node it brought, and counts it as added for every later patch', () => {
    const brought: Patch = { op: 'replace', path: '/opt', value: item('o2', 5) }
    bad([brought, { op: 'replace', path: '/opt/n', value: 9 }])
    bad([brought, { op: 'replace', path: '/opt', value: item('o3', 1) }])
    bad([brought, { op: 'add', path: '/opt/kids/z', value: item('z', 1), after: null }])
    bad([{ op: 'replace', path: '/opt', value: item('o2', 5) }, { op: 'remove', path: '/opt' }])
  })
})

describe('applier: identity rules of a batch (a lost identity or a redundant patch is refused)', () => {
  const s0 = root({ a: [item('x1', 1, [item('k1', 2)]), item('x2', 2)], b: [item('y1', 1)], opt: item('o', 0) })
  const bad = (patches: Patch[]): void => expect(() => applyPatches(s0, patches)).toThrow()

  it('a node id removed then added again in the same batch is refused (it must be a move)', () => {
    bad([
      { op: 'remove', path: '/a/x2' },
      { op: 'add', path: '/b/x2', value: item('x2', 2), after: 'y1' },
    ])
    // an id nested in the added value counts too
    bad([
      { op: 'remove', path: '/a/x1/kids/k1' },
      { op: 'add', path: '/b/n1', value: item('n1', 0, [item('k1', 2)]), after: 'y1' },
    ])
    // the removed node may be an ancestor of the id that comes back
    bad([
      { op: 'remove', path: '/a/x1' },
      { op: 'add', path: '/b/k1', value: item('k1', 2), after: 'y1' },
    ])
  })

  it('the same move expressed as a move is accepted', () => {
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x2', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/b/x2', after: 'y1' },
    ])
    expect(ids(s1, 'b')).toEqual(['y1', 'x2'])
  })

  it('an id added then removed in the same batch is refused', () => {
    bad([
      { op: 'add', path: '/b/z1', value: item('z1', 0), after: 'y1' },
      { op: 'remove', path: '/b/z1' },
    ])
  })

  it('any patch at or under a node added by the same batch is refused (the add carries the final state)', () => {
    const z = item('z1', 0, [item('z2', 1)])
    const add: Patch = { op: 'add', path: '/b/z1', value: z, after: 'y1' }
    bad([add, { op: 'replace', path: '/b/z1/n', value: 5 }])
    bad([add, { op: 'add', path: '/b/z1/kids/z3', value: item('z3', 0), after: 'z2' }])
    bad([add, { op: 'remove', path: '/b/z1/kids/z2' }])
    bad([add, { op: 'move', from: '/b/z1/kids/z2', path: '/$limbo/0' }, { op: 'move', from: '/$limbo/0', path: '/b/z2', after: 'z1' }])
    // moving something OUT of a newborn node is as redundant as any other patch under it
    bad([{ op: 'move', from: '/a/x2', path: '/$limbo/0' }, add, { op: 'move', from: '/b/z1/kids/z2', path: '/$limbo/1' }, { op: 'move', from: '/$limbo/1', path: '/a/z2', after: 'x1' }])
  })

  it('a node waiting in the limbo may be placed under a node added by the same batch (the add holds no waiting node)', () => {
    const z = item('z1', 0, [item('z2', 1)])
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/a/x2', path: '/$limbo/0' },
      { op: 'add', path: '/b/z1', value: z, after: 'y1' },
      { op: 'move', from: '/$limbo/0', path: '/b/z1/kids/x2', after: 'z2' },
    ])
    expect(ids(s1, 'a')).toEqual(['x1'])
    expect(s1.b.$list[1].value.kids.$list.map((c: any) => c.$id)).toEqual(['z2', 'x2'])
  })

  it('what happens to the moved node afterwards is legitimate, what happens to its newborn host is still refused', () => {
    const z = item('z1', 0)
    const attach: Patch[] = [
      { op: 'move', from: '/a/x2', path: '/$limbo/0' },
      { op: 'add', path: '/b/z1', value: z, after: 'y1' },
      { op: 'move', from: '/$limbo/0', path: '/b/z1/kids/x2', after: null },
    ]
    const s1 = applyPatches(s0, [
      ...attach,
      { op: 'replace', path: '/b/z1/kids/x2/n', value: 9 }, // a value of the moved node (final path)
      { op: 'add', path: '/b/z1/kids/x2/kids/n1', value: item('n1', 0), after: null }, // a newborn under the moved node
    ])
    expect(s1.b.$list[1].value.kids.$list[0].value.n).toBe(9)
    expect(s1.b.$list[1].value.kids.$list[0].value.kids.$list.map((c: any) => c.$id)).toEqual(['n1'])
    const badUnder = (patches: Patch[]): void => expect(() => applyPatches(s0, patches)).toThrow(/added by the same batch/)
    // the host z1 itself stays closed
    badUnder([...attach, { op: 'replace', path: '/b/z1/n', value: 9 }])
    // a newborn under a newborn that sits under the moved node is carried by its own add: closed again
    badUnder([...attach, { op: 'add', path: '/b/z1/kids/x2/kids/n1', value: item('n1', 0), after: null }, { op: 'replace', path: '/b/z1/kids/x2/kids/n1/n', value: 3 }])
    // only a move out of the limbo may enter a newborn: any other move at or under the add is refused
    badUnder([
      { op: 'add', path: '/b/z1', value: z, after: 'y1' },
      { op: 'move', from: '/b/z1', path: '/a/z1', after: 'x1' },
    ])
  })

  it('a descendant of a moved node waits too: both leave the limbo under the newborn host, ancestor first', () => {
    const s = root({ a: [item('x1', 1, [item('k1', 2)])], b: [item('y1', 1)] })
    const s1 = applyPatches(s, [
      { op: 'move', from: '/a/x1/kids/k1', path: '/$limbo/0' },
      { op: 'move', from: '/a/x1', path: '/$limbo/1' },
      { op: 'add', path: '/b/z1', value: item('z1', 0), after: 'y1' },
      { op: 'move', from: '/$limbo/1', path: '/b/z1/kids/x1', after: null },
      { op: 'move', from: '/$limbo/0', path: '/b/z1/kids/x1/kids/k1', after: null },
    ])
    expect(ids(s1, 'a')).toEqual([])
    const x1 = s1.b.$list[1].value.kids.$list[0].value
    expect(x1.kids.$list.map((c: any) => c.$id)).toEqual(['k1'])
  })

  it('a patch next to an added node (a sibling, a prefix of the same text) is fine', () => {
    const s1 = applyPatches(s0, [
      { op: 'add', path: '/b/z', value: item('z', 0), after: 'y1' },
      { op: 'add', path: '/b/z1', value: item('z1', 0), after: 'z' },
      { op: 'replace', path: '/b/y1/n', value: 7 },
    ])
    expect(ids(s1, 'b')).toEqual(['y1', 'z', 'z1'])
  })
})

describe('applier: reorder (spec/API.md section 6, choice 52)', () => {
  const prim = (cells: Array<[string, any]>): any => ({ $list: cells.map(([id, value]) => ({ $id: id, value })) })
  const s0 = (): any => {
    const r = root({
      a: [item('x1', 1), item('x2', 2), item('x3', 3), item('x4', 4)],
      dict: [{ $key: 'k0', value: item('m0', 0) }, { $key: 'a/b', value: item('m1', 1) }, { $key: 'k2', value: item('m2', 2) }],
      tags: ['p', 'q', 'r'],
    })
    r.nums = prim([['c1', 30], ['c2', 10], ['c3', 20]])
    return r
  }
  const bad = (patches: Patch[]): void => expect(() => applyPatches(s0(), patches)).toThrow(PatchError)

  it('rearranges a list of nodes: entries untouched, order as given', () => {
    const s1 = applyPatches(s0(), [{ op: 'reorder', path: '/a', order: ['x3', 'x1', 'x4', 'x2'] }])
    expect(ids(s1, 'a')).toEqual(['x3', 'x1', 'x4', 'x2'])
    expect(s1.a.$list[1].value).toEqual(s0().a.$list[0].value)
  })

  it('rearranges a list of primitives by the id of the cell', () => {
    const s1 = applyPatches(s0(), [{ op: 'reorder', path: '/nums', order: ['c2', 'c3', 'c1'] }])
    expect(s1.nums.$list).toEqual([{ $id: 'c2', value: 10 }, { $id: 'c3', value: 20 }, { $id: 'c1', value: 30 }])
  })

  it('rearranges a map by key (the key is not escaped: "a/b") and keeps the values', () => {
    const s1 = applyPatches(s0(), [{ op: 'reorder', path: '/dict', order: ['k2', 'a/b', 'k0'] }])
    expect(s1.dict.$map.map((c: any) => c.$key)).toEqual(['k2', 'a/b', 'k0'])
    expect(s1.dict.$map.map((c: any) => c.value.$id)).toEqual(['m2', 'm1', 'm0'])
  })

  it('rearranges a set by String(value)', () => {
    const s1 = applyPatches(s0(), [{ op: 'reorder', path: '/tags', order: ['r', 'p', 'q'] }])
    expect(s1.tags.$set).toEqual(['r', 'p', 'q'])
    const nums = applyPatches({ $id: 'r', s: { $set: [3, 1, 2] } }, [{ op: 'reorder', path: '/s', order: ['2', '3', '1'] }])
    expect(nums.s.$set).toEqual([2, 3, 1])
  })

  it('reaches a collection nested under a list element, with an escaped path', () => {
    const s = root({ a: [item('x1', 1, [item('k1', 1), item('k2', 2), item('k3', 3)])] })
    const s1 = applyPatches(s, [{ op: 'reorder', path: '/a/x1/kids', order: ['k3', 'k2', 'k1'] }])
    expect(s1.a.$list[0].value.kids.$list.map((c: any) => c.$id)).toEqual(['k3', 'k2', 'k1'])
    const m = { $id: 'r', d: { $map: [{ $key: 'a/b', value: { $id: 'n', l: list([item('i1', 1), item('i2', 2)]) } }] } }
    const m1 = applyPatches(m, [{ op: 'reorder', path: '/d/a~1b/l', order: ['i2', 'i1'] }])
    expect(m1.d.$map[0].value.l.$list.map((c: any) => c.$id)).toEqual(['i2', 'i1'])
  })

  it('does not mutate its input', () => {
    const s = s0()
    const frozen = JSON.stringify(s)
    applyPatches(s, [{ op: 'reorder', path: '/a', order: ['x4', 'x3', 'x2', 'x1'] }])
    expect(JSON.stringify(s)).toBe(frozen)
  })

  it('checks neither the threshold nor that the order changes: the same order and a pair are accepted', () => {
    const same = applyPatches(s0(), [{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', 'x4'] }])
    expect(fingerprint(same)).toBe(fingerprint(s0()))
    const two = applyPatches(root({ a: [item('x1', 1), item('x2', 2)] }), [{ op: 'reorder', path: '/a', order: ['x2', 'x1'] }])
    expect(ids(two, 'a')).toEqual(['x2', 'x1'])
    applyPatches(root(), [{ op: 'reorder', path: '/a', order: [] }]) // an empty collection
  })

  it('refuses an order that is not exactly the keys present', () => {
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3'] }]) // missing key
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', 'x4', 'x5'] }]) // extra count
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', 'zz'] }]) // unknown key
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', 'x3'] }]) // a key twice
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', 'x3', 'x4'] }]) // a key twice, right count + 1
    bad([{ op: 'reorder', path: '/dict', order: ['k0', 'a~1b', 'k2'] }]) // escaped key: keys are not escaped
    bad([{ op: 'reorder', path: '/tags', order: ['p', 'q'] }])
    bad([{ op: 'reorder', path: '/nums', order: ['30', '10', '20'] }]) // values instead of cell ids
  })

  it('refuses an order that is not an array of strings', () => {
    bad([{ op: 'reorder', path: '/a', order: 'x1' as any }])
    bad([{ op: 'reorder', path: '/a', order: undefined as any }])
    bad([{ op: 'reorder', path: '/a', order: { 0: 'x1' } as any }])
    bad([{ op: 'reorder', path: '/tags', order: [1, 2, 3] as any }]) // numbers are not keys
    bad([{ op: 'reorder', path: '/a', order: ['x1', 'x2', 'x3', null] as any }])
  })

  it('refuses a path that is not a list, a map or a set', () => {
    bad([{ op: 'reorder', path: '', order: [] }]) // the root
    bad([{ op: 'reorder', path: '/opt', order: [] }]) // a null field
    bad([{ op: 'reorder', path: '/a/x1', order: [] }]) // a model
    bad([{ op: 'reorder', path: '/a/x1/n', order: [] }]) // a leaf
    bad([{ op: 'reorder', path: '/tags/p', order: [] }]) // an element of a set
    bad([{ op: 'reorder', path: '/nums/c1', order: [] }]) // a primitive cell
    bad([{ op: 'reorder', path: '/nowhere', order: [] }])
    bad([{ op: 'reorder', path: '/$limbo/0', order: [] }])
    bad([{ op: 'move', from: '/a/x1', path: '/$limbo/0' }, { op: 'reorder', path: '/$limbo/0', order: [] }, { op: 'move', from: '/$limbo/0', path: '/a/x1', after: null }])
  })

  it('refuses a reorder at or under a node added by the same batch', () => {
    const z = item('z1', 0, [item('z2', 1), item('z3', 2)])
    bad([{ op: 'add', path: '/a/z1', value: z, after: 'x4' }, { op: 'reorder', path: '/a/z1/kids', order: ['z3', 'z2'] }])
    const s = root({ a: [item('x1', 1), item('x2', 2)] })
    const withList = { op: 'add', path: '/dict/fresh', value: item('w1', 0, [item('w2', 0), item('w3', 0)]), after: null } as Patch
    expect(() => applyPatches(s, [withList, { op: 'reorder', path: '/dict/fresh/kids', order: ['w3', 'w2'] }])).toThrow(PatchError)
    // next to it is fine
    const ok = applyPatches(s, [withList, { op: 'reorder', path: '/a', order: ['x2', 'x1'] }])
    expect(ids(ok, 'a')).toEqual(['x2', 'x1'])
  })

  it('allows a reorder under a node placed from the limbo, even under a newborn host', () => {
    const s = root({ a: [item('x1', 1, [item('k1', 1), item('k2', 2)])], b: [item('y1', 1)] })
    const z = item('z1', 0)
    const s1 = applyPatches(s, [
      { op: 'move', from: '/a/x1', path: '/$limbo/0' },
      { op: 'add', path: '/b/z1', value: z, after: 'y1' },
      { op: 'move', from: '/$limbo/0', path: '/b/z1/kids/x1', after: null },
      { op: 'reorder', path: '/b/z1/kids/x1/kids', order: ['k2', 'k1'] },
    ])
    expect(s1.b.$list[1].value.kids.$list[0].value.kids.$list.map((c: any) => c.$id)).toEqual(['k2', 'k1'])
  })

  it('counts the keys at that point of the batch: after the removals and the additions that come first', () => {
    const s1 = applyPatches(s0(), [
      { op: 'remove', path: '/a/x2' },
      { op: 'add', path: '/a/x9', value: item('x9', 9), after: 'x4' },
      { op: 'reorder', path: '/a', order: ['x9', 'x4', 'x3', 'x1'] },
    ])
    expect(ids(s1, 'a')).toEqual(['x9', 'x4', 'x3', 'x1'])
    bad([{ op: 'remove', path: '/a/x2' }, { op: 'reorder', path: '/a', order: ['x4', 'x3', 'x2', 'x1'] }]) // x2 is gone
  })

  it('a later patch sees the new order (add after a neighbour, move)', () => {
    const s1 = applyPatches(s0(), [
      { op: 'reorder', path: '/a', order: ['x4', 'x3', 'x2', 'x1'] },
      { op: 'add', path: '/a/n', value: item('n', 0), after: 'x4' },
    ])
    expect(ids(s1, 'a')).toEqual(['x4', 'n', 'x3', 'x2', 'x1'])
  })

  it('an unknown op is still refused (never skipped)', () => {
    expect(() => applyPatches(s0(), [{ op: 'shuffle', path: '/a', order: [] } as any])).toThrow(PatchError)
  })
})

describe('toUserSnapshot', () => {
  it('drops ids and unwraps collections, keeps leaves and markers', () => {
    const wire = root({
      a: [item('x1', 1, [item('k1', 2)], { $ref: 'x1' })],
      dict: [{ $key: 'k', value: 4 }],
      tags: ['p', 'q'],
      opt: item('o', 0),
    })
    wire.cfg = { a: [1, 2] }
    wire.sock = { $opaque: 'Sock' }
    expect(toUserSnapshot(wire)).toEqual({
      a: [{ n: 1, ref: { $ref: 'x1' }, kids: [{ n: 2, ref: null, kids: [] }] }],
      b: [],
      opt: { n: 0, ref: null, kids: [] },
      dict: { k: 4 },
      tags: ['p', 'q'],
      cfg: { a: [1, 2] },
      sock: { $opaque: 'Sock' },
    })
  })
})

describe('fingerprint', () => {
  it('is independent of key order and sensitive to list order and ids', () => {
    const a = { $id: 'r', x: 1, y: { $list: [{ $id: '1', value: 1 }, { $id: '2', value: 2 }] } }
    const sameButKeys = { y: { $list: [{ value: 1, $id: '1' }, { value: 2, $id: '2' }] }, x: 1, $id: 'r' }
    const reordered = { $id: 'r', x: 1, y: { $list: [{ $id: '2', value: 2 }, { $id: '1', value: 1 }] } }
    const otherId = { $id: 'r', x: 1, y: { $list: [{ $id: '1', value: 1 }, { $id: '3', value: 2 }] } }
    expect(fingerprint(a)).toBe(fingerprint(sameButKeys))
    expect(fingerprint(a)).not.toBe(fingerprint(reordered))
    expect(fingerprint(a)).not.toBe(fingerprint(otherId))
  })

  it('ignores opaque markers (and only them): the marker name is out, a null stays null, other values count', () => {
    const base = { $id: 'r', sock: { $opaque: 'A' }, n: 1 }
    expect(fingerprint(base)).toBe(fingerprint({ $id: 'r', sock: { $opaque: 'B' }, n: 1 }))
    expect(fingerprint(base)).not.toBe(fingerprint({ $id: 'r', sock: null, n: 1 }))
    expect(fingerprint(base)).not.toBe(fingerprint({ $id: 'r', sock: { $opaque: 'A' }, n: 2 }))
    expect(fullPrint(base)).not.toBe(fullPrint({ $id: 'r', sock: { $opaque: 'B' }, n: 1 }))
  })
})

describe('applier: maps with number keys (spec/API.md choice 56)', () => {
  const numbered = (cells: Array<[string, string]>): any => ({
    $id: 'r',
    m: { $map: cells.map(([k, v]) => ({ $key: k, value: v })), $keys: 'number' },
    t: { $map: [] },
  })

  it('a map wire form with $keys keeps it, through add, remove, replace, move and reorder; the user snapshot ignores it', () => {
    const s0 = numbered([['1', 'a'], ['2.5', 'b']])
    const s1 = applyPatches(s0, [
      { op: 'add', path: '/m/-3', value: 'c', after: '2.5' },
      { op: 'replace', path: '/m/1', value: 'A' },
    ])
    expect(s1.m.$keys).toBe('number')
    expect(s1.m.$map.map((c: any) => c.$key)).toEqual(['1', '2.5', '-3'])
    const s2 = applyPatches(s1, [{ op: 'remove', path: '/m/2.5' }, { op: 'reorder', path: '/m', order: ['-3', '1'] }])
    expect(s2.m).toEqual({ $map: [{ $key: '-3', value: 'c' }, { $key: '1', value: 'A' }], $keys: 'number' })
    expect(toUserSnapshot(s2)).toEqual({ m: { 1: 'A', '-3': 'c' }, t: {} })
    expect('$keys' in toUserSnapshot(s2).m).toBe(false)
    expect(s0.m.$map).toHaveLength(2) // the input is not mutated
    const empty = applyPatches(numbered([]), [{ op: 'add', path: '/m/10', value: 'j', after: null }])
    expect(empty.m).toEqual({ $map: [{ $key: '10', value: 'j' }], $keys: 'number' })
    // the text map has no $keys and takes any text
    expect('$keys' in applyPatches(s0, [{ op: 'add', path: '/t/01', value: 'x', after: null }]).t).toBe(false)
  })

  it('a key of a number map that is not the canonical text of a finite number is refused: PatchError', () => {
    const s0 = numbered([['1', 'a'], ['2', 'b']])
    for (const bad of ['01', '1.0', '-0', 'NaN', 'abc', '', 'Infinity', '1e3', '+1', ' 1']) {
      expect(() => applyPatches(s0, [{ op: 'add', path: `/m/${bad}`, value: 'x', after: null }])).toThrow(PatchError)
    }
    expect(() => applyPatches(s0, [{ op: 'add', path: '/m/3', value: 'x', after: '01' }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'replace', path: '/m/01', value: 'x' }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'remove', path: '/m/01' }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'reorder', path: '/m', order: ['2', '01'] }])).toThrow(PatchError)
    // control: canonical texts, including an exponent that String(Number) writes
    const ok = applyPatches(s0, [
      { op: 'add', path: '/m/1e+21', value: 'x', after: '2' },
      { op: 'add', path: '/m/-1.5', value: 'y', after: null },
    ])
    expect(ok.m.$map.map((c: any) => c.$key)).toEqual(['-1.5', '1', '2', '1e+21'])
  })
})

describe('applier: the added keys of an object and the `keys` of an add (spec/API.md choice 57)', () => {
  // the wire form of observable() objects: a root list of objects, `$nullable`, `$added`
  const obj = (id: string, extra: any = {}): any => ({ $id: id, a: 1, ...extra })
  const state = (o: any): any => ({ $list: [{ $id: o.$id, value: o }] })
  const addedKeys = (wire: any): string[] => (wire.$list[0].value.$added || []).map((c: any) => c.$key)

  it('a segment that is not a member is looked up in $added (a leaf and a node)', () => {
    const s0 = state(obj('o', { $added: [{ $key: 'k', value: 'x' }, { $key: 'xs', value: { $list: [{ $id: 'c1', value: 1 }] } }] }))
    const s1 = applyPatches(s0, [
      { op: 'replace', path: '/o/k', value: 'y' },
      { op: 'add', path: '/o/xs/c2', value: 2, after: 'c1' },
    ])
    expect(s1.$list[0].value.$added).toEqual([{ $key: 'k', value: 'y' }, { $key: 'xs', value: { $list: [{ $id: 'c1', value: 1 }, { $id: 'c2', value: 2 }] } }])
    expect(() => applyPatches(s0, [{ op: 'replace', path: '/o/ghost', value: 1 }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'replace', path: '/o/$added', value: 1 }])).toThrow(PatchError)
  })

  it('add of an absent key: a leaf, after required, $added created when absent, order by after', () => {
    const s0 = state(obj('o'))
    const s1 = applyPatches(s0, [
      { op: 'add', path: '/o/k', value: 'x', after: null },
      { op: 'add', path: '/o/j', value: 2, after: 'k' },
      { op: 'add', path: '/o/i', value: true, after: null },
    ])
    expect(addedKeys(s1)).toEqual(['i', 'k', 'j'])
    expect('$added' in s0.$list[0].value).toBe(false) // the input is not mutated
    expect(() => applyPatches(s0, [{ op: 'add', path: '/o/k', value: 'x' }])).toThrow(PatchError) // after is required
    expect(() => applyPatches(s1, [{ op: 'add', path: '/o/k', value: 'z', after: null }])).toThrow(PatchError) // already there
    expect(() => applyPatches(s0, [{ op: 'add', path: '/o/a', value: 3, after: null }])).toThrow(PatchError) // a field, a leaf
    expect(() => applyPatches(s0, [{ op: 'add', path: '/o/k', value: 'x', after: 'ghost' }])).toThrow(PatchError)
  })

  it('add of an absent key: a node', () => {
    const s0 = state(obj('o'))
    const s1 = applyPatches(s0, [{ op: 'add', path: '/o/child', value: { $id: 'n', x: 1 }, after: null }])
    expect(s1.$list[0].value.$added).toEqual([{ $key: 'child', value: { $id: 'n', x: 1 } }])
    const s2 = applyPatches(s1, [{ op: 'replace', path: '/o/child/x', value: 2 }])
    expect(s2.$list[0].value.$added[0].value.x).toBe(2)
  })

  it('replace and remove of an added key; $added is deleted when it empties', () => {
    const s0 = state(obj('o', { $added: [{ $key: 'k', value: 1 }, { $key: 'j', value: 2 }] }))
    const s1 = applyPatches(s0, [{ op: 'replace', path: '/o/j', value: 3 }, { op: 'remove', path: '/o/k' }])
    expect(s1.$list[0].value.$added).toEqual([{ $key: 'j', value: 3 }])
    const s2 = applyPatches(s1, [{ op: 'remove', path: '/o/j' }])
    expect('$added' in s2.$list[0].value).toBe(false)
    expect(() => applyPatches(s2, [{ op: 'remove', path: '/o/j' }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'remove', path: '/o/a' }])).toThrow(PatchError) // a field that holds a leaf
  })

  it('move of an added key through the limbo', () => {
    const s0 = state(obj('o', { $added: [{ $key: 'k', value: 1 }, { $key: 'j', value: 2 }] }))
    const s1 = applyPatches(s0, [
      { op: 'move', from: '/o/k', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: '/o/k', after: 'j' },
    ])
    expect(addedKeys(s1)).toEqual(['j', 'k'])
    expect(s1.$list[0].value.$added[1].value).toBe(1)
  })

  it('reorder at the path of the object rearranges its added keys', () => {
    const s0 = state(obj('o', { $added: [{ $key: 'k', value: 1 }, { $key: 'j', value: 2 }, { $key: 'i', value: 3 }] }))
    const s1 = applyPatches(s0, [{ op: 'reorder', path: '/o', order: ['i', 'k', 'j'] }])
    expect(s1.$list[0].value.$added).toEqual([{ $key: 'i', value: 3 }, { $key: 'k', value: 1 }, { $key: 'j', value: 2 }])
    expect(() => applyPatches(s0, [{ op: 'reorder', path: '/o', order: ['i', 'k'] }])).toThrow(PatchError)
    expect(() => applyPatches(state(obj('p')), [{ op: 'reorder', path: '/p', order: [] }])).toThrow(PatchError) // no added keys
  })

  it("add with keys: 'number' puts $keys on a map that has neither element nor $keys, and fails otherwise", () => {
    const s0 = state(obj('o', { m: { $map: [] } }))
    const s1 = applyPatches(s0, [{ op: 'add', path: '/o/m/1', value: 'a', after: null, keys: 'number' }])
    expect(s1.$list[0].value.m).toEqual({ $map: [{ $key: '1', value: 'a' }], $keys: 'number' })
    expect(() => applyPatches(s1, [{ op: 'add', path: '/o/m/2', value: 'b', after: '1', keys: 'number' }])).toThrow(PatchError) // has an element
    const emptied = state(obj('o', { m: { $map: [], $keys: 'number' } }))
    expect(() => applyPatches(emptied, [{ op: 'add', path: '/o/m/2', value: 'b', after: null, keys: 'number' }])).toThrow(PatchError) // has $keys
    const withText = state(obj('o', { m: { $map: [{ $key: 'a', value: 'x' }] } }))
    expect(() => applyPatches(withText, [{ op: 'add', path: '/o/m/1', value: 'b', after: 'a', keys: 'number' }])).toThrow(PatchError)
    expect(() => applyPatches(s0, [{ op: 'add', path: '/o/k', value: 'b', after: null, keys: 'number' }])).toThrow(PatchError) // not into a map
    expect(() => applyPatches(s0, [{ op: 'add', path: '/o/m/01', value: 'b', after: null, keys: 'number' }])).toThrow(PatchError) // not canonical
  })

  it("move with keys: 'number' (choice 59) puts $keys on the empty map, and fails where an add with keys would", () => {
    const withKid = (m: any): any => state(obj('o', { m, kid: { $id: 'kid', x: 1 }, $nullable: [] }))
    const move = (path: string, after: string | null, keys: any = 'number'): any[] => [
      { op: 'move', from: '/o/kid', path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path, after, keys },
    ]
    const s0 = withKid({ $map: [] })
    const s1 = applyPatches(s0, move('/o/m/1', null) as any)
    expect(s1.$list[0].value.m).toEqual({ $map: [{ $key: '1', value: { $id: 'kid', x: 1 } }], $keys: 'number' })
    // the same refusals as for an add
    const typed = withKid({ $map: [{ $key: '1', value: { $id: 'z', x: 0 } }], $keys: 'number' })
    expect(() => applyPatches(typed, move('/o/m/2', '1') as any)).toThrow(PatchError) // has an element and a kind
    expect(() => applyPatches(withKid({ $map: [] }), move('/o/m/01', null) as any)).toThrow(PatchError) // not canonical
    expect(() => applyPatches(withKid({ $map: [] }), move('/o/other', null) as any)).toThrow(PatchError) // not into a map
    expect(() => applyPatches(withKid({ $list: [] }), move('/o/m/1', null) as any)).toThrow(PatchError) // a list
  })

  it('toUserSnapshot drops $nullable and gives the added keys as members after the fields', () => {
    const s = state(obj('o', { v: null, $nullable: ['v'], $added: [{ $key: 'k', value: 'x' }, { $key: 'xs', value: { $list: [{ $id: 'c', value: 1 }] } }] }))
    const snap = toUserSnapshot(s)
    expect(snap).toEqual([{ a: 1, v: null, k: 'x', xs: [1] }])
    expect(Object.keys(snap[0])).toEqual(['a', 'v', 'k', 'xs'])
  })
})
