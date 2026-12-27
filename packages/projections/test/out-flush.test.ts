/**
 * The staging and the one batch (spec/VIEWS.md, part "Output", lot L3b: SK20 to SK24, SK27, SK28; ruling P11). A real
 * free container; the sinks are called by hand, and `commit` is the flush's end.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { Batch } from '@warfog/crafter'
import {
  add, ids, idsAt, mv, nodeAt, num, order, outputError, rep, replicaOf, rm, rowNode, rowPath, setup, snapAt, st, thrownBy, watch, wrap,
} from './out-rig'
import type { Rig } from './out-rig'

const L = '/open'

/** A sink at `/open` that holds `t1` and `t2`, landed. */
const two = (input: any = {}) => {
  const r = setup(input)
  const sink = r.output.sink(L)
  sink.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
  r.output.commit()
  return { r, sink }
}

describe('SK20: a call stages, and writes nothing', () => {
  it('SK20 SK22 nothing moves before the commit', () => {
    const { r, sink } = two()
    const before = r.c.getSnapshot()
    const number = r.c.batchId
    const received = r.batches.length
    const reader = watch(r, () => [nodeAt(r, L).length, rowNode(r, L, 't1').n])
    sink.patch([rep('t1', { n: 10 }), add('t3', { n: 3 }, null)])
    expect(r.output.pending).toBeGreaterThan(0)
    expect([r.c.batchId, r.batches.length, reader.runs]).toEqual([number, received, 1])
    expect(r.c.getSnapshot()).toEqual(before)
  })

  it('SK20 a patch reads nothing of the container', () => {
    const { r, sink } = two()
    const hydrations = r.counts.hydrations
    sink.patch([rep('t1', { n: 10 })])
    expect(r.counts.hydrations).toBe(hydrations)
  })

  const bad = { n: NaN }
  const calls: Array<[string, (sink: any) => void]> = [
    ['first in a patch', sink => sink.patch([add('t3', bad, null), add('t4', { n: 4 }, null), rm('t1')])],
    ['in the middle of a patch', sink => sink.patch([rm('t1'), add('t3', bad, null), add('t4', { n: 4 }, null)])],
    ['last in a patch', sink => sink.patch([rm('t1'), add('t4', { n: 4 }, null), add('t3', bad, null)])],
    ['first in an assign', sink => sink.assign(st(['t3', bad], ['t4', { n: 4 }]))],
    ['in the middle of an assign', sink => sink.assign(st(['t4', { n: 4 }], ['t3', bad], ['t1', { n: 1 }]))],
    ['last in an assign', sink => sink.assign(st(['t4', { n: 4 }], ['t1', { n: 9 }], ['t3', bad]))],
  ]
  it.each(calls)('SK20 a call with an unwritable row %s stages nothing, and the mirror is as before', (_name, call) => {
    const { r, sink } = two()
    expect(outputError(() => call(sink)).kind).toBe('unwritable')
    expect([r.output.pending, r.output.commit()]).toEqual([0, null])
    sink.assign(st(['t1', { n: 1 }], ['t2', { n: 20 }]))
    expect(r.output.commit()!.patches).toEqual([{ op: 'replace', path: rowPath(L, 't2') + '/n', value: 20 }])
  })
})

