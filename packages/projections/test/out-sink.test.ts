/**
 * The sink, what each call writes (spec/VIEWS.md, part "Output", lot L3b: SK1, SK3, SK7, SK8, SK12 to SK16, and the
 * errors of a sink call, SK25; rulings P3, P7 and P9 to P11). A real free container; the sink is called by hand. The
 * batch that `commit` answers is read for what each call writes.
 */
import { CrafterDate, idOf } from '@warfog/crafter'
import {
  add, ids, idsAt, mv, nodeAt, num, order, outputError, rep, replicaOf, rid, rm, rowNode, rowPath, setup, snapAt, st, thrownBy,
} from './out-rig'
import type { Rig } from './out-rig'

const L = '/open'
const R = (key: string): string => rowPath(L, key)
const id = (key: string): string => rid(L, key)
/** The wire of a row `{ n }` born with the id of `key`. */
const wire = (key: string, n: number): any => ({ $id: id(key), $added: [{ $key: 'n', value: n }] })
const LIMBO = /^\/\$limbo\/[^/]+$/

/** A sink at `/open` that holds `t1` to `t3`, landed. */
const three = (input: any = {}) => {
  const r = setup(input)
  const sink = r.output.sink(L)
  sink.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }], ['t3', { n: 3 }]))
  r.output.commit()
  return { r, sink }
}
const patchesOf = (r: Rig): any[] => {
  const batch = r.output.commit()
  return batch === null ? [] : batch.patches
}

// ---- SK1, SK3 -------------------------------------------------------------------------------------------------------

describe('SK1: one output per container, one sink per place', () => {
  it('SK1 attaching and making a sink writes nothing and reads nothing', () => {
    const r = setup({ title: 'a' })
    const sink = r.output.sink(L)
    expect([r.c.batchId, r.batches.length, r.output.pending]).toEqual([0, 0, 0])
    expect(r.counts).toEqual({ hydrations: 0, applyBatch: 0, reconcile: 0 })
    expect([sink.place, sink.state, sink.family]).toEqual([L, 'unanchored', null])
    expect(r.c.getSnapshot()).toEqual({ title: 'a' })
  })

  it('SK1 refused, kind place: the root, what is no pointer, a key that a free object cannot take', () => {
    const r = setup()
    for (const place of ['', 'open', 'a/b', '/a~2b', '/a~', '/$x', '/a/$x', '/$id', '/__proto__', '/constructor', '/a/toString']) {
      const e = outputError(() => r.output.sink(place))
      expect([place, e.kind]).toEqual([place, 'place'])
    }
  })

  it('SK1 refused, kind place: a place equal to, under or above the place of a sink that is not detached', () => {
    const r = setup()
    r.output.sink('/a/b')
    for (const place of ['/a/b', '/a/b/c', '/a']) {
      expect([place, outputError(() => r.output.sink(place)).kind]).toEqual([place, 'place'])
    }
  })

  it('SK1 a place beside another, or that only begins with the same letters, is taken', () => {
    const r = setup()
    r.output.sink('/a/b')
    for (const place of ['/a/c', '/a/bb', '/ab', '/a~1b']) expect(thrownBy(() => r.output.sink(place))).toBeUndefined()
  })

  it('SK1 the place `/` is the key `\'\'` of the root', () => {
    // ruling P15
    const r = setup()
    const sink = r.output.sink('/')
    expect(outputError(() => r.output.sink('/')).kind).toBe('place')
    expect(thrownBy(() => r.output.sink('/a'))).toBeUndefined()
    sink.assign(1)
    r.output.commit()
    expect(r.c.getSnapshot()).toEqual({ '': 1 })
  })

  it('SK1 the place `/` is the key `\'\'` of the root, and `/a/` the key `\'\'` under a parent', () => {
    const r = setup({ a: {} })
    r.output.sink('/a/').assign(1)
    r.output.commit()
    expect(r.c.getSnapshot()).toEqual({ a: { '': 1 } })
  })

  it('SK1 the segments of a place are keys, escaped as in RFC 6901', () => {
    const r = setup()
    r.output.sink('/a~1b').assign(1)
    r.output.commit()
    expect(r.c.getSnapshot()).toEqual({ 'a/b': 1 })
  })
})

