/**
 * The life of a sink (spec/VIEWS.md, part "Output", lot L3b: SK29 to SK34): its states, the anchor, `detach`,
 * `output.reset`, `carried`. A real free container; the sinks are called by hand.
 */
import { add, idsAt, ids, nodeAt, outputError, rep, rid, rm, rowNode, rowPath, setup, snapAt, st, thrownBy } from './out-rig'
import type { Rig } from './out-rig'

const L = '/open'
const rows = () => st(['t1', { n: 1 }], ['t2', { n: 2 }])

const landed = (input: any = {}) => {
  const r = setup(input)
  const sink = r.output.sink(L)
  sink.assign(rows())
  r.output.commit()
  return { r, sink }
}
const at = (p: any, place: string): boolean => p.path === place || p.path.startsWith(place + '/')

/** The owner reconciles an entry: one batch, which holds nothing at or under the place. */
const entryCase = (r: Rig, place: string, entry: () => unknown): void => {
  const number = r.c.batchId
  const received = r.batches.length
  r.owner.reconcile(entry())
  expect(r.c.batchId).toBe(number + 1)
  const patches = r.batches.slice(received).flatMap(b => b.patches)
  expect(patches.filter(p => at(p, place))).toEqual([])
}

describe('SK29: the states of a sink', () => {
  it('SK29 made unanchored, anchored after an assign that does not throw', () => {
    const r = setup()
    const sink = r.output.sink(L)
    expect(sink.state).toBe('unanchored')
    outputError(() => sink.assign(st(['t1', { n: NaN }])))
    expect(sink.state).toBe('unanchored')
    sink.assign(rows())
    expect(sink.state).toBe('anchored')
  })

  it('SK29 SK14 a patch before any assign is unanchored and stages nothing', () => {
    const r = setup()
    const sink = r.output.sink(L)
    const e = outputError(() => sink.patch([add('t1', { n: 1 }, null)]))
    expect([e.kind, sink.state, r.output.pending]).toEqual(['unanchored', 'unanchored', 0])
  })

  it('SK30 a sink that is defined and never called writes and reads nothing', () => {
    const r = setup({ open: 'mine' })
    r.output.sink(L)
    r.output.commit()
    expect([r.c.getSnapshot(), r.counts.hydrations]).toEqual([{ open: 'mine' }, 0])
  })
})

