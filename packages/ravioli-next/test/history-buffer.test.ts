/**
 * Time travel, lot 1: what the buffer holds (spec/TIME-TRAVEL.md, TL6): the batches of the steps of the path, and no more.
 */
import { setFlagsFromString } from 'v8'
import { runInNewContext } from 'vm'
import { Timeline } from '../src/history'
import { hist } from './history-rig'
import { getSnapshot, quiet, settle } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

setFlagsFromString('--expose-gc')
const gc: () => void = runInNewContext('gc')

// the `lib` of the package is es2019: the type of `WeakRef` is not in it
declare const WeakRef: new <T extends object>(target: T) => { deref(): T | undefined }

/** The acts of an open history, which a `Timeline` alone never calls. */
const acts: any = {}

describe('the batches the buffer holds', () => {
  it('[TL6] a step pushed out of a full buffer releases its batch once the batch of the new step is there', async () => {
    const { f } = hist(2)
    const batches: Array<{ deref(): unknown }> = []
    f.container.subscribe((b: any) => { batches.push(new WeakRef(b)) })
    const alive = async (): Promise<boolean[]> => {
      // a `WeakRef` keeps its target until the end of the job that made or read it
      await settle()
      await new Promise(resolve => setTimeout(resolve, 0))
      gc()
      return batches.map(b => b.deref() !== undefined)
    }

    await f.actions.setCount(1)
    const first = getSnapshot(f.model)
    await f.actions.setCount(2)
    expect(await alive()).toEqual([true, true])
    await f.actions.setCount(3)
    expect(await alive()).toEqual([false, true, true])
    await f.actions.setCount(4)
    expect(await alive()).toEqual([false, false, true, true])

    // the two that are held are those of the path
    f.rewindTo(2)
    expect(f.model.count).toBe(2)
    expect(first.count).toBe(1)
  })

  it('[TL6] a step of the path with no batch: an internal error that names the step, not an undefined batch', () => {
    // no public path leaves a step of the path without its batch: the `Timeline` alone, its batch never delivered
    const atom = { reportObserved: () => undefined, reportChanged: () => undefined }
    const container: any = { createAtom: () => atom, subscribe: () => () => undefined }
    const timeline = new Timeline(container, 4, [], acts)
    timeline.push([])
    expect(() => timeline.batchAt(1)).toThrow('[RAVIOLI] internal error: the step 1 of the history has no batch')
  })

  it('[TL6, TL11] a drop given back by a failed fork leaves the buffer as it was: the last push can still be taken back whole', () => {
    // no documented call makes a fork fail after its drop, and no public read sees the difference: the `Timeline` alone,
    // with the `drop` and `undrop` of a landing that does not commit
    const atom = { reportObserved: () => undefined, reportChanged: () => undefined }
    const container: any = { createAtom: () => atom, subscribe: () => () => undefined }
    const timeline = new Timeline(container, 2, ['zero'], acts)
    for (const state of ['one', 'two', 'three']) timeline.push([state]) // the third push moves the base to step 1
    timeline.undrop(timeline.drop(2)!)
    expect([timeline.oldest, timeline.length, timeline.tip]).toEqual([1, 2, 3])
    timeline.unpush()
    expect([timeline.oldest, timeline.length, timeline.tip]).toEqual([0, 2, 2])
    expect([0, 1, 2].map(step => timeline.statesAt(step))).toEqual([['zero'], ['one'], ['two']])
    expect(timeline.statesBefore(0)).toEqual([])
  })

  it('[TL28] the stamp of a fork kept by an entry: given back what it held, never kept at the oldest, held across a drop', () => {
    // a refused `fork()` gives the entry back what it held, and no public read sees the store: the `Timeline` alone
    const atom = { reportObserved: () => undefined, reportChanged: () => undefined }
    const container: any = { createAtom: () => atom, subscribe: () => () => undefined }
    const timeline = new Timeline(container, 2, [], acts)
    for (const state of ['one', 'two', 'three']) timeline.push([state]) // the third push moves the oldest to step 1
    const [a, b, x, y] = [{}, {}, {}, {}]

    expect(timeline.keepFork(2, a)).toBeUndefined()
    expect(timeline.forkAt(2)).toBe(a)
    expect(timeline.keepFork(2, b)).toBe(a)
    expect(timeline.keepFork(2, a)).toBe(b)
    expect(timeline.forkAt(2)).toBe(a)

    expect(timeline.oldest).toBe(1)
    expect(timeline.keepFork(timeline.oldest, x)).toBeUndefined()
    expect(timeline.keepFork(timeline.oldest, y)).toBeUndefined() // nothing was kept: `x` does not come back
    expect(timeline.forkAt(2)).toBe(a)
    expect(timeline.forkAt(3)).toBeUndefined()

    timeline.undrop(timeline.drop(1)!)
    expect(timeline.forkAt(2)).toBe(a)
  })
})