describe('SK3: what stands at a place', () => {
  it('SK3 until the first batch of the sink lands the place is the owner\'s', () => {
    const r = setup({ open: 'mine' })
    r.output.sink(L).assign(st(['t1', { n: 1 }]))
    expect(r.c.getSnapshot()).toEqual({ open: 'mine' })
  })

  it('SK3 a $list state is a List of the rows in order, and the family is list', () => {
    const { r, sink } = three()
    expect(sink.family).toBe('list')
    expect(nodeAt(r, L).length).toBe(3)
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
    expect(idsAt(r, L)).toEqual(ids(L, 't1', 't2', 't3'))
  })

  it('SK3 SK15 a number is that number at the key, and the family is number', () => {
    const r = setup()
    const sink = r.output.sink('/n')
    sink.assign(4)
    r.output.commit()
    expect([sink.family, r.c.root.n]).toEqual(['number', 4])
  })
})

// ---- SK12 -----------------------------------------------------------------------------------------------------------

describe('SK12: assign, by what stands at the place', () => {
  it('SK12 on nothing: one add of the whole list, after the last key of the parent', () => {
    const r = setup({ title: 'a', other: 1 })
    r.output.sink(L).assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
    expect(patchesOf(r)).toEqual([{
      op: 'add', path: L, after: 'other',
      value: { $list: [{ $id: id('t1'), value: wire('t1', 1) }, { $id: id('t2'), value: wire('t2', 2) }] },
    }])
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }])
    expect(idOf(nodeAt(r, L).at(1))).toBe(id('t2'))
  })

  it('SK12 on nothing: after is null when the parent has no key, and an empty state is an empty list', () => {
    const r = setup()
    r.output.sink(L).assign(st())
    expect(patchesOf(r)).toEqual([{ op: 'add', path: L, value: { $list: [] }, after: null }])
    expect(r.c.getSnapshot()).toEqual({ open: [] })
  })

  it('SK12 on nothing: a number is added', () => {
    const r = setup({ title: 'a' })
    r.output.sink('/n').assign(7)
    expect(patchesOf(r)).toEqual([{ op: 'add', path: '/n', value: 7, after: 'title' }])
    expect(r.c.root.n).toBe(7)
  })

  it('SK12 SK1 under a parent that is an object, the key is added to it', () => {
    const r = setup({ a: { x: 1 } })
    r.output.sink('/a/open').assign(st(['t1', { n: 1 }]))
    const patches = patchesOf(r)
    expect(patches).toMatchObject([{ op: 'add', path: '/a/open', after: 'x' }])
    expect(r.c.getSnapshot()).toEqual({ a: { x: 1, open: [{ n: 1 }] } })
  })

  it('SK12 on what the owner\'s entry gave (a leaf, null, an object, an empty list): remove then add, the rank kept', () => {
    for (const given of ['leaf', null, { k: 1 }, []]) {
      const r = setup({ a: 1, open: given, z: 2 })
      r.output.sink(L).assign(st(['t1', { n: 1 }]))
      const patches = patchesOf(r)
      expect([given, patches.map(p => [p.op, p.path])]).toEqual([given, [['remove', L], ['add', L]]])
      expect([given, patches[1].after]).toEqual([given, 'a'])
      expect([given, snapAt(r, L)]).toEqual([given, [{ n: 1 }]])
    }
  })

  it('SK12 a number on a number is one replace when it differs, and nothing when it does not', () => {
    const r = setup({ n: 3 })
    const sink = r.output.sink('/n')
    sink.assign(3)
    expect([r.output.pending, r.output.commit()]).toEqual([0, null])
    sink.assign(4)
    expect(patchesOf(r)).toEqual([{ op: 'replace', path: '/n', value: 4 }])
    expect(r.c.root.n).toBe(4)
  })

  it('SK12 SK4 the family changes: a number, then a list, then a number', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(1)
    r.output.commit()
    sink.assign(st(['t1', { n: 1 }]))
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual([['remove', L], ['add', L]])
    expect([sink.family, snapAt(r, L)]).toEqual(['list', [{ n: 1 }]])
    sink.assign(2)
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual([['remove', L], ['add', L]])
    expect([sink.family, snapAt(r, L)]).toEqual(['number', 2])
  })
})

