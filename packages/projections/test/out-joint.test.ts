/**
 * The joint write (spec/VIEWS.md, part "Output", SK34, SK38 to SK40). The named test of SK40 was written with the tests of
 * lot L3b and is red until L3d, on its own assertion once the surface of the output exists. It is never skipped, marked
 * todo, deleted, nor rewritten to expect two runs or two transactions (SK40); no version ships while it is red. The other
 * cases are the test commit of L3d (ruling P17): a real free container, the sinks called by hand, the owner's entry written
 * here with `carried()` at each place.
 */
import { createFreeContainer, CrafterError } from '@warfog/crafter'
import type { Batch, FreeOwner, ReadonlyBatch } from '@warfog/crafter'
import { attachRepresentation, ProjectionOutputError } from '../src/adapters/representation'
import type { OwnerSurface, PlaceSink } from '../src/adapters/representation'
import { add, idsAt, mv, num, order, outputError, rep, replicaOf, rm, rowNode, snapAt, st, thrownBy, watch } from './out-rig'
import type { Rig } from './out-rig'

it('SK40: a reader of a projected row and of a field written by the transformation function wakes once per step', () => {
  const owner: any = createFreeContainer<any>({ input: { title: 'before' }, origin: 'repr' })
  const c = owner.container
  const output = attachRepresentation(owner)
  const sink = output.sink('/open')
  sink.assign({ $list: [{ $id: 't1', value: { label: 'old' } }] })
  output.commit()

  const seen: unknown[] = []
  c.autorun(() => { seen.push([c.root.title, c.root.open.getById('/open/t1').label]) })
  const batches: unknown[] = []
  c.subscribe((b: unknown) => { batches.push(b) })
  const number = c.batchId

  sink.patch([{ op: 'replace', path: '/t1', value: { label: 'new' } }])
  output.commitWith(() => ({ title: 'after', open: sink.carried() }))

  expect(seen).toEqual([['before', 'old'], ['after', 'new']])
  expect(c.batchId).toBe(number + 1)
  expect(batches.length).toBe(1)
})

// ---- the rig of the other cases --------------------------------------------------------------------------------------

interface Joint extends Rig {
  counts: { hydrations: number; applyBatch: number; reconcile: number; writeStep: number }
}

interface JointOptions { input?: any; hydration?: any; noJoint?: boolean; onError?: (e: unknown) => void }

/** A real free container behind an owner that counts its writes; `noJoint` leaves `writeStep` out. */
function joint(options: JointOptions = {}): Joint {
  const { hydration, noJoint, onError } = options
  const owner: any = hydration !== undefined
    ? createFreeContainer<any>({ hydration, onError })
    : createFreeContainer<any>({ input: options.input ?? { title: 'before' }, origin: 'repr', onError })
  const c = owner.container
  const counts = { hydrations: 0, applyBatch: 0, reconcile: 0, writeStep: 0 }
  const surface: any = {
    container: c,
    applyBatch(batch: Batch) { counts.applyBatch++; owner.applyBatch(batch) },
    reconcile(entry: any) { counts.reconcile++; owner.reconcile(entry) },
  }
  if (noJoint !== true) {
    surface.writeStep = (patches: Batch['patches'], entry: () => any) => { counts.writeStep++; owner.writeStep(patches, entry) }
  }
  const output = attachRepresentation(surface)
  const batches: ReadonlyBatch[] = []
  c.subscribe((b: ReadonlyBatch) => { batches.push(b) })
  return { owner, c, output, batches, counts }
}

/** The entry of the owner: a `title`, and at each place what its sink carries (SK34). */
const entryOf = (title: string, sinks: Record<string, PlaceSink>) => (): any => {
  const out: any = { title }
  for (const key of Object.keys(sinks)) {
    const held = sinks[key].carried()
    if (held !== undefined) out[key] = held
  }
  return out
}

/** `/open` with the rows t1 and t2, landed, and `title` 'before'. */
function two(options: JointOptions = {}): { r: Joint; open: PlaceSink } {
  const r = joint(options)
  const open = r.output.sink('/open')
  open.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
  r.output.commit()
  r.batches.length = 0
  r.counts.applyBatch = 0
  return { r, open }
}

