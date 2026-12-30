/**
 * A step asked from the `onError` of a free container while Crafter empties its queue is a root step taken at once
 * (core.ts: `transaction`, `drain`). What DV25 (2) of @warfog/projections rests on: the landing that waited is made
 * there (spec/VIEWS.md, "Not verified").
 */
import { createFreeContainer } from '../src'
import type { ReadonlyBatch } from '../src'

const SIGNAL = Symbol('signal')

function free(onSignal: (owner: any) => void) {
  const errors: unknown[] = []
  const owner: any = createFreeContainer<any>({
    input: { a: 0, b: 0 },
    origin: 'repr',
    onError: (e: unknown) => {
      if (e === SIGNAL) onSignal(owner)
      else errors.push(e)
    },
  })
  const batches: ReadonlyBatch[] = []
  owner.container.subscribe((b: ReadonlyBatch) => { batches.push(b) })
  return { owner, c: owner.container, errors, batches }
}

/** Asked during a wake, so it waits in Crafter's queue, is refused there and reaches `onError`. */
const signal = (owner: any): void => { owner.writeStep([], () => { throw SIGNAL }) }

const writes: Array<[string, (owner: any) => void]> = [
  ['reconcile', owner => { owner.reconcile({ a: 1, b: 0 }) }],
  ['writeStep', owner => { owner.writeStep([{ op: 'replace', path: '/a', value: 1 }], () => ({ a: 1, b: 0 })) }],
]

describe('a step asked from onError while Crafter empties its queue', () => {
  it.each(writes)('%s there is taken at once: content, number and listeners before it returns', (_name, write) => {
    const trace: unknown[] = []
    const rig = free(owner => {
      const c = owner.container
      trace.push(['before', c.root.a, c.batchId])
      write(owner)
      trace.push(['after', c.root.a, c.batchId, rig.batches.length])
    })
    let asked = false
    rig.c.autorun(() => {
      if (asked) return
      asked = true
      signal(rig.owner)
      // queued behind the signal: it runs once `onError` has returned, and finds the write made
      rig.owner.writeStep([], () => { trace.push(['next in the queue', rig.c.root.a]); return { a: rig.c.root.a, b: 0 } })
      trace.push(['end of the run', rig.c.root.a, rig.c.batchId])
    })
    trace.push(['returned', rig.c.root.a])

    expect(trace).toEqual([
      ['end of the run', 0, 0],
      ['before', 0, 0],
      ['after', 1, 1, 1],
      ['next in the queue', 1],
      ['returned', 1],
    ])
    expect(rig.errors).toEqual([])
  })

  it('a refused step asked there throws to its caller, as a direct call does', () => {
    const boom = new Error('entry')
    let thrown: unknown
    const rig = free(owner => {
      try {
        owner.writeStep([], () => { throw boom })
      } catch (e) {
        thrown = e
      }
    })
    let asked = false
    rig.c.autorun(() => {
      if (asked) return
      asked = true
      signal(rig.owner)
    })

    expect(thrown).toBe(boom)
    expect([rig.errors, rig.c.batchId]).toEqual([[], 0])
  })

  it('a reader woken by that step is queued again, and its write lands before the outermost call returns', () => {
    const trace: unknown[] = []
    const rig = free(owner => {
      owner.reconcile({ a: 1, b: 0 })
      trace.push(['onError returns', owner.container.root.b])
    })
    let woken = false
    rig.c.subscribe(() => {
      if (woken) return
      woken = true
      rig.owner.reconcile({ a: 1, b: 2 })
      trace.push(['in the listener', rig.c.root.b])
    })
    let asked = false
    rig.c.autorun(() => {
      if (asked) return
      asked = true
      signal(rig.owner)
    })
    trace.push(['returned', rig.c.root.b])

    expect(trace).toEqual([['in the listener', 0], ['onError returns', 0], ['returned', 2]])
    expect([rig.errors, rig.c.batchId]).toEqual([[], 2])
  })
})