describe('SK12: the rulings on the review of L3b', () => {
  const malformed: Array<[string, unknown]> = [
    ['null', null],
    ['a string', 'x'],
    ['an object with no $list', {}],
    ['a $list that is no array', { $list: {} }],
    ['a null entry', { $list: [null] }],
    ['a leaf entry', { $list: [5] }],
    ['an entry with no $id', { $list: [{ value: { n: 1 } }] }],
    ['an $id that is a number', { $list: [{ $id: 7, value: { n: 1 } }] }],
    ['the same $id twice', { $list: [{ $id: 'a', value: { n: 1 } }, { $id: 'a', value: { n: 2 } }] }],
  ]

  // ruling P22
  it.each(malformed)('SK12 a state that has not the form of OUT1 is protocol, and stages nothing: %s, on a new sink', (_name, state) => {
    const r = setup()
    const sink = r.output.sink(L)
    const e = outputError(() => sink.assign(state as any))
    expect([e.kind, e.place, r.output.pending, sink.state, r.counts.hydrations]).toEqual(['protocol', L, 0, 'unanchored', 0])
  })

  it.each(malformed)('SK12 a state that has not the form of OUT1 is protocol, and stages nothing: %s, on an anchored sink', (_name, state) => {
    const { r, sink } = three()
    sink.patch([rm('t1')])
    const pending = r.output.pending
    const e = outputError(() => sink.assign(state as any))
    expect([e.kind, e.place, r.output.pending]).toEqual(['protocol', L, pending])
    r.output.commit()
    sink.assign(st(['t2', { n: 2 }], ['t3', { n: 3 }]))
    expect([r.output.pending, snapAt(r, L)]).toEqual([0, [{ n: 2 }, { n: 3 }]])
  })

  // ruling P21
  it.each([['the owner let the key go', false], ['the key is still there', true]] as Array<[string, boolean]>)(
    'SK12 SK7 a place written whole from the mirror names a key that its parent still holds: %s',
    (_name, kept) => {
      const r = setup({ a: 1 })
      const sink = r.output.sink(L)
      sink.assign(st(['s', 'x']))
      r.output.commit()
      r.owner.reconcile(kept ? { a: 1, open: sink.carried() } : { open: sink.carried() })
      const hydrations = r.counts.hydrations
      sink.patch([rm('s'), add('t1', { n: 1 }, null)])
      const batch = r.output.commit()!
      expect(batch.patches.map((p: any) => [p.op, p.path])).toEqual([['remove', L], ['add', L]])
      expect((batch.patches[1] as any).after).toBe(kept ? 'a' : null)
      expect(r.counts.hydrations).toBe(hydrations)
      expect(snapAt(r, L)).toEqual([{ n: 1 }])
    },
  )

  // ruling P23
  it('SK12 two places added under one parent in one flush both land', () => {
    const r = setup({ title: 'x' })
    const replica = replicaOf(r)
    r.output.sink('/open').assign(st(['t1', { n: 1 }]))
    r.output.sink('/all').assign(st(['t2', { n: 2 }]))
    r.output.commit()
    const snapshot: any = r.c.getSnapshot()
    expect(Object.keys(snapshot).sort()).toEqual(['all', 'open', 'title'])
    expect(snapshot).toEqual({ title: 'x', open: [{ n: 1 }], all: [{ n: 2 }] })
    replica.check()
  })
})

// ---- SK13 -----------------------------------------------------------------------------------------------------------

describe('SK13: the difference by key', () => {
  it('SK13 leavers, arrivals and changed rows are written, a row that is the same is not', () => {
    const { r, sink } = three()
    sink.assign(st(['t2', { n: 2 }], ['t3', { n: 30 }], ['t4', { n: 4 }]))
    expect(patchesOf(r)).toEqual([
      { op: 'remove', path: R('t1') },
      { op: 'replace', path: R('t3') + '/n', value: 30 },
      { op: 'add', path: R('t4'), value: wire('t4', 4), after: id('t3') },
    ])
    expect(snapAt(r, L)).toEqual([{ n: 2 }, { n: 30 }, { n: 4 }])
  })

  it('SK13 an arrival at the head is added after null', () => {
    const { r, sink } = three()
    sink.assign(st(['t0', { n: 0 }], ['t1', { n: 1 }], ['t2', { n: 2 }], ['t3', { n: 3 }]))
    expect(patchesOf(r)).toEqual([{ op: 'add', path: R('t0'), value: wire('t0', 0), after: null }])
  })

  it('SK13 one reorder when the rows that stay changed relative order, with the id of every entry', () => {
    const { r, sink } = three()
    sink.assign(st(['t3', { n: 3 }], ['t1', { n: 1 }], ['t2', { n: 2 }]))
    expect(patchesOf(r)).toEqual([{ op: 'reorder', path: L, order: ids(L, 't3', 't1', 't2') }])
    expect(idsAt(r, L)).toEqual(ids(L, 't3', 't1', 't2'))
  })

  it('SK13 the reorder is last, after the adds, whose after is a row present at that point', () => {
    const { r, sink } = three()
    sink.assign(st(['t3', { n: 3 }], ['t1', { n: 1 }], ['t4', { n: 4 }], ['t2', { n: 2 }]))
    expect(patchesOf(r)).toEqual([
      { op: 'add', path: R('t4'), value: wire('t4', 4), after: id('t1') },
      { op: 'reorder', path: L, order: ids(L, 't3', 't1', 't4', 't2') },
    ])
    expect(idsAt(r, L)).toEqual(ids(L, 't3', 't1', 't4', 't2'))
  })

  it('SK13 SK16 an equal state makes no batch', () => {
    const { r, sink } = three()
    const number = r.c.batchId
    sink.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }], ['t3', { n: 3 }]))
    expect([r.output.pending, r.output.commit(), r.c.batchId]).toEqual([0, null, number])
  })
})