const opsAt = (batch: ReadonlyBatch, path: string): string[] =>
  (batch.patches as any[]).filter(p => p.path === path).map(p => p.op)

// ---- SK38 ------------------------------------------------------------------------------------------------------------

describe('SK38: commitWith, the one write of a chain', () => {
  it('SK38 SK34 a first build in a joint landing: entry reads carried after the patches; one add of each place, no remove', () => {
    const r = joint()
    const open = r.output.sink('/open')
    const n = r.output.sink('/n')
    open.assign(st(['t1', { n: 1 }]))
    n.assign(2)
    const inside: any[] = []
    const number = r.c.batchId
    r.output.commitWith(() => {
      inside.push([open.carried(), n.carried()])
      return entryOf('after', { open, n })()
    })
    expect(inside.length).toBe(1)
    expect(inside[0][0]).toBe(r.c.root.open)
    expect(inside[0][1]).toBe(2)
    expect(r.c.getSnapshot()).toEqual({ title: 'after', open: [{ n: 1 }], n: 2 })
    expect([r.batches.length, r.c.batchId]).toEqual([1, number + 1])
    expect([opsAt(r.batches[0], '/open'), opsAt(r.batches[0], '/n')]).toEqual([['add'], ['add']])
    expect((r.batches[0].patches as any[]).filter(p => p.op === 'remove')).toEqual([])

    n.patch([num(3)])
    let carried: unknown
    r.output.commitWith(() => { carried = n.carried(); return entryOf('again', { open, n })() })
    expect([carried, r.c.root.n, r.c.root.title]).toEqual([3, 3, 'again'])
  })

  it('SK38 SK18 the rows are the same objects after a joint landing, and a reader of another row does not run', () => {
    const { r, open } = two()
    const t1 = rowNode(r, '/open', 't1')
    const t2 = rowNode(r, '/open', 't2')
    const other = watch(r, () => rowNode(r, '/open', 't2').n)
    open.patch([rep('t1', { n: 10 })])
    r.output.commitWith(entryOf('after', { open }))
    expect([snapAt(r, '/open'), r.c.root.title]).toEqual([[{ n: 10 }, { n: 2 }], 'after'])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect(rowNode(r, '/open', 't2')).toBe(t2)
    expect(other.runs).toBe(1)
  })

  it('SK38 SK37 equal to the two writes: a twin that lands commit() then owner.reconcile(entry)', () => {
    const run = (land: (r: Joint, open: PlaceSink) => void): { r: Joint; open: PlaceSink } => {
      const rig = two()
      rig.open.patch([add('t3', { n: 3 }, null), rm('t2'), rep('t1', { n: 10 })])
      land(rig.r, rig.open)
      return rig
    }
    const one = run((r, open) => { r.output.commitWith(entryOf('after', { open })) })
    const twin = run((r, open) => { r.output.commit(); r.owner.reconcile(entryOf('after', { open })()) })
    expect(one.r.c.getSnapshot()).toEqual(twin.r.c.getSnapshot())
    expect(idsAt(one.r, '/open')).toEqual(idsAt(twin.r, '/open'))
    expect([one.r.batches.length, twin.r.batches.length]).toEqual([1, 2])
  })

  it('SK38 SK37 a replica fed by subscribe has the hydration of the container after each joint landing', () => {
    const { r, open } = two()
    const replica = replicaOf(r)
    open.patch([add('t3', { n: 3 }, 't2')])
    r.output.commitWith(entryOf('one', { open }))
    replica.check()
    open.patch([rm('t1'), rep('t3', { n: 30 })])
    r.output.commitWith(entryOf('two', { open }))
    replica.check()
    expect([r.batches.length, r.c.getSnapshot()]).toEqual([2, { title: 'two', open: [{ n: 2 }, { n: 30 }] }])
  })

  it.each([0, 2])('SK38 SK21 SK37 it answers the batch of the sinks, the listeners receive Crafter\'s of the same id (epoch %p)', epoch => {
    const source = createFreeContainer<any>({ input: { title: 'before' }, origin: 'src' })
    const state = source.container.getHydration().state
    const run = (): { r: Joint; open: PlaceSink; n: PlaceSink } => {
      const r = joint({ hydration: { batch: 5, epoch, state } })
      const open = r.output.sink('/open')
      const n = r.output.sink('/n')
      n.assign(1)
      open.assign(st(['t1', { n: 1 }]))
      return { r, open, n }
    }
    const one = run()
    const twin = run()
    const answered = one.r.output.commitWith(entryOf('after', { open: one.open, n: one.n }))
    const projections = twin.r.output.commit()
    expect(answered).toEqual(projections)
    expect([answered!.id, answered!.epoch]).toEqual([6, epoch === 0 ? undefined : epoch])
    expect(opsAt(answered!, '/title')).toEqual([])
    expect([one.r.batches.length, one.r.batches[0].id]).toEqual([1, 6])
    expect(opsAt(one.r.batches[0], '/title')).toEqual(['replace'])
  })

  it('SK38 SK24 one write of the owner: writeStep, and neither applyBatch nor reconcile', () => {
    const { r, open } = two()
    open.patch([rep('t1', { n: 10 })])
    r.output.commitWith(entryOf('after', { open }))
    expect([r.counts.writeStep, r.counts.applyBatch, r.counts.reconcile]).toEqual([1, 0, 0])
    expect(r.output.pending).toBe(0)
  })

  it('SK38 nothing pending: the entry is reconciled alone, one batch, and commitWith answers null', () => {
    const { r, open } = two()
    const answered = r.output.commitWith(entryOf('after', { open }))
    expect([answered, r.c.root.title, r.batches.length]).toEqual([null, 'after', 1])
    expect([r.counts.writeStep, r.counts.applyBatch, r.counts.reconcile]).toEqual([0, 0, 1])
    const again = r.output.commitWith(entryOf('after', { open }))
    expect([again, r.batches.length, r.counts.reconcile]).toEqual([null, 1, 2])
  })

  it('SK38 nothing pending: what the entry throws is thrown as it is, and so is the refusal of its content', () => {
    const { r } = two()
    const boom = new Error('entry')
    expect(thrownBy(() => r.output.commitWith(() => { throw boom }))).toBe(boom)
    const refused = thrownBy(() => r.output.commitWith(() => ({ bad: [{ $id: 'z' }, { $id: 'z' }] })))
    expect(refused).toBeInstanceOf(CrafterError)
    expect(refused.code).toBe('INVALID_VALUE')
  })

  it('SK38 SK28 commitWith from a form, inside the call of a sink, is reentrant and calls no entry', () => {
    const r = joint()
    let calls = 0
    const open = r.output.sink('/open', (_key, row) => {
      r.output.commitWith(() => { calls++; return { title: 'after' } })
      return row
    })
    const number = r.c.batchId
    expect(outputError(() => open.assign(st(['t1', { n: 1 }]))).kind).toBe('reentrant')
    expect([calls, r.c.batchId, r.output.pending]).toEqual([0, number, 0])
  })

  it('SK38 an owner with no writeStep: no-joint, nothing written, the pending batch and the mirrors stand', () => {
    const { r, open } = two({ noJoint: true })
    open.patch([rep('t1', { n: 10 })])
    const pending = r.output.pending
    const number = r.c.batchId
    let calls = 0
    const entry = (): any => { calls++; return entryOf('after', { open })() }
    expect(outputError(() => r.output.commitWith(entry)).kind).toBe('no-joint')
    expect(calls).toBe(0)
    expect([r.c.batchId, r.batches.length, r.counts.applyBatch, r.counts.reconcile]).toEqual([number, 0, 0, 0])
    expect([r.output.pending, open.state]).toEqual([pending, 'anchored'])
    r.output.commit()
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
  })

  it('SK38 an owner with no writeStep and nothing pending: no-joint, entry not called, nothing reconciled', () => {
    const { r, open } = two({ noJoint: true })
    const number = r.c.batchId
    let calls = 0
    const entry = (): any => { calls++; return entryOf('after', { open })() }
    expect(outputError(() => r.output.commitWith(entry)).kind).toBe('no-joint')
    expect([calls, r.c.batchId, r.c.root.title, r.batches.length]).toEqual([0, number, 'before', 0])
    expect([r.counts.reconcile, r.counts.applyBatch, open.state]).toEqual([0, 0, 'anchored'])
  })

  it('SK38 SK26 a sink call that threw staged nothing: the others and the entry land in one step, a reader runs once', () => {
    const r = joint()
    const open = r.output.sink('/open')
    const bad = r.output.sink('/bad')
    const n = r.output.sink('/n')
    open.assign(st(['t1', { n: 1 }]))
    bad.assign(st(['u1', { n: 1 }]))
    n.assign(1)
    r.output.commit()
    r.batches.length = 0
    const reader = watch(r, () => [r.c.root.title, rowNode(r, '/open', 't1').n, r.c.root.n])
    open.patch([rep('t1', { n: 2 })])
    expect(outputError(() => bad.patch([rep('u1', { n: NaN })])).kind).toBe('unwritable')
    n.patch([num(2)])
    r.output.commitWith(entryOf('after', { open, bad, n }))
    expect([reader.runs, reader.last, r.batches.length]).toEqual([2, ['after', 2, 2], 1])
    expect(snapAt(r, '/bad')).toEqual([{ n: 1 }])
  })

  it('SK38 SK37 Crafter\'s FreeOwner has writeStep and is an OwnerSurface (a type test)', () => {
    const owner: FreeOwner<any> = createFreeContainer<any>({ input: {} })
    const surface: OwnerSurface = owner
    const write: NonNullable<OwnerSurface['writeStep']> = owner.writeStep
    expect([typeof surface.writeStep, typeof write]).toEqual(['function', 'function'])
  })
})