describe('SK31: the anchor, the node in place is the judge', () => {
  it('SK31 no parent: no-place', () => {
    for (const input of [{}, { a: 3 }]) {
      const r = setup(input)
      const sink = r.output.sink('/a/open')
      const e = outputError(() => sink.assign(rows()))
      expect([e.kind, e.place, sink.state, r.output.pending]).toEqual(['no-place', '/a/open', 'unanchored', 0])
    }
  })

  it('SK31 SK1 a place whose parent is not reached by keys is no-place at the anchor: the first assign', () => {
    // ruling P15
    const cases: Array<[any, string[]]> = [
      [{ items: [{ $id: 'i1', x: 1 }] }, ['/items/i1/open', '/items/open']],
      [{ m: new Map([['k', { x: 1 }]]) }, ['/m/k/open', '/m/open']],
    ]
    for (const [input, places] of cases) {
      const r = setup(input)
      const sinks = places.map(p => r.output.sink(p))
      expect(r.counts.hydrations).toBe(0)
      sinks.forEach((sink: any, i: number) => {
        const e = outputError(() => sink.assign(rows()))
        expect([e.kind, e.place, sink.state, r.output.pending]).toEqual(['no-place', places[i], 'unanchored', 0])
      })
    }
  })

  it('SK31 SK1 a place whose parent is not reached by keys is no-place at the anchor: each restage', () => {
    for (const a of [3, [{ $id: 'i1', x: 1 }]]) {
      const r = setup({ a: {} })
      const sink = r.output.sink('/a/open')
      sink.assign(rows())
      r.output.commit()
      r.owner.reconcile({ a })
      sink.patch([rep('t1', { n: 10 })])
      const pending = r.output.pending
      // each further call of the flush restages, and judges the parent again
      for (const n of [11, 12]) {
        const e = outputError(() => sink.patch([rep('t1', { n })]))
        expect([e.kind, e.place, r.output.pending]).toEqual(['no-place', '/a/open', pending])
      }
    }
  })

  it('SK31 SK13 it adopts its rows, keeps their nodes, and removes the items that are not its own', () => {
    const r = setup({ open: [{ $id: '/open/t1', n: 1 }, { $id: 'other', n: 9 }, { $id: '/open/t2', n: 2 }] })
    const list = nodeAt(r, L)
    const one = list.getById('/open/t1')
    const two = list.getById('/open/t2')
    r.output.sink(L).assign(st(['t1', { n: 1 }], ['t2', { n: 20 }]))
    const batch = r.output.commit()!
    expect(batch.patches).toEqual([
      { op: 'remove', path: '/open/other' },
      { op: 'replace', path: '/open/~1open~1t2/n', value: 20 },
    ])
    expect(nodeAt(r, L)).toBe(list)
    expect(rowNode(r, L, 't1')).toBe(one)
    expect(rowNode(r, L, 't2')).toBe(two)
  })

  it('SK31 it replaces a list of another kind, and an empty one', () => {
    for (const given of [['a', 'b'], []]) {
      const r = setup({ open: given })
      const list = nodeAt(r, L)
      r.output.sink(L).assign(rows())
      const batch = r.output.commit()!
      expect([given, batch.patches.map((p: any) => [p.op, p.path])]).toEqual([given, [['remove', L], ['add', L]]])
      expect(nodeAt(r, L)).not.toBe(list)
    }
  })

  it('SK31 for a state with no row, a list of any kind that holds an item is adopted', () => {
    const r = setup({ open: ['a', 'b'] })
    const list = nodeAt(r, L)
    r.output.sink(L).assign(st())
    r.output.commit()
    expect(nodeAt(r, L)).toBe(list)
    expect(list.length).toBe(0)
  })

  it('SK31 the value of an adopted row is read as an item: an equal state, dates included, writes nothing', () => {
    const r = setup()
    const sink = r.output.sink(L)
    const state = () => st(['t1', { d: new Date(5), l: [{ x: 1 }], $id: 'item' }])
    sink.assign(state())
    r.output.commit()
    r.output.reset()
    sink.assign(state())
    expect([r.output.pending, r.output.commit()]).toEqual([0, null])
  })

  it('SK31 rows that are leaves are adopted by the ids of their cells', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['a', 'x'], ['b', 'y']))
    r.output.commit()
    r.output.reset()
    sink.assign(st(['b', 'y'], ['a', 'x']))
    expect(r.output.commit()!.patches).toEqual([{ op: 'reorder', path: L, order: ids(L, 'b', 'a') }])
  })

  it('SK31 one hydration for three sinks that anchor in one flush, and none for a patch', () => {
    const r = setup()
    const sinks = ['/a', '/b', '/c'].map(p => r.output.sink(p))
    sinks.forEach(s => s.assign(rows()))
    expect(r.counts.hydrations).toBe(1)
    r.output.commit()
    sinks.forEach(s => s.patch([rm('t1')]))
    expect(r.counts.hydrations).toBe(1)
    r.output.commit()
    r.output.reset()
    sinks.forEach(s => s.assign(rows()))
    expect(r.counts.hydrations).toBe(2)
  })
})