// ---- SK14 -----------------------------------------------------------------------------------------------------------

describe('SK14: each patch of the engine', () => {
  it('SK14 an add at the head, in the middle and at the end', () => {
    for (const [after, position] of [[null, 0], ['t1', 1], ['t3', 3]] as Array<[string | null, number]>) {
      const { r, sink } = three()
      sink.patch([add('t4', { n: 4 }, after)])
      expect(patchesOf(r)).toEqual([{ op: 'add', path: R('t4'), value: wire('t4', 4), after: after === null ? null : id(after) }])
      expect(idOf(nodeAt(r, L).at(position))).toBe(id('t4'))
    }
  })

  it('SK14 a remove', () => {
    const { r, sink } = three()
    sink.patch([rm('t2')])
    expect(patchesOf(r)).toEqual([{ op: 'remove', path: R('t2') }])
    expect(idsAt(r, L)).toEqual(ids(L, 't1', 't3'))
  })

  it('SK14 SK4 a replaced object row is written under the row, never at it', () => {
    const { r, sink } = three()
    sink.patch([rep('t2', { n: 2, s: 'x' })])
    expect(patchesOf(r)).toEqual([{ op: 'add', path: R('t2') + '/s', value: 'x', after: 'n' }])
    sink.patch([rep('t2', { n: 20, s: 'x' })])
    expect(patchesOf(r)).toEqual([{ op: 'replace', path: R('t2') + '/n', value: 20 }])
    expect(snapAt(r, L)[1]).toEqual({ n: 20, s: 'x' })
  })

  it('SK14 a replaced leaf row is one replace at the row, and nothing for the same value', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x'], ['b', 'y']))
    r.output.commit()
    sink.patch([rep('b', 'y')])
    expect([r.output.pending, r.output.commit()]).toEqual([0, null])
    sink.patch([rep('b', 'z')])
    expect(patchesOf(r)).toEqual([{ op: 'replace', path: R('b'), value: 'z' }])
    expect(snapAt(r, L)).toEqual(['x', 'z'])
  })

  it('SK14 a move goes through the limbo, each move by its own slot', () => {
    const { r, sink } = three()
    sink.patch([mv('t3', null), mv('t1', 't2')])
    const patches = patchesOf(r)
    expect(patches).toEqual([
      { op: 'move', from: R('t3'), path: expect.stringMatching(LIMBO) },
      { op: 'move', from: expect.stringMatching(LIMBO), path: R('t3'), after: null },
      { op: 'move', from: R('t1'), path: expect.stringMatching(LIMBO) },
      { op: 'move', from: expect.stringMatching(LIMBO), path: R('t1'), after: id('t2') },
    ])
    expect([patches[1].from, patches[3].from]).toEqual([patches[0].path, patches[2].path])
    expect(patches[0].path).not.toBe(patches[2].path)
    expect(idsAt(r, L)).toEqual(ids(L, 't3', 't2', 't1'))
  })

  it('SK14 a reorder', () => {
    const { r, sink } = three()
    sink.patch([order('t2', 't3', 't1')])
    expect(patchesOf(r)).toEqual([{ op: 'reorder', path: L, order: ids(L, 't2', 't3', 't1') }])
    expect(idsAt(r, L)).toEqual(ids(L, 't2', 't3', 't1'))
  })

  it('SK14 SK15 the replace of a number', () => {
    const r = setup()
    const sink = r.output.sink('/n')
    sink.assign(1)
    r.output.commit()
    sink.patch([num(2)])
    expect(patchesOf(r)).toEqual([{ op: 'replace', path: '/n', value: 2 }])
    expect(r.c.root.n).toBe(2)
  })

  it('SK14 a move and a replace of one row in one call are both written, in the engine\'s order', () => {
    const { r, sink } = three()
    sink.patch([mv('t1', 't3'), rep('t1', { n: 10 })])
    expect(patchesOf(r).map(p => p.op)).toEqual(['move', 'move', 'replace'])
    expect(idsAt(r, L)).toEqual(ids(L, 't2', 't3', 't1'))
    expect(snapAt(r, L)[2]).toEqual({ n: 10 })
  })

  it('SK14 a reorder with arrivals in one call is written last, as it came', () => {
    const { r, sink } = three()
    sink.patch([add('t4', { n: 4 }, 't3'), order('t4', 't3', 't2', 't1')])
    expect(patchesOf(r).map(p => p.op)).toEqual(['add', 'reorder'])
    expect(idsAt(r, L)).toEqual(ids(L, 't4', 't3', 't2', 't1'))
  })

  it('SK14 SK9 a key that holds / and ~ is read back from its segment', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st())
    sink.patch([add('a/b~c', { n: 1 }, null)])
    r.output.commit()
    expect(idsAt(r, L)).toEqual(['/open/a~1b~0c'])
    sink.patch([rep('a/b~c', { n: 2 })])
    expect(patchesOf(r)).toEqual([{ op: 'replace', path: '/open/~1open~1a~01b~00c/n', value: 2 }])
  })

  it('SK14 a patch on a sink that is unanchored is refused, and stages nothing', () => {
    const r = setup()
    const sink = r.output.sink(L)
    const e = outputError(() => sink.patch([add('t1', { n: 1 }, null)]))
    expect([e.kind, e.place, r.output.pending, sink.state]).toEqual(['unanchored', L, 0, 'unanchored'])
  })

  const refusals: Array<[string, any[]]> = [
    ['a patch of another form', [{ op: 'copy', path: '/t1' }]],
    ['a patch below a row', [{ op: 'replace', path: '/t1/n', value: 5 }]],
    ['a remove of a key it lacks', [rm('zz')]],
    ['a replace of a key it lacks', [rep('zz', { n: 1 })]],
    ['a move of a key it lacks', [mv('zz', null)]],
    ['an add of a key it holds', [add('t1', { n: 1 }, null)]],
    ['an add after a key it lacks', [add('t4', { n: 4 }, 'zz')]],
    ['a move after a key it lacks', [mv('t1', 'zz')]],
    ['an order that lacks a key', [order('t1', 't2')]],
    ['an order with a key it lacks', [order('t1', 't2', 'zz')]],
    ['an order with a key twice', [order('t1', 't2', 't2')]],
    ['a number patch on a list', [num(3)]],
    ['a good patch then a bad one', [rm('t1'), rm('zz')]],
    ['P11 two replace of one key', [rep('t1', { n: 7 }), rep('t1', { n: 8 })]],
    ['P11 a replace of a key the call added', [add('t4', { n: 4 }, null), rep('t4', { n: 5 })]],
    ['P11 an add of a key the call removed', [rm('t1'), add('t1', { n: 9 }, null)]],
    ['P11 two move of one key', [mv('t1', 't3'), mv('t1', null)]],
  ]
  it.each(refusals)('SK14 %s is protocol, and stages nothing', (_name, patches) => {
    const { r, sink } = three()
    const e = outputError(() => sink.patch(patches))
    expect([e.kind, e.place, r.output.pending]).toEqual(['protocol', L, 0])
    // the mirror is as it was before the call (SK20)
    sink.patch([rm('t1'), add('t4', { n: 4 }, 't3')])
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 2 }, { n: 3 }, { n: 4 }])
  })

  it('SK14 a list patch on a number is protocol, and stages nothing', () => {
    const r = setup()
    const sink = r.output.sink('/n')
    sink.assign(1)
    r.output.commit()
    const e = outputError(() => sink.patch([add('t1', { n: 1 }, null)]))
    expect([e.kind, r.output.pending]).toEqual(['protocol', 0])
  })
})

