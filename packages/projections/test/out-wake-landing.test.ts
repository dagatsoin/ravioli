/**
 * DV25 (spec/VIEWS.md, part "API"): the premise, at the adapter. A landing asked while the representation's container
 * wakes is queued by Crafter; `commitWith` sees the number unmoved, resets the output and throws `reentrant`, and the
 * queued step is refused when it runs, so the rows are lost (SK39, 5; rulings P33, I8). These tests pin what the
 * adapter does today: the reason why Ravioli must not ask for a landing there. A real free container, the sinks called
 * by hand.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { Batch } from '@warfog/crafter'
import { attachRepresentation, ProjectionOutputError } from '../src/adapters/representation'
import type { PlaceSink } from '../src/adapters/representation'
import { rep, rowNode, snapAt, st, thrownBy } from './out-rig'

interface Wake {
  r: any
  open: PlaceSink
  errors: any[]
  /** calls of the entry handed to the landing under test */
  calls: () => number
  /** the landing under test: the entry of Ravioli, counted */
  land: () => unknown
}

/** `/open` with the rows t1 and t2, landed, and `title` 'before'. */
function two(): Wake {
  const errors: any[] = []
  const owner: any = createFreeContainer<any>({ input: { title: 'before' }, origin: 'repr', onError: (e: unknown) => { errors.push(e) } })
  const c = owner.container
  const counts = { writeStep: 0, reconcile: 0 }
  const output = attachRepresentation({
    container: c,
    applyBatch: (batch: Batch) => { owner.applyBatch(batch) },
    reconcile: (entry: any) => { counts.reconcile++; owner.reconcile(entry) },
    writeStep: (patches: Batch['patches'], entry: () => any) => { counts.writeStep++; owner.writeStep(patches, entry) },
  })
  const open = output.sink('/open')
  open.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
  output.commit()
  let calls = 0
  const land = (): unknown => output.commitWith(() => { calls++; return { title: 'after', open: open.carried() } })
  return { r: { owner, c, output, counts }, open, errors, calls: () => calls, land }
}

const expectReentrant = (e: unknown): void => {
  expect(e).toBeInstanceOf(ProjectionOutputError)
  expect((e as ProjectionOutputError).kind).toBe('reentrant')
}

describe('DV25 premise: a landing asked during a wake of the representation\'s container loses its rows', () => {
  it('DV25 premise: commitWith from the first run of an autorun throws reentrant, and the queued step lands nothing', () => {
    const { r, open, errors, calls, land } = two()
    const t1 = rowNode(r, '/open', 't1')
    const number = r.c.batchId
    open.patch([rep('t1', { n: 10 })])
    let thrown: unknown
    let inside: unknown
    r.c.autorun(() => {
      thrown = thrownBy(land)
      // the step is still in Crafter's queue
      inside = [r.counts.writeStep, errors.length, r.output.pending, open.state]
    })

    expectReentrant(thrown)
    expect(inside).toEqual([1, 0, 0, 'unanchored'])
    // the drain ran the queued step: the handed function refused it, the patches undone with it
    expect(errors.length).toBe(1)
    expectReentrant(errors[0])
    expect([calls(), r.c.batchId, r.c.root.title]).toEqual([0, number, 'before'])
    expect(snapAt(r, '/open')).toEqual([{ n: 1 }, { n: 2 }])
    expect(rowNode(r, '/open', 't1')).toBe(t1)
    expect([r.output.pending, open.state]).toEqual([0, 'unanchored'])
  })

  const woken: Array<[string, (c: any, row: () => unknown, run: () => void) => void]> = [
    ['a subscribe listener', (c, _row, run) => { c.subscribe(run) }],
    ['the onInvalidate of a tracker', (c, row, run) => { c.tracker(run).track(row) }],
  ]

  it.each(woken)('DV25 premise: commitWith from %s woken by a landing loses its rows; the landing that woke it stands', (_name, wake) => {
    const { r, open, errors, calls, land } = two()
    let done = false
    let thrown: unknown
    let seen: unknown
    wake(r.c, () => rowNode(r, '/open', 't2').n, () => {
      if (done) return
      done = true
      seen = rowNode(r, '/open', 't2').n
      open.patch([rep('t1', { n: 10 })])
      thrown = thrownBy(land)
    })
    const number = r.c.batchId
    open.patch([rep('t2', { n: 20 })])
    r.output.commitWith(() => ({ title: 'woke', open: open.carried() }))

    expect([done, seen]).toEqual([true, 20])
    expectReentrant(thrown)
    expect(errors.length).toBe(1)
    expectReentrant(errors[0])
    // the outer landing only: one number, its title, its row; the row of the reader is lost
    expect([r.counts.writeStep, calls(), r.c.batchId, r.c.root.title]).toEqual([2, 0, number + 1, 'woke'])
    expect(snapAt(r, '/open')).toEqual([{ n: 1 }, { n: 20 }])
    expect([r.output.pending, open.state]).toEqual([0, 'unanchored'])
  })

  it('DV25 premise, control: nothing pending, commitWith from the first run of an autorun: the queued reconcile does land', () => {
    const { r, open, errors, calls, land } = two()
    const number = r.c.batchId
    let thrown: unknown
    let answered: unknown
    let inside: unknown
    let done = false
    r.c.autorun(() => {
      // what it reads changes when the queued write lands: the second run asks for nothing
      if (done) return
      done = true
      thrown = thrownBy(() => { answered = land() })
      inside = [calls(), r.c.batchId, r.c.root.title]
    })

    expect([thrown, answered]).toEqual([undefined, null])
    // the entry was asked at once, the write waited for the end of the run
    expect(inside).toEqual([1, number, 'before'])
    expect([r.counts.reconcile, r.counts.writeStep, r.c.batchId, r.c.root.title]).toEqual([1, 0, number + 1, 'after'])
    expect(snapAt(r, '/open')).toEqual([{ n: 1 }, { n: 2 }])
    expect([errors, open.state]).toEqual([[], 'anchored'])
  })
})