describe('SK21: commit, one batch', () => {
  const trio = () => {
    const r = setup()
    const a = r.output.sink('/a')
    const b = r.output.sink('/b')
    const c = r.output.sink('/c')
    return { r, a, b, c }
  }

  it('SK21 one batch for three sinks, its patches in the order of the calls', () => {
    const { r, a, b, c } = trio()
    b.assign(st(['t1', { n: 1 }]))
    a.assign(st(['t1', { n: 1 }]))
    c.assign(1)
    const number = r.c.batchId
    const batch = r.output.commit()!
    expect(batch.patches.map((p: any) => p.path)).toEqual(['/b', '/a', '/c'])
    expect(r.batches).toEqual([batch])
    expect([batch.id, batch.origin, r.c.batchId]).toEqual([number + 1, 'projections', number + 1])
    expect(batch.epoch).toBeUndefined()
    expect(r.output.pending).toBe(0)
  })

  it('SK21 the origin is the one of the output', () => {
    const r = setup({}, { origin: 'mine' })
    r.output.sink(L).assign(1)
    expect(r.output.commit()!.origin).toBe('mine')
  })

  it('SK21 the batch carries the epoch of a container whose epoch is not 0', () => {
    const source = createFreeContainer<any>({ input: {}, origin: 'src' })
    const state = source.container.getHydration().state
    const r = wrap(createFreeContainer<any>({ hydration: { batch: 5, epoch: 2, state } }))
    r.output.sink(L).assign(1)
    const batch = r.output.commit()!
    expect([batch.id, batch.epoch, r.c.batchId]).toEqual([6, 2, 6])
  })

  it('SK22 one phase: a reader of three projections runs once', () => {
    const { r, a, b, c } = trio()
    a.assign(st(['t1', { n: 1 }]))
    b.assign(st(['t1', { n: 1 }]))
    c.assign(1)
    r.output.commit()
    const reader = watch(r, () => [rowNode(r, '/a', 't1').n, rowNode(r, '/b', 't1').n, r.c.root.c])
    a.patch([rep('t1', { n: 2 })])
    b.patch([rep('t1', { n: 2 })])
    c.patch([num(2)])
    r.output.commit()
    expect([reader.runs, reader.last]).toEqual([2, [2, 2, 2]])
  })

  it('SK21 SK16 nothing staged: commit answers null and the number does not move', () => {
    const { r } = two()
    const number = r.c.batchId
    const received = r.batches.length
    expect([r.output.commit(), r.c.batchId, r.batches.length]).toEqual([null, number, received])
    expect(setup().output.commit()).toBeNull()
  })

  it('SK24 commit lands by owner.applyBatch, and by nothing else', () => {
    const r = setup()
    r.output.sink(L).assign(1)
    r.output.commit()
    expect([r.counts.applyBatch, r.counts.reconcile]).toEqual([1, 0])
  })
})