// ---- SK5 to SK8, SK25: what a row may be, and the errors of a sink call ---------------------------------------------

describe('SK25: what a sink call throws', () => {
  it('SK25 SK6 an unwritable row names its place, its key, at and reason, by assign', () => {
    const r = setup()
    const sink = r.output.sink(L)
    const e = outputError(() => sink.assign(st(['t1', { a: 1 }], ['t2', { a: NaN }])))
    expect([e.kind, e.reason, e.at, e.place, e.key]).toEqual(['unwritable', 'not-finite', '/a', L, 't2'])
    expect([r.output.pending, sink.state]).toEqual([0, 'unanchored'])
  })

  it('SK25 SK6 an unwritable row names its place and key, by patch, on an arrival and on a replaced row', () => {
    const { r, sink } = three()
    const arrival = outputError(() => sink.patch([add('t4', { f: () => 1 }, null)]))
    expect([arrival.kind, arrival.reason, arrival.at, arrival.place, arrival.key]).toEqual(['unwritable', 'not-plain', '/f', L, 't4'])
    const replaced = outputError(() => sink.patch([rep('t2', { n: Infinity })]))
    expect([replaced.kind, replaced.reason, replaced.at, replaced.place, replaced.key]).toEqual(['unwritable', 'not-finite', '/n', L, 't2'])
    expect(r.output.pending).toBe(0)
  })

  it('SK25 SK5 a row too deep is unwritable, reason depth, with its place, key and at', () => {
    let deep: any = 'x'
    for (let d = 0; d < 101; d++) deep = { k: deep }
    const r = setup()
    const e = outputError(() => r.output.sink(L).assign(st(['t1', deep])))
    expect([e.kind, e.reason, e.at, e.place, e.key]).toEqual(['unwritable', 'depth', '/k'.repeat(101), L, 't1'])
  })

  it('SK25 SK5 what a getter of a row throws is thrown as it is, and nothing is staged', () => {
    const boom = new Error('boom')
    const row = Object.defineProperty({}, 'a', { enumerable: true, get: () => { throw boom } })
    const { r, sink } = three()
    expect(thrownBy(() => sink.patch([rm('t1'), add('t4', row, null)]))).toBe(boom)
    expect(r.output.pending).toBe(0)
  })

  it('SK5 a getter of a row runs once for a row written', () => {
    let reads = 0
    const row = () => Object.defineProperty({}, 'n', { enumerable: true, get: () => { reads++; return 9 } })
    const { r, sink } = three()
    sink.patch([add('t4', row(), null)])
    expect(reads).toBe(1)
    r.output.commit()
    reads = 0
    sink.patch([rep('t1', row())])
    expect(reads).toBe(1)
  })

  it('SK17 SK21 a row changed in place after it was written, then replaced: no fault, the sink restages', () => {
    const r = setup()
    const sink = r.output.sink(L)
    const row: any = { n: 1 }
    sink.assign(st(['t1', row], ['t2', { n: 2 }]))
    r.output.commit()
    const one = rowNode(r, L, 't1')
    const two = rowNode(r, L, 't2')
    row.m = new Map()
    const hydrations = r.counts.hydrations
    expect(thrownBy(() => sink.patch([rep('t1', { n: 3 })]))).toBeUndefined()
    expect(r.counts.hydrations - hydrations).toBe(1)
    expect(sink.state).toBe('anchored')
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 3 }, { n: 2 }])
    expect(rowNode(r, L, 't1')).toBe(one)
    expect(rowNode(r, L, 't2')).toBe(two)
  })
})

