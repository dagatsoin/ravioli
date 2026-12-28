/**
 * Time travel and the views, lot 2: a fork where a landing waits, and a reader that forks (spec/TIME-TRAVEL-VIEWS.md, TV10,
 * TV13, TV20; tests TV-T53 and TV-T54). Written before any code of lot 2: red while `fork()` is missing.
 */
import { code, noIds, timed, wakeOnce } from './history-view-rig'
import type { Reader } from './history-view-rig'
import { batchesOf, quiet, repOf, textsOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const readers: Reader[] = ['autorun', 'subscribe', 'tracker']

/** "The run": the first run of an autorun of the representation that reads the screen, and makes its calls once. */
function theRun(f: any, calls: () => void): void {
  let made = false
  f.representationContainer.autorun(() => {
    void f.representation.title
    void textsOf(f.representation.open)
    if (!made) {
      made = true
      calls()
    }
  })
}

/** The five steps of history-views.test.ts; `r[k]` as there. */
async function fiveSteps(): Promise<{ f: any; errors: any[]; r: any[] }> {
  const { f, errors } = timed()
  const r: any[] = [noIds(repOf(f))]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.setText(1, 'B'),
    () => f.actions.toggle(0),
    () => f.actions.setDue(2, 0),
    () => f.actions.addTodo('d', 2),
    () => f.actions.removeTodo(1),
  ]
  for (const act of acts) {
    await act()
    r.push(noIds(repOf(f)))
  }
  return { f, errors, r }
}

it('TV-T53 [TV20, TV10; DV25, 2] the first run of a reader rewinds, then forks: the model moved at once, one landing', async () => {
  const { f, errors } = timed()
  const r: any[] = [noIds(repOf(f))]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.setText(0, 'A'),
    () => f.actions.toggle(1),
    () => f.actions.setTitle('t'),
  ]
  for (const act of acts) {
    await act()
    r.push(noIds(repOf(f)))
  }
  const batches = batchesOf(f.representationContainer)
  let during: unknown
  theRun(f, () => {
    f.rewindTo(1)
    f.fork()
    during = [f.stepId, f.epoch, f.detached, f.history.tip, textsOf(f.representation.open)]
  })
  expect(during).toEqual([1, 1, false, 1, ['A', 'c']])
  expect(noIds(repOf(f))).toEqual(r[1])
  expect(batches).toHaveLength(1)
  expect(errors).toEqual([])
  expect(code(() => f.fastForward(2))).toBe('OUT_OF_BUFFER')
})

it.each(readers)('TV-T54 [TV20, TV13; DV25, 1] (a) %s woken inside a navigation call: fork() is INSTANCE_BUSY', async kind => {
  const { f, errors, r } = await fiveSteps()
  const reader = wakeOnce(f, kind, () => { f.fork() })
  reader.arm()
  f.rewindTo(2)
  expect(errors.map((e: any) => e.code)).toEqual(['INSTANCE_BUSY'])
  expect(errors[0].message).toContain('fork')
  expect(f.epoch).toBe(0)
  expect(f.detached).toBe(true)
  expect(f.history.tip).toBe(5)
  expect(noIds(repOf(f))).toEqual(r[2])
})

it.each(readers)('TV-T54 [TV20, TV13; DV25, 4] (b) %s woken by a landing that waited: fork() is allowed', async kind => {
  const { f, errors, r } = await fiveSteps()
  const batches = batchesOf(f.representationContainer)
  const reader = wakeOnce(f, kind, () => { f.fork() })
  reader.arm()
  theRun(f, () => { f.rewindTo(2) })
  expect(errors).toEqual([])
  expect([f.epoch, f.stepId, f.detached, f.history.tip]).toEqual([1, 2, false, 2])
  expect(noIds(repOf(f))).toEqual(r[2])
  expect(batches).toHaveLength(1)
})