describe('SK21: two flushes, one commit (ruling P11)', () => {
  /** Lands the pending batch: it must be taken by Crafter, and a replica fed by it must agree. */
  const land = (r: Rig): Batch | null => {
    const replica = replicaOf(r)
    const number = r.c.batchId
    let batch: Batch | null = null
    expect(thrownBy(() => { batch = r.output.commit() })).toBeUndefined()
    expect(r.c.batchId).toBe(batch === null ? number : number + 1)
    replica.check()
    return batch
  }

  it('SK21 a row added by the first and replaced by the second', () => {
    const { r, sink } = two()
    const stays = rowNode(r, L, 't1')
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.patch([rep('t3', { n: 30 })])
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 30 }])
    expect(rowNode(r, L, 't1')).toBe(stays)
  })

  it('SK21 a row added then removed: no patch for it', () => {
    const { r, sink } = two()
    const stays = rowNode(r, L, 't1')
    sink.patch([add('t3', { n: 3 }, 't2')])
    sink.patch([rm('t3'), rep('t2', { n: 20 })])
    const batch = land(r)!
    expect(batch.patches.filter((p: any) => p.path.startsWith(rowPath(L, 't3')))).toEqual([])
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 20 }])
    expect(rowNode(r, L, 't1')).toBe(stays)
  })

  it('SK21 a row removed then back', () => {
    const { r, sink } = two()
    const stays = rowNode(r, L, 't1')
    const back = rowNode(r, L, 't2')
    sink.patch([rm('t2')])
    sink.patch([add('t2', { n: 22 }, null)])
    land(r)
    // ruling P16: it never left between two commits
    expect(rowNode(r, L, 't2')).toBe(back)
    expect(back.n).toBe(22)
    expect(snapAt(r, L)).toEqual([{ n: 22 }, { n: 1 }])
    expect(idsAt(r, L)).toEqual(ids(L, 't2', 't1'))
    expect(rowNode(r, L, 't1')).toBe(stays)
  })

  it('SK21 a key below a row added by the first and patched by the second', () => {
    const { r, sink } = two()
    const stays = rowNode(r, L, 't1')
    sink.patch([rep('t1', { n: 1, o: { x: 1 } })])
    sink.patch([rep('t1', { n: 1, o: { x: 2 } })])
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 1, o: { x: 2 } }, { n: 2 }])
    expect(rowNode(r, L, 't1')).toBe(stays)
  })

  it('SK21 a key below a row removed by the first and added back by the second', () => {
    const { r, sink } = two()
    sink.patch([rep('t1', { o: { x: 1 } })])
    r.output.commit()
    sink.patch([rep('t1', {})])
    sink.patch([rep('t1', { o: { x: 2 } })])
    land(r)
    expect(snapAt(r, L)).toEqual([{ o: { x: 2 } }, { n: 2 }])
  })

  it('SK21 a first build then a patch', () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['t1', { n: 1 }]))
    sink.patch([rep('t1', { n: 2 }), add('t2', { n: 3 }, 't1')])
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 2 }, { n: 3 }])
  })

  it('SK21 two assign of a sink', () => {
    const { r, sink } = two()
    sink.assign(st(['t3', { n: 3 }], ['t1', { n: 1 }]))
    sink.assign(st(['t3', { n: 30 }], ['t2', { n: 2 }]))
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 30 }, { n: 2 }])
  })

  it('SK21 a count built then replaced', () => {
    const r = setup()
    const sink = r.output.sink('/n')
    sink.assign(1)
    sink.patch([num(2)])
    land(r)
    expect(r.c.root.n).toBe(2)
  })

  it('SK21 SK4 an empty list of the sink in place, filled by the first and changed by the second, is the same List', () => {
    const { r, sink } = two()
    sink.patch([rm('t1'), rm('t2')])
    r.output.commit()
    const list = nodeAt(r, L)
    sink.patch([add('t3', { n: 3 }, null)])
    sink.patch([rep('t3', { n: 30 })])
    land(r)
    expect(nodeAt(r, L)).toBe(list)
    expect(snapAt(r, L)).toEqual([{ n: 30 }])
  })

  it('SK21 a sink that the second flush does not call keeps its patches as they were staged', () => {
    const r = setup()
    const a = r.output.sink('/a')
    const b = r.output.sink('/b')
    a.assign(st(['t1', { n: 1 }]))
    b.assign(st(['t1', { n: 1 }]))
    r.output.commit()
    a.patch([rep('t1', { n: 2 })])
    b.patch([rep('t1', { n: 5 })])
    a.patch([rep('t1', { n: 3 })])
    const batch = land(r)!
    expect(batch.patches.filter((p: any) => p.path.startsWith('/b/'))).toEqual([{ op: 'replace', path: rowPath('/b', 't1') + '/n', value: 5 }])
    expect(batch.patches.filter((p: any) => p.path.startsWith('/a/'))).toEqual([{ op: 'replace', path: rowPath('/a', 't1') + '/n', value: 3 }])
  })

  it('SK31 one hydration at most for the sinks that restage', () => {
    const r = setup()
    const a = r.output.sink('/a')
    const b = r.output.sink('/b')
    a.assign(st(['t1', { n: 1 }]))
    b.assign(st(['t1', { n: 1 }]))
    r.output.commit()
    const hydrations = r.counts.hydrations
    a.patch([rep('t1', { n: 2 })])
    b.patch([rep('t1', { n: 2 })])
    expect(r.counts.hydrations).toBe(hydrations)
    a.patch([rep('t1', { n: 3 })])
    b.patch([rep('t1', { n: 3 })])
    expect(r.counts.hydrations).toBe(hydrations + 1)
    land(r)
  })

  it('SK21 a restage that throws leaves pending and the mirror as before the call', () => {
    const { r, sink } = two()
    sink.patch([add('t3', { n: 3 }, 't2')])
    const pending = r.output.pending
    expect(outputError(() => sink.patch([rm('t1'), add('t4', { n: NaN }, null)])).kind).toBe('unwritable')
    expect(outputError(() => sink.patch([rm('zz')])).kind).toBe('protocol')
    expect(r.output.pending).toBe(pending)
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
    sink.patch([rm('t1'), add('t4', { n: 4 }, null)])
    land(r)
    expect(snapAt(r, L)).toEqual([{ n: 4 }, { n: 2 }, { n: 3 }])
  })
})