// ---- SK7 ------------------------------------------------------------------------------------------------------------

describe('SK7: the rows of one node are of one kind', () => {
  it('SK7 rows that are strings, numbers or booleans', () => {
    for (const [a, b] of [['x', 'y'], [1, 2], [true, false]] as Array<[unknown, unknown]>) {
      const r = setup()
      r.output.sink(L).assign(st(['a', a], ['b', b]))
      r.output.commit()
      expect(snapAt(r, L)).toEqual([a, b])
      expect(idsAt(r, L)).toEqual(ids(L, 'a', 'b'))
    }
  })

  it('SK7 SK4 emptied then filled with the same kind, the List is the same object', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x']))
    r.output.commit()
    const list = nodeAt(r, L)
    sink.patch([rm('a')])
    r.output.commit()
    sink.patch([add('b', 'y', null)])
    r.output.commit()
    expect(nodeAt(r, L)).toBe(list)
    expect(snapAt(r, L)).toEqual(['y'])
  })

  it('SK7 rows of another kind with none of before staying: the list is written whole, another List', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x']))
    r.output.commit()
    const list = nodeAt(r, L)
    sink.assign(st(['t1', { n: 1 }]))
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual([['remove', L], ['add', L]])
    expect(nodeAt(r, L)).not.toBe(list)
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })

  it('SK7 the same by patch: every row of before leaves and rows of another kind arrive', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x']))
    r.output.commit()
    sink.patch([rm('a'), add('t1', { n: 1 }, null)])
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual([['remove', L], ['add', L]])
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })

  it('SK7 the kind is kept through an empty projection: rows of another kind then write the list whole', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x']))
    r.output.commit()
    const list = nodeAt(r, L)
    sink.patch([rm('a')])
    r.output.commit()
    sink.patch([add('t1', { n: 1 }, null)])
    r.output.commit()
    expect(nodeAt(r, L)).not.toBe(list)
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })

  it('SK7 both kinds together are unwritable, reason row', () => {
    const r = setup()
    const e = outputError(() => r.output.sink(L).assign(st(['a', 'x'], ['t1', { n: 1 }])))
    expect([e.kind, e.reason, e.place, r.output.pending]).toEqual(['unwritable', 'row', L, 0])
  })

  it('SK7 a row of another kind than the rows that stay is unwritable, reason row, with its key', () => {
    const { r, sink } = three()
    const e = outputError(() => sink.patch([add('s', 'text', null)]))
    expect([e.kind, e.reason, e.key, r.output.pending]).toEqual(['unwritable', 'row', 's', 0])
  })

  // ruling P14
  const held = (...entries: Array<[string, unknown]>) => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(...entries))
    r.output.commit()
    return { r, sink }
  }
  const whole = [['remove', L], ['add', L]]

  it.each(['patch', 'assign'])('SK7 a key that stays and changes kind is no row that stays: one string row becomes an object, by %s', by => {
    const { r, sink } = held(['t1', 'x'])
    const list = nodeAt(r, L)
    if (by === 'patch') sink.patch([rep('t1', { n: 1 })])
    else sink.assign(st(['t1', { n: 1 }]))
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual(whole)
    expect(nodeAt(r, L)).not.toBe(list)
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })

  it.each(['patch', 'assign'])('SK7 a key that stays and changes kind is no row that stays: two object rows become strings, their nodes are dead, by %s', by => {
    const { r, sink } = held(['t1', { n: 1 }], ['t2', { n: 2 }])
    const list = nodeAt(r, L)
    const nodes = [rowNode(r, L, 't1'), rowNode(r, L, 't2')]
    if (by === 'patch') sink.patch([rep('t1', 'x'), rep('t2', 'y')])
    else sink.assign(st(['t1', 'x'], ['t2', 'y']))
    expect(patchesOf(r).map(p => [p.op, p.path])).toEqual(whole)
    expect(nodeAt(r, L)).not.toBe(list)
    expect(snapAt(r, L)).toEqual(['x', 'y'])
    for (const node of nodes) expect(thrownBy(() => node.n)?.code).toBe('DEAD_INSTANCE')
  })

  it.each(['patch', 'assign'])('SK7 a key that stays and changes kind, beside an object that stays, is unwritable, reason row, by %s', by => {
    const { r, sink } = held(['t1', { n: 1 }], ['t2', { n: 2 }])
    const e = outputError(() => {
      if (by === 'patch') sink.patch([rep('t1', 'x')])
      else sink.assign(st(['t1', 'x'], ['t2', { n: 2 }]))
    })
    expect([e.kind, e.reason, e.key, r.output.pending]).toEqual(['unwritable', 'row', 't1', 0])
  })

  it.each(['patch', 'assign'])('SK7 a string row that becomes a number beside a string that stays is unwritable, reason row, by %s', by => {
    const { r, sink } = held(['t1', 'a'], ['t2', 'b'])
    const e = outputError(() => {
      if (by === 'patch') sink.patch([rep('t1', 5)])
      else sink.assign(st(['t1', 5], ['t2', 'b']))
    })
    expect([e.kind, e.reason, e.key, r.output.pending]).toEqual(['unwritable', 'row', 't1', 0])
  })
})