// ---- SK28 inside entry (ruling P34) -----------------------------------------------------------------------------------

/** A call that writes or lands, made while `commitWith` runs `entry`, and caught there. */
const insideEntry: Array<[string, (r: Joint, open: PlaceSink, other: PlaceSink) => unknown]> = [
  ['an assign of another unanchored sink', (_r, _open, other) => other.assign(st(['u1', { n: 1 }]))],
  ['commit', r => r.output.commit()],
  ['reset', r => r.output.reset()],
  ['commitWith', (r, open) => r.output.commitWith(entryOf('inner', { open }))],
]

const isReentrant = (e: any): void => {
  expect(e).toBeInstanceOf(ProjectionOutputError)
  expect(e.kind).toBe('reentrant')
}

describe('SK38 SK28: while commitWith runs entry, a call that writes or lands is reentrant (ruling P34)', () => {
  it('SK38 SK28 a patch from inside entry is reentrant; the entry then throws (case 4): the patches pending and the mirror are as before', () => {
    const { r, open } = two()
    const t1 = rowNode(r, '/open', 't1')
    const t2 = rowNode(r, '/open', 't2')
    open.patch([rep('t1', { n: 10 })])
    const pending = r.output.pending
    const number = r.c.batchId
    const boom = new Error('transformation')
    let inner: unknown
    const e = thrownBy(() => r.output.commitWith(() => {
      inner = thrownBy(() => open.patch([rep('t2', { n: 20 })]))
      throw boom
    }))
    isReentrant(inner)
    expect(e).toBe(boom)
    expect([r.c.batchId, r.output.pending, open.state]).toEqual([number, pending, 'anchored'])

    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.output.pending]).toEqual([1, 0])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
    open.patch([rep('t2', { n: 21 })])
    r.output.commitWith(entryOf('next', { open }))
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 21 }])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect(rowNode(r, '/open', 't2')).toBe(t2)
  })

  it('SK38 SK28 a patch from inside entry is reentrant; the entry answers (case 1): the landing is as without it', () => {
    const { r, open } = two()
    open.patch([rep('t1', { n: 10 })])
    const number = r.c.batchId
    let inner: unknown
    r.output.commitWith(() => {
      inner = thrownBy(() => open.patch([rep('t2', { n: 20 })]))
      return entryOf('after', { open })()
    })
    isReentrant(inner)
    expect([r.batches.length, r.c.batchId, r.output.pending, open.state]).toEqual([1, number + 1, 0, 'anchored'])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
  })

  it('SK38 SK28 the reentrant error that entry lets out is the entry\'s fault (case 4), thrown as it is', () => {
    const { r, open } = two()
    open.patch([rep('t1', { n: 10 })])
    const pending = r.output.pending
    const number = r.c.batchId
    isReentrant(thrownBy(() => r.output.commitWith(() => {
      open.patch([rep('t2', { n: 20 })])
      return entryOf('after', { open })()
    })))
    expect([r.c.batchId, r.batches.length, r.c.root.title]).toEqual([number, 0, 'before'])
    expect([r.output.pending, open.state]).toEqual([pending, 'anchored'])
    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.output.pending]).toEqual([1, 0])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
  })

  it.each(insideEntry)('SK38 SK28 %s from inside entry is reentrant and changes nothing', (_name, act) => {
    const { r, open } = two()
    const other = r.output.sink('/other')
    open.patch([rep('t1', { n: 10 })])
    const number = r.c.batchId
    let inner: unknown
    r.output.commitWith(() => {
      inner = thrownBy(() => act(r, open, other))
      return entryOf('after', { open })()
    })
    isReentrant(inner)
    expect([r.batches.length, r.c.batchId, r.output.pending]).toEqual([1, number + 1, 0])
    expect([open.state, other.state]).toEqual(['anchored', 'unanchored'])
    expect(r.c.getSnapshot()).toEqual({ title: 'after', open: [{ n: 10 }, { n: 2 }] })
  })

  it('SK38 SK28 nothing pending: a patch from inside entry is reentrant, nothing staged and nothing reconciled', () => {
    const { r, open } = two()
    const number = r.c.batchId
    isReentrant(thrownBy(() => r.output.commitWith(() => {
      open.patch([rep('t1', { n: 10 })])
      return entryOf('after', { open })()
    })))
    expect([r.c.batchId, r.c.root.title, r.output.pending]).toEqual([number, 'before', 0])
    open.patch([rep('t1', { n: 10 })])
    r.output.commitWith(entryOf('after', { open }))
    expect(r.c.getSnapshot()).toEqual({ title: 'after', open: [{ n: 10 }, { n: 2 }] })
  })

  it('SK38 SK28 commitWith inside a transaction of the container is reentrant: entry not called, the patches pending, the sink anchored; the outer step undone, the next commitWith lands them', () => {
    const { r, open } = two()
    const t1 = rowNode(r, '/open', 't1')
    open.patch([rep('t1', { n: 10 })])
    const pending = r.output.pending
    const number = r.c.batchId
    const undone = new Error('undone')
    let calls = 0
    const counted = (): any => { calls++; return entryOf('after', { open })() }
    let thrown: any
    expect(thrownBy(() => r.owner.writeStep([], () => {
      thrown = thrownBy(() => r.output.commitWith(counted))
      throw undone
    }))).toBe(undone)

    isReentrant(thrown)
    expect(calls).toBe(0)
    expect([r.c.batchId, r.batches.length]).toEqual([number, 0])
    expect([r.output.pending, open.state]).toEqual([pending, 'anchored'])
    expect(snapAt(r, '/open')).toEqual([{ n: 1 }, { n: 2 }])

    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.c.root.title, r.output.pending]).toEqual([1, 'after', 0])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
  })
})