describe('SK21: the batch on a replica', () => {
  it('SK21 after each commit a replica fed by subscribe has the hydration of the container', () => {
    const r = setup({ title: 'a' })
    const replica = replicaOf(r)
    const sink = r.output.sink(L)
    const n = r.output.sink('/n')
    const steps: Array<() => void> = [
      () => { sink.assign(st(['t1', { n: 1, l: [1], o: {} }], ['t2', { n: 2 }])); n.assign(2) },
      () => sink.patch([add('t3', { n: 3 }, null), mv('t2', null)]),
      () => sink.patch([rep('t1', { n: 1, l: [2, 3], o: { x: [{ y: 1 }] } })]),
      () => { sink.patch([order('t1', 't2', 't3')]); n.patch([num(3)]) },
      () => sink.patch([rm('t1'), rm('t2')]),
      () => { sink.assign(st(['a', 'x'])); n.assign(st(['b', true])) },
      () => sink.patch([rep('a', 'y')]),
    ]
    for (const step of steps) {
      step()
      r.output.commit()
      replica.check()
    }
  })
})

describe('SK27: a commit that does not land', () => {
  it('SK27 SK34 a place written behind the sink: kind commit, nothing landed, every sink unanchored, then healed', () => {
    const r = setup()
    const open = r.output.sink(L)
    const other = r.output.sink('/other')
    const n = r.output.sink('/n')
    open.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
    other.assign(st(['u1', { n: 1 }]))
    n.assign(2)
    r.output.commit()
    const t1 = rowNode(r, L, 't1')
    const u1 = rowNode(r, '/other', 'u1')
    r.owner.reconcile({ open: [{ $id: '/open/t1', n: 1 }], other: r.c.root.other, n: r.c.root.n })
    const number = r.c.batchId
    open.patch([rm('t2')])
    const e = outputError(() => r.output.commit())
    expect(e.kind).toBe('commit')
    expect((e.cause as any).code).toBe('BAD_PATCH')
    expect(r.c.batchId).toBe(number)
    expect([open.state, other.state, n.state, r.output.pending]).toEqual(['unanchored', 'unanchored', 'unanchored', 0])
    open.assign(st(['t1', { n: 1 }], ['t3', { n: 3 }]))
    other.assign(st(['u1', { n: 1 }]))
    n.assign(2)
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 3 }])
    expect(rowNode(r, L, 't1')).toBe(t1)
    expect(rowNode(r, '/other', 'u1')).toBe(u1)
  })

  it('SK27 a reader that throws: the batch landed, commit throws that very value, the sinks stay anchored', () => {
    const { r, sink } = two()
    const boom = new Error('reader')
    const stop = r.c.subscribe(() => { throw boom })
    const number = r.c.batchId
    sink.patch([rep('t1', { n: 10 })])
    expect(thrownBy(() => r.output.commit())).toBe(boom)
    stop()
    expect([r.c.batchId, sink.state, r.output.pending]).toEqual([number + 1, 'anchored', 0])
    sink.patch([rep('t2', { n: 20 })])
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 10 }, { n: 20 }])
  })

  it('SK27 commit from a reader of the container: reentrant, and the sinks are unanchored', () => {
    const r = setup({ title: 'a' })
    const sink = r.output.sink(L)
    let caught: any
    r.c.autorun(() => {
      if (r.c.root.title !== 'b') return
      sink.assign(st(['t1', { n: 1 }]))
      caught = thrownBy(() => r.output.commit())
    })
    r.owner.reconcile({ title: 'b' })
    expect([caught?.name, caught?.kind, sink.state, r.output.pending]).toEqual(['ProjectionOutputError', 'reentrant', 'unanchored', 0])
  })

  it('SK24 land given: it receives the batch, and the number judges', () => {
    const { r, sink } = two()
    const received: Batch[] = []
    sink.patch([rep('t1', { n: 10 })])
    const batch = r.output.commit((b: Batch) => { received.push(b); r.owner.applyBatch(b) })
    expect(received).toEqual([batch])
    expect([sink.state, snapAt(r, L)[0]]).toEqual(['anchored', { n: 10 }])
    expect(r.counts.applyBatch).toBe(1) // the first commit of the fixture
  })

  it('SK27 land that throws and leaves the number: kind commit, its cause what was thrown', () => {
    const { r, sink } = two()
    const boom = new Error('land')
    sink.patch([rep('t1', { n: 10 })])
    const e = outputError(() => r.output.commit(() => { throw boom }))
    expect([e.kind, e.cause, sink.state, r.output.pending]).toEqual(['commit', boom, 'unanchored', 0])
  })

  it('SK27 land that returns and leaves the number: reentrant', () => {
    const { r, sink } = two()
    sink.patch([rep('t1', { n: 10 })])
    const e = outputError(() => r.output.commit(() => {}))
    expect([e.kind, sink.state, r.output.pending]).toEqual(['reentrant', 'unanchored', 0])
  })

  it('SK27 land that lands then throws: landed, thrown as it is', () => {
    const { r, sink } = two()
    const boom = new Error('after')
    sink.patch([rep('t1', { n: 10 })])
    expect(thrownBy(() => r.output.commit((b: Batch) => { r.owner.applyBatch(b); throw boom }))).toBe(boom)
    expect([sink.state, snapAt(r, L)[0]]).toEqual(['anchored', { n: 10 }])
  })
})