describe('SK32: detach', () => {
  it('SK32 the node stays where it is, with what it holds, and nothing is written', () => {
    const { r, sink } = landed()
    const number = r.c.batchId
    sink.detach()
    expect([sink.state, r.c.batchId, r.output.pending]).toEqual(['detached', number, 0])
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }])
  })

  it('SK32 what it staged stays staged, and lands with the batch', () => {
    const { r, sink } = landed()
    sink.patch([rm('t1')])
    sink.detach()
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 2 }])
  })

  it('SK32 SK28 every later call that writes throws lifecycle, but not detach', () => {
    const { r, sink } = landed()
    sink.detach()
    expect(outputError(() => sink.assign(rows())).kind).toBe('lifecycle')
    expect(outputError(() => sink.patch([rm('t1')])).kind).toBe('lifecycle')
    expect(() => sink.detach()).not.toThrow()
    expect([sink.state, r.output.pending]).toEqual(['detached', 0])
  })

  it('SK32 SK34 what is read of a detached sink is answered and never throws', () => {
    // ruling P13
    const { r, sink } = landed()
    sink.detach()
    expect(sink.carried()).toBeUndefined()
    expect([sink.state, sink.place, sink.family]).toEqual(['detached', L, 'list'])
    sink.detach()
    expect([sink.state, sink.carried(), r.output.pending]).toEqual(['detached', undefined, 0])
  })

  it('SK32 SK31 another sink at the same place adopts the rows', () => {
    const { r, sink } = landed()
    const one = rowNode(r, L, 't1')
    sink.detach()
    const next = r.output.sink(L)
    next.assign(rows())
    expect(r.output.commit()).toBeNull()
    next.patch([rep('t1', { n: 10 })])
    r.output.commit()
    expect(rowNode(r, L, 't1')).toBe(one)
    expect(one.n).toBe(10)
  })
})

describe('SK33: output.reset', () => {
  it('SK33 the pending batch is dropped, every sink that is not detached is unanchored, nothing is written', () => {
    const r = setup()
    const a = r.output.sink('/a')
    const b = r.output.sink('/b')
    const gone = r.output.sink('/c')
    a.assign(rows())
    b.assign(1)
    r.output.commit()
    gone.detach()
    a.patch([rm('t1')])
    const before = r.c.getSnapshot()
    const number = r.c.batchId
    r.output.reset()
    expect([r.output.pending, a.state, b.state, gone.state]).toEqual([0, 'unanchored', 'unanchored', 'detached'])
    expect([r.output.commit(), r.c.batchId]).toEqual([null, number])
    expect(r.c.getSnapshot()).toEqual(before)
    expect(outputError(() => a.patch([rm('t2')])).kind).toBe('unanchored')
  })

  it('SK33 SK30 the assign that follows writes only what differs from the node in place', () => {
    const { r, sink } = landed()
    sink.patch([rm('t1')])
    r.output.reset()
    sink.assign(st(['t1', { n: 1 }], ['t2', { n: 20 }]))
    expect(r.output.commit()!.patches).toEqual([{ op: 'replace', path: '/open/~1open~1t2/n', value: 20 }])
  })
})

describe('SK34: carried, what the owner\'s entry gives at the place', () => {
  it('SK34 undefined until a batch of the sink has landed', () => {
    const r = setup({ open: 'mine' })
    const sink = r.output.sink(L)
    expect(sink.carried()).toBeUndefined()
    sink.assign(rows())
    expect(sink.carried()).toBeUndefined()
    r.output.commit()
    expect(sink.carried()).toBeDefined()
  })

  it('SK34 for a list, the List itself; for a number, that number', () => {
    const { r, sink } = landed()
    const n = r.output.sink('/n')
    n.assign(4)
    r.output.commit()
    expect(sink.carried()).toBe(nodeAt(r, L))
    expect(n.carried()).toBe(4)
  })

  it('SK34 undefined once the sink is detached', () => {
    const { sink } = landed()
    sink.detach()
    expect(sink.carried()).toBeUndefined()
  })

  it('SK34 a sink that is unanchored after batches of it landed still carries what stands there', () => {
    const { r, sink } = landed()
    r.output.reset()
    expect(sink.carried()).toBe(nodeAt(r, L))
  })

  it('SK34 a reconcile whose entry carries writes nothing under the place, and the next patch lands', () => {
    const { r, sink } = landed({ title: 'a' })
    const n = r.output.sink('/n')
    n.assign(2)
    r.output.commit()
    const list = nodeAt(r, L)
    const one = rowNode(r, L, 't1')
    entryCase(r, L, () => ({ title: 'b', open: sink.carried(), n: n.carried() }))
    expect([nodeAt(r, L), rowNode(r, L, 't1'), r.c.root.n]).toEqual([list, one, 2])
    expect(rowNode(r, L, 't1')).toBe(one)
    sink.patch([rep('t1', { n: 10 })])
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 10 }, { n: 2 }])
    expect(idsAt(r, L)).toEqual([rid(L, 't1'), rid(L, 't2')])
  })

  it('SK34 the same under a parent that is an object', () => {
    const r = setup({ a: { x: 1 } })
    const sink = r.output.sink('/a/open')
    sink.assign(rows())
    r.output.commit()
    entryCase(r, '/a/open', () => ({ a: { x: 2, open: sink.carried() } }))
    expect(r.c.getSnapshot()).toEqual({ a: { x: 2, open: [{ n: 1 }, { n: 2 }] } })
  })
})