// ---- SK8, SK15 ------------------------------------------------------------------------------------------------------

describe('SK8: the form', () => {
  const logged = () => {
    const calls: string[] = []
    const r = setup()
    const sink = r.output.sink(L, (key: string, row: any) => { calls.push(key); return { key, n: row.n } })
    const rows = [{ n: 1 }, { n: 2 }]
    sink.assign(st(['t1', rows[0]], ['t2', rows[1]]))
    r.output.commit()
    return { r, sink, rows, calls }
  }

  it('SK8 the value written is what the form answers, once per row of a first assign', () => {
    const { r, calls } = logged()
    expect(calls).toEqual(['t1', 't2'])
    expect(snapAt(r, L)).toEqual([{ key: 't1', n: 1 }, { key: 't2', n: 2 }])
  })

  it('SK8 called for an arrival and for a replaced row, never for a row that only changes place', () => {
    const { r, sink, calls } = logged()
    calls.length = 0
    sink.patch([mv('t2', null)])
    sink.patch([order('t1', 't2')])
    expect(calls).toEqual([])
    r.output.commit()
    sink.patch([add('t3', { n: 3 }, null), rep('t1', { n: 10 })])
    expect(calls.sort()).toEqual(['t1', 't3'])
  })

  it('SK8 an assign calls it for no row that is the very object the mirror holds', () => {
    const { sink, rows, calls } = logged()
    calls.length = 0
    sink.assign(st(['t2', rows[1]], ['t1', { n: 1 }]))
    expect(calls).toEqual(['t1'])
  })

  it('SK8 SK25 what a form throws is thrown as it is, and nothing is staged', () => {
    const boom = new Error('boom')
    const r = setup()
    const sink = r.output.sink(L, (key: string, row: unknown) => { if (key === 't2') throw boom; return row })
    expect(thrownBy(() => sink.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }])))).toBe(boom)
    expect([r.output.pending, sink.state]).toEqual([0, 'unanchored'])
  })

  it('SK6 a row written as null, undefined, a date or an array is unwritable, reason row', () => {
    for (const written of [null, undefined, new Date(0), [1]]) {
      const r = setup()
      const e = outputError(() => r.output.sink(L, () => written).assign(st(['t1', { n: 1 }])))
      expect([written, e.kind, e.reason, e.key, e.at]).toEqual([written, 'unwritable', 'row', 't1', ''])
    }
  })

  it('SK5 a row with a date form is written as a date', () => {
    const r = setup()
    r.output.sink(L).assign(st(['t1', { d: { $custom: 'Date', state: 5 } }]))
    r.output.commit()
    expect(nodeAt(r, L).at(0).d).toBeInstanceOf(CrafterDate)
  })
})