describe('SK28: misuse', () => {
  // ruling P20
  const NAME = 'SK28 SK32 detach, assign and patch of a sink from its own form, inside its call, are reentrant'

  it(`${NAME}: the form catches what each throws`, () => {
    const r = setup()
    const caught: any[] = []
    let inside = false
    const sink = r.output.sink(L, (_key: string, row: unknown) => {
      if (!inside) {
        inside = true
        caught.push(thrownBy(() => sink.assign(st())))
        caught.push(thrownBy(() => sink.patch([])))
        caught.push(thrownBy(() => sink.detach()))
      }
      return row
    })
    sink.assign(st(['t1', { n: 1 }]))
    expect(caught.map(e => [e?.name, e?.kind])).toEqual([
      ['ProjectionOutputError', 'reentrant'],
      ['ProjectionOutputError', 'reentrant'],
      ['ProjectionOutputError', 'reentrant'],
    ])
    expect(sink.state).toBe('anchored')
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })

  it(`${NAME}: a form that lets the error out`, () => {
    const r = setup()
    let detach = false
    const sink = r.output.sink(L, (_key: string, row: unknown) => {
      if (detach) sink.detach()
      return row
    })
    sink.assign(st(['t1', { n: 1 }]))
    r.output.commit()
    detach = true
    const e = outputError(() => sink.patch([add('t2', { n: 2 }, 't1')]))
    expect([e.kind, sink.state, r.output.pending]).toEqual(['reentrant', 'anchored', 0])
    detach = false
    sink.patch([add('t2', { n: 2 }, 't1')])
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }, { n: 2 }])
  })

  it(`${NAME}: a form that detaches another sink is not refused`, () => {
    const r = setup()
    const other = r.output.sink('/other')
    let thrown: unknown = 'not called'
    const sink = r.output.sink(L, (_key: string, row: unknown) => {
      thrown = thrownBy(() => other.detach())
      return row
    })
    sink.assign(st(['t1', { n: 1 }]))
    expect([thrown, other.state, sink.state]).toEqual([undefined, 'detached', 'anchored'])
  })

  it.each(['commit', 'reset'] as const)('SK28 %s called from a form, while a sink is inside a call, is reentrant', name => {
    const r = setup()
    let caught: any
    const sink = r.output.sink(L, (_key: string, row: unknown) => {
      caught = thrownBy(() => r.output[name]())
      return row
    })
    sink.assign(st(['t1', { n: 1 }]))
    expect([caught?.name, caught?.kind]).toEqual(['ProjectionOutputError', 'reentrant'])
    r.output.commit()
    expect(snapAt(r, L)).toEqual([{ n: 1 }])
  })
})