describe('SK34: a place is the sink\'s once it anchored on a node that it keeps (ruling P18)', () => {
  const NAME = 'SK34 SK31 a sink that adopted what stands at its place carries it before any batch of it lands'
  const input = () => ({ open: [{ $id: '/open/t1', n: 1 }, { $id: '/open/t2', n: 2 }], n: 4 })

  it(`${NAME}: the List and the number in place, an entry that carries them, then a patch`, () => {
    const r = setup(input())
    const list = nodeAt(r, L)
    const one = rowNode(r, L, 't1')
    const two = rowNode(r, L, 't2')
    const sink = r.output.sink(L)
    const n = r.output.sink('/n')
    sink.assign(rows())
    n.assign(4)
    expect(r.output.pending).toBe(0)
    expect(sink.carried()).toBe(list)
    expect(n.carried()).toBe(4)
    const number = r.c.batchId
    r.owner.reconcile({ open: sink.carried(), n: n.carried() })
    expect(r.c.batchId).toBe(number)
    sink.patch([rep('t1', { n: 10 })])
    r.output.commit()
    expect([rowNode(r, L, 't1'), rowNode(r, L, 't2')]).toEqual([one, two])
    expect(rowNode(r, L, 't1')).toBe(one)
    expect(rowNode(r, L, 't2')).toBe(two)
  })

  it(`${NAME}: a new sink after a detach`, () => {
    const { r, sink } = landed()
    sink.detach()
    const next = r.output.sink(L)
    next.assign(rows())
    expect(r.output.pending).toBe(0)
    expect(next.carried()).toBe(nodeAt(r, L))
  })

  it(`${NAME}: an adoption that stages a difference, before its commit`, () => {
    const r = setup(input())
    const sink = r.output.sink(L)
    sink.assign(st(['t1', { n: 1 }], ['t2', { n: 20 }]))
    expect(r.output.pending).toBeGreaterThan(0)
    expect(sink.carried()).toBe(nodeAt(r, L))
  })

  it(`${NAME}: after output.reset()`, () => {
    const r = setup(input())
    const sink = r.output.sink(L)
    sink.assign(rows())
    r.output.reset()
    expect(sink.carried()).toBe(nodeAt(r, L))
    sink.assign(rows())
    expect(sink.carried()).toBe(nodeAt(r, L))
  })

  it(`${NAME}: a patch that restages on a list its assign did not keep, and keeps it`, () => {
    const r = setup({ title: 'a', open: [{ $id: rid(L, 't1'), n: 1 }] })
    const list = nodeAt(r, L)
    const one = rowNode(r, L, 't1')
    const sink = r.output.sink(L)
    // rows of another kind than the list holds: it is not adopted
    sink.assign(st(['t1', 'text']))
    expect(r.output.pending).toBe(2)
    expect(sink.carried()).toBeUndefined()
    sink.patch([rep('t1', { n: 1 })])
    expect(r.output.pending).toBe(0)
    expect(sink.carried()).toBe(list)
    expect(r.output.commit()).toBeNull()
    entryCase(r, L, () => ({ title: 'b', open: sink.carried() }))
    expect(nodeAt(r, L)).toBe(list)
    expect(rowNode(r, L, 't1')).toBe(one)
    sink.patch([rep('t1', { n: 10 })])
    r.output.commit()
    expect(nodeAt(r, L)).toBe(list)
    expect(rowNode(r, L, 't1')).toBe(one)
    expect(snapAt(r, L)).toEqual([{ n: 10 }])
  })

  it(`${NAME}: a place that holds what it does not keep is carried only once the batch lands`, () => {
    const r = setup({ open: 'mine' })
    const sink = r.output.sink(L)
    sink.assign(rows())
    expect(sink.carried()).toBeUndefined()
    r.output.commit()
    expect(sink.carried()).toBe(nodeAt(r, L))
  })
})