describe('SK15: a group', () => {
  const form = (key: string, values: unknown): unknown => ({ key, values })

  it('SK15 SK8 a group row goes through the form', () => {
    const r = setup()
    r.output.sink(L, form).assign(st(['a', [2, 30]], ['b', [1, 5]]))
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ key: 'a', values: [2, 30] }, { key: 'b', values: [1, 5] }])
  })

  it('SK15 a group whose key changes kind is one name: its node stays', () => {
    const r = setup()
    const sink = r.output.sink(L, form)
    sink.assign(st(['1', [1]]))
    r.output.commit()
    const node = rowNode(r, L, '1')
    sink.patch([rep('1', [2])])
    r.output.commit()
    expect(rowNode(r, L, '1')).toBe(node)
    expect(snapAt(r, L)).toEqual([{ key: '1', values: [2] }])
  })

  it('SK15 with no form a group row is an array: unwritable, reason row', () => {
    const r = setup()
    const e = outputError(() => r.output.sink(L).assign(st(['a', [2, 30]])))
    expect([e.kind, e.reason, e.key]).toEqual(['unwritable', 'row', 'a'])
  })

  it('SK15 a group with no aggregate', () => {
    const r = setup()
    r.output.sink(L, form).assign(st(['a', []]))
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ key: 'a', values: [] }])
  })
})

// ---- SK9, SK16 ------------------------------------------------------------------------------------------------------

describe('SK9: two sinks hold the same key', () => {
  it('SK9 two nodes, each found by the id of its place and key', () => {
    const r = setup()
    r.output.sink('/open').assign(st(['t1', { n: 1 }]))
    r.output.sink('/all').assign(st(['t1', { n: 1 }]))
    r.output.commit()
    const open = rowNode(r, '/open', 't1')
    const all = rowNode(r, '/all', 't1')
    expect([idOf(open), idOf(all)]).toEqual(['/open/t1', '/all/t1'])
    expect(open).not.toBe(all)
  })
})

describe('SK16: nothing for nothing', () => {
  const nothing = (first: unknown, second: unknown, form?: (key: string, row: unknown) => unknown): void => {
    const r = setup()
    const sink = r.output.sink(L, form)
    sink.assign(st(['t1', first]))
    r.output.commit()
    const number = r.c.batchId
    sink.patch([rep('t1', second)])
    expect([r.output.pending, r.output.commit(), r.c.batchId]).toEqual([0, null, number])
  }

  it('SK16 the form answers the same value', () => nothing({ n: 1 }, { n: 2 }, () => ({ fixed: true })))
  it('SK16 SK10 only a $id differed', () => nothing({ $id: 'a', o: { $id: 'b' } }, { $id: 'c', o: { $id: 'd' } }))
  it('SK16 a Date of the same time', () => nothing({ d: new Date(5) }, { d: new Date(5) }))
  it('SK16 0 for -0', () => nothing({ n: 0 }, { n: -0 }))
})
