/**
 * Time travel, lot 2: the representation across a fork (spec/TIME-TRAVEL.md, TL11; tests F32 and F43). Written before the code:
 * red until the members exist.
 */
import { sorted } from './history-rig'
import { batchesOf, boardInput, collecting, getSnapshot, is, onRep, quiet, repOf, show, shown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

describe('the representation after a fork', () => {
  it('F32 [TL11; RS11] the transformation runs once, the representation and its rows are the same objects, and nothing of it changes', async () => {
    const { f, calls } = shown({ history: true })
    const r = [repOf(f)]
    for (const act of [() => f.actions.addTodo('d'), () => f.actions.toggle(0), () => f.actions.setCount(2)]) {
      await act()
      r.push(repOf(f))
    }
    f.rewindTo(1)
    const row = f.representation.todos.getById('b')
    const rep = f.representation
    const repBatches = batchesOf(f.representationContainer)
    const reader = onRep(f, () => { void f.representation.count })
    const ran = calls.n
    f.fork()
    expect(calls.n).toBe(ran + 1)
    expect(sorted(calls.args[calls.args.length - 1].controlStates)).toEqual([])
    is(calls.args[calls.args.length - 1].controlStates, f.controlStates)
    expect(repOf(f)).toEqual(r[1])
    is(f.representation, rep)
    is(f.representation.todos.getById('b'), row)
    expect(repBatches).toHaveLength(0)
    expect(reader.runs()).toBe(1)
    await f.actions.addTodo('e')
    expect(calls.n).toBe(ran + 2)
    expect(repOf(f).todos.map((t: any) => t.label)).toContain('e')
  })

  it('F43 [TL11; RS13] a transformation that throws at the arrival of a fork: the fork stands and onError is told as for a step', async () => {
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
    f.rewindTo(1)
    expect(told.errors).toHaveLength(0)
    flag.broken = true
    f.fork()
    expect([f.epoch, f.stepId, f.detached]).toEqual([1, 1, false])
    expect(getSnapshot(f.model)).toEqual(afterOne)
    expect(told.errors.map(e => e.message)).toEqual(reference.errors.map(e => e.message))
    flag.broken = false
    await f.actions.setCount(9)
    expect(f.stepId).toBe(2)
    expect(repOf(f).count).toBe(9)
  })
})