describe('SK32: a place has one translation in a batch, whoever the sink (ruling P19)', () => {
  const NAME = 'SK32 SK21 a sink that anchors at the place of a detached sink takes its pending patches out of the batch'
  const three = () => st(['t1', { n: 1 }], ['t2', { n: 2 }], ['t3', { n: 3 }])

  it(`${NAME}: the old sink staged the add of a row that the new state holds`, () => {
    const { r, sink } = landed()
    const one = rowNode(r, L, 't1')
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.detach()
    r.output.sink(L).assign(three())
    let batch: any
    expect(thrownBy(() => { batch = r.output.commit() })).toBeUndefined()
    expect(batch.patches.map((p: any) => [p.op, p.path])).toEqual([['add', rowPath(L, 't3')]])
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
    expect(rowNode(r, L, 't1')).toBe(one)
  })

  it(`${NAME}: the old sink staged a remove and the new state holds the row`, () => {
    const { r, sink } = landed()
    const two = rowNode(r, L, 't2')
    sink.patch([rm('t2')])
    sink.detach()
    r.output.sink(L).assign(rows())
    expect(r.output.pending).toBe(0)
    expect(r.output.commit()).toBeNull()
    expect(rowNode(r, L, 't2')).toBe(two)
  })

  it(`${NAME}: a new sink above the place`, () => {
    const r = setup({ p: {} })
    const sink = r.output.sink('/p/a')
    sink.assign(rows())
    r.output.commit()
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.detach()
    r.output.sink('/p').assign(st(['u1', { n: 1 }]))
    let batch: any
    expect(thrownBy(() => { batch = r.output.commit() })).toBeUndefined()
    expect(batch.patches.filter((p: any) => p.path.startsWith('/p/a'))).toEqual([])
    expect(r.c.getSnapshot()).toEqual({ p: [{ n: 1 }] })
  })

  it(`${NAME}: a new sink whose assign throws leaves the old patches pending, and they land`, () => {
    const { r, sink } = landed()
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.detach()
    const pending = r.output.pending
    const next = r.output.sink(L)
    expect(outputError(() => next.assign(st(['t1', { n: NaN }]))).kind).toBe('unwritable')
    expect(r.output.pending).toBe(pending)
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
  })

  it(`${NAME}: a new sink that is never called leaves them, and they land`, () => {
    const { r, sink } = landed()
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.detach()
    r.output.sink(L)
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
  })
})

describe('SK30: along the life of its projection', () => {
  it('SK30 lost: with no call the node keeps its rows; an empty assign made by hand empties it, the next fills it', () => {
    const { r, sink } = landed()
    const list = nodeAt(r, L)
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }])
    sink.assign(st())
    r.output.commit()
    expect([nodeAt(r, L), list.length]).toEqual([list, 0])
    sink.assign(rows())
    r.output.commit()
    expect(nodeAt(r, L)).toBe(list)
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }])
  })
})
