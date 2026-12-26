/**
 * Time travel, lot 1: the representation follows a navigation (spec/TIME-TRAVEL.md, TL10; tests H41 to H44). Written before the
 * code: red until the members exist.
 */
import { sorted } from './history-rig'
import { batchesOf, boardInput, collecting, getSnapshot, is, onRep, quiet, repOf, show, shown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** A board with `show` counted and history on. */
const board = (options: any = {}): ReturnType<typeof shown> => shown({ history: true, ...options })

describe('the representation after a navigation', () => {
  it('H41 [TL10] the transformation runs once per navigation, given the control states of the position', async () => {
    const { f, calls } = board()
    const r = [repOf(f)]
    for (const n of [1, 7, 8]) {
      await f.actions.setCount(n)
      r.push(repOf(f))
    }
    let ran = calls.n
    f.rewindTo(1)
    expect(calls.n).toBe(ran + 1)
    expect(sorted(calls.args[calls.args.length - 1].controlStates)).toEqual(['POSITIVE'])
    expect(repOf(f)).toEqual(r[1])
    ran = calls.n
    f.fastForward()
    expect(calls.n).toBe(ran + 1)
    expect(repOf(f)).toEqual(r[3])
  })

  it('H42 [TL10] rewindTo(0) from step 3: one batch of the representation container, one wake, one run', async () => {
    const { f, calls } = board()
    for (const n of [1, 2, 3]) await f.actions.setCount(n)
    const batches = batchesOf(f.representationContainer)
    const reader = onRep(f, () => { void f.representation.count })
    const ran = calls.n
    f.rewindTo(0)
    expect(batches).toHaveLength(1)
    expect(reader.runs()).toBe(2)
    expect(calls.n).toBe(ran + 1)
  })

  it('H43 [TL10] a row that lives through the walk is the same object', async () => {
    const { f } = board()
    await f.actions.addTodo('d')
    await f.actions.toggle(0)
    await f.actions.setCount(2)
    const row = f.representation.todos.getById('b')
    f.rewindTo(0)
    is(f.representation.todos.getById('b'), row)
    f.fastForward()
    is(f.representation.todos.getById('b'), row)
  })

  it('H44 [TL10] a transformation that throws during a navigation: the navigation stands and onError is told as for a step', async () => {
    const flag = { broken: false }
    const fragile = (args: any): any => {
      if (flag.broken) throw new Error('show broke')
      return show(args)
    }
    const reference = collecting()
    const first = shown({ history: true, ...reference.options }, boardInput(), fragile)
    flag.broken = true
    await first.f.actions.setCount(1)
    expect(reference.errors.length).toBeGreaterThan(0)

    flag.broken = false
    const told = collecting()
    const { f } = shown({ history: true, ...told.options }, boardInput(), fragile)
    await f.actions.setCount(1)
    const afterOne = getSnapshot(f.model)
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    flag.broken = true
    f.rewindTo(1)
    expect(getSnapshot(f.model)).toEqual(afterOne)
    expect(f.stepId).toBe(1)
    expect(f.detached).toBe(true)
    expect(told.errors.map(e => e.message)).toEqual(reference.errors.map(e => e.message))
  })
})