// ---- SK39 ------------------------------------------------------------------------------------------------------------

/** An entry at fault (SK39, 4): refused by Crafter for its content, or throwing by itself. */
const faults: Array<[string, () => { entry: (good: any) => any; check: (e: any) => void }]> = [
  ['a Map whose keys are of two kinds', () => ({
    entry: good => ({ ...good, bad: new Map<any, any>([['a', 1], [2, 2]]) }),
    check: e => { expect(e).toBeInstanceOf(CrafterError); expect(e.code).toBe('INVALID_VALUE') },
  })],
  ['the same $id twice', () => ({
    entry: good => ({ ...good, bad: [{ $id: 'z' }, { $id: 'z' }] }),
    check: e => { expect(e).toBeInstanceOf(CrafterError); expect(e.code).toBe('INVALID_VALUE') },
  })],
  ['entry throws an Error', () => {
    const boom = new Error('transformation')
    return { entry: () => { throw boom }, check: e => { expect(e).toBe(boom) } }
  }],
  ['P25: entry throws a CrafterError of code BAD_PATCH, case 4 and not 3', () => {
    const boom = new CrafterError('BAD_PATCH', 'from the entry')
    return { entry: () => { throw boom }, check: e => { expect(e).toBe(boom) } }
  }],
]

describe('SK39: a joint landing that does not land', () => {
  it.each(faults)('SK39 (4) %s: thrown as it is, the patches pending, the sinks anchored; the next one lands both flushes', (_name, make) => {
    const fault = make()
    const { r, open } = two()
    const t2 = rowNode(r, '/open', 't2')
    const reader = watch(r, () => [r.c.root.title, rowNode(r, '/open', 't1').n])
    open.patch([rep('t1', { n: 10 })])
    const pending = r.output.pending
    const number = r.c.batchId

    const e = thrownBy(() => r.output.commitWith(() => fault.entry(entryOf('after', { open })())))
    fault.check(e)
    expect(e).not.toBeInstanceOf(ProjectionOutputError)
    expect([r.c.batchId, r.batches.length, r.c.root.title]).toEqual([number, 0, 'before'])
    expect([r.output.pending, open.state]).toEqual([pending, 'anchored'])

    open.patch([rep('t1', { n: 11 }), add('t3', { n: 3 }, 't2')])
    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.c.batchId, r.output.pending]).toEqual([1, number + 1, 0])
    expect(r.c.getSnapshot()).toEqual({ title: 'after', open: [{ n: 11 }, { n: 2 }, { n: 3 }] })
    expect(rowNode(r, '/open', 't2')).toBe(t2)
    expect([reader.runs, reader.last]).toEqual([2, ['after', 11]])
  })

  it('SK39 (3) a patch that does not apply: kind commit, entry not called, nothing landed; then the entry alone, assign, commitWith', () => {
    const { r, open } = two()
    const other = r.output.sink('/other')
    const n = r.output.sink('/n')
    other.assign(st(['u1', { n: 1 }]))
    n.assign(2)
    r.output.commit()
    const t1 = rowNode(r, '/open', 't1')
    const u1 = rowNode(r, '/other', 'u1')
    r.owner.reconcile({ title: 'before', open: [{ $id: '/open/t1', n: 1 }], other: r.c.root.other, n: r.c.root.n })
    open.patch([rm('t2')])
    const number = r.c.batchId
    let calls = 0
    const entry = (): any => { calls++; return entryOf('after', { open, other, n })() }

    const e = outputError(() => r.output.commitWith(entry))
    expect(e.kind).toBe('commit')
    expect((e.cause as any).code).toBe('BAD_PATCH')
    expect([calls, r.c.batchId, r.c.root.title]).toEqual([0, number, 'before'])
    expect([open.state, other.state, n.state, r.output.pending]).toEqual(['unanchored', 'unanchored', 'unanchored', 0])

    r.owner.reconcile(entry())
    expect([r.c.root.title, r.c.batchId]).toEqual(['after', number + 1])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    open.assign(st(['t1', { n: 1 }], ['t3', { n: 3 }]))
    other.assign(st(['u1', { n: 1 }]))
    n.assign(2)
    r.output.commitWith(entryOf('healed', { open, other, n }))
    expect(r.c.getSnapshot()).toEqual({ title: 'healed', open: [{ n: 1 }, { n: 3 }], other: [{ n: 1 }], n: 2 })
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect(rowNode(r, '/other', 'u1')).toBe(u1)
  })

  it('SK39 (2) a reader that throws: the joint step landed, commitWith throws that very value, the sinks stay anchored', () => {
    const { r, open } = two()
    const boom = new Error('reader')
    const stop = r.c.subscribe(() => { throw boom })
    const number = r.c.batchId
    open.patch([rep('t1', { n: 10 })])
    expect(thrownBy(() => r.output.commitWith(entryOf('after', { open })))).toBe(boom)
    expect([r.c.batchId, r.c.root.title, rowNode(r, '/open', 't1').n]).toEqual([number + 1, 'after', 10])
    expect([open.state, r.output.pending]).toEqual(['anchored', 0])
    stop()
    open.patch([rep('t1', { n: 11 })])
    r.output.commitWith(entryOf('next', { open }))
    expect([r.c.root.title, rowNode(r, '/open', 't1').n]).toEqual(['next', 11])
  })

  it('SK39 (5) commitWith from a reader of the container: reentrant, the output resets itself, and the queued step lands nothing', () => {
    const errors: any[] = []
    const { r, open } = two({ onError: e => { errors.push(e) } })
    const t1 = rowNode(r, '/open', 't1')
    const t2 = rowNode(r, '/open', 't2')
    let calls = 0
    let thrown: any
    let done = false
    r.c.subscribe(() => {
      if (done) return
      done = true
      open.patch([rep('t1', { n: 10 })])
      thrown = thrownBy(() => r.output.commitWith(() => { calls++; return entryOf('after', { open })() }))
    })
    const number = r.c.batchId
    r.owner.reconcile({ title: 'woken', open: r.c.root.open })

    expect(thrown).toBeInstanceOf(ProjectionOutputError)
    expect(thrown.kind).toBe('reentrant')
    expect([open.state, r.output.pending]).toEqual(['unanchored', 0])
    // ruling P33: the step that waited in Crafter's queue lands nothing
    expect([calls, r.c.batchId, r.c.root.title]).toEqual([0, number + 1, 'woken'])
    expect(snapAt(r, '/open')).toEqual([{ n: 1 }, { n: 2 }])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect([r.batches.length, r.counts.writeStep, errors.length]).toEqual([1, 1, 1])
    expect(errors[0]).toBeInstanceOf(ProjectionOutputError)
    expect(errors[0].kind).toBe('reentrant')

    open.assign(st(['t1', { n: 10 }], ['t2', { n: 2 }]))
    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.c.root.title, open.state]).toEqual([2, 'after', 'anchored'])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect(rowNode(r, '/open', 't2')).toBe(t2)
  })

  // a source that is reordered under a sorted view re-places rows that do not change place in the end
  it.each<[string, any[]]>([
    ['a move of a row to where it is', [mv('t2', 't1')]],
    ['moves that undo one another', [mv('t1', 't3'), mv('t2', 't1'), mv('t3', 't2')]],
    ['a reorder to the order in place', [order('t1', 't2', 't3')]],
  ])('SK39 (5) SK38 %s, with an entry equal to the content: no error, no batch, nothing changes', (_what, patches) => {
    const r = joint()
    const open = r.output.sink('/open')
    open.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }], ['t3', { n: 3 }]))
    r.output.commitWith(entryOf('before', { open }))
    r.batches.length = 0
    const number = r.c.batchId
    const nodes = ['t1', 't2', 't3'].map(k => rowNode(r, '/open', k))
    const reader = watch(r, () => r.c.root.open.at(0).n)
    const replica = replicaOf(r)

    open.patch(patches)
    let calls = 0
    const answered = r.output.commitWith(() => { calls++; return entryOf('before', { open })() })

    // ruling P35: the number of the batch it made was never taken
    expect(answered).toBeNull()
    expect([calls, r.batches.length, r.c.batchId, reader.runs]).toEqual([1, 0, number, 1])
    expect(r.c.getSnapshot()).toEqual({ title: 'before', open: [{ n: 1 }, { n: 2 }, { n: 3 }] })
    expect([open.state, r.output.pending]).toEqual(['anchored', 0])
    ;['t1', 't2', 't3'].forEach((k, i) => expect(rowNode(r, '/open', k)).toBe(nodes[i]))
    replica.check()

    // the output is whole: the next landing is one batch
    open.patch([rep('t1', { n: 10 })])
    r.output.commitWith(entryOf('after', { open }))
    expect([r.batches.length, r.c.batchId]).toEqual([1, number + 1])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }, { n: 3 }])
    replica.check()
  })
})
