/**
 * DV25, cases 2 and 4, "Not verified" (spec/VIEWS.md, part "API"): a landing that waited is made from Crafter's queue,
 * and the readers it wakes flush and stage inside its wake (ruling P34). The wait is played by hand, as DV25 describes
 * it: a queued write of the owner whose entry throws a token, and the landing made from `onError`.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { Batch } from '@warfog/crafter'
import { attachRepresentation, ProjectionOutputError } from '../src/adapters/representation'
import type { PlaceSink } from '../src/adapters/representation'
import { rep, rowNode, snapAt, st, thrownBy } from './out-rig'

const WAITED = Symbol('waited')

interface Chain {
  r: any
  open: PlaceSink
  errors: any[]
  /** asks for `run` at the end of the wake phase in progress (at once when nothing wakes) */
  later: (run: () => void) => void
  land: (title: string) => Batch | null
}

/** `/open` with the rows t1 and t2, landed, and `title` 'before'. */
function two(): Chain {
  const errors: any[] = []
  const waiting: Array<() => void> = []
  const owner: any = createFreeContainer<any>({
    input: { title: 'before' },
    origin: 'repr',
    onError: (e: unknown) => {
      if (e === WAITED) waiting.shift()!()
      else errors.push(e)
    },
  })
  const c = owner.container
  const output = attachRepresentation(owner)
  const open = output.sink('/open')
  open.assign(st(['t1', { n: 1 }], ['t2', { n: 2 }]))
  output.commit()
  const later = (run: () => void): void => {
    waiting.push(run)
    owner.writeStep([], () => { throw WAITED })
  }
  const land = (title: string): Batch | null => output.commitWith(() => ({ title, open: open.carried() }))
  return { r: { owner, c, output }, open, errors, later, land }
}

/** The first chain, taken from the first run of an autorun: its landing waits for the end of that run. */
function firstChain({ r, open, later, land }: Chain): void {
  r.c.autorun(() => {
    open.patch([rep('t1', { n: 10 })])
    later(() => { land('first') })
  })
}

describe('DV25 (4): a chain inside the wake of a landing that waited', () => {
  it('DV25 (4) P34 the reader stages there and its landing waits in turn: both chains land, nothing to onError', () => {
    const chain = two()
    const { r, open, errors, later, land } = chain
    const trace: unknown[] = []
    let done = false
    r.c.subscribe(() => {
      if (done) return
      done = true
      const number = r.c.batchId
      // allowed: no reentrant from a sink call inside the wake of a landing
      trace.push(thrownBy(() => open.patch([rep('t2', { n: 20 })])), r.output.pending > 0, open.state)
      later(() => { trace.push('second lands'); land('second') })
      // its landing waits: nothing moved yet
      trace.push(r.c.batchId - number, r.c.root.title)
    })
    const number = r.c.batchId
    firstChain(chain)

    expect(trace).toEqual([undefined, true, 'anchored', 0, 'first', 'second lands'])
    expect([r.c.batchId, r.c.root.title]).toEqual([number + 2, 'second'])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 20 }])
    expect([errors, r.output.pending, open.state]).toEqual([[], 0, 'anchored'])
  })

  it('DV25 (4) the reader that asks its landing at once: the stage is taken, commitWith is reentrant and the row is lost', () => {
    const chain = two()
    const { r, open, errors, land } = chain
    const t2 = rowNode(r, '/open', 't2')
    let done = false
    let staged: unknown = 'not run'
    let thrown: unknown
    r.c.subscribe(() => {
      if (done) return
      done = true
      staged = thrownBy(() => open.patch([rep('t2', { n: 20 })]))
      thrown = thrownBy(() => land('second'))
    })
    const number = r.c.batchId
    firstChain(chain)

    expect(staged).toBeUndefined()
    expect(thrown).toBeInstanceOf(ProjectionOutputError)
    expect((thrown as ProjectionOutputError).kind).toBe('reentrant')
    expect([errors.length, (errors[0] as ProjectionOutputError).kind]).toEqual([1, 'reentrant'])
    // the landing that waited stands; the chain of the reader landed nothing
    expect([r.c.batchId, r.c.root.title]).toEqual([number + 1, 'first'])
    expect(snapAt(r, '/open')).toEqual([{ n: 10 }, { n: 2 }])
    expect(rowNode(r, '/open', 't2')).toBe(t2)
    expect([r.output.pending, open.state]).toEqual([0, 'unanchored'])
  })
})
