/**
 * Time travel, lot 1: `rewindTo` and `fastForward` (spec/TIME-TRAVEL.md, TL6, TL7, TL10, TL11, TL16, AP5, AP8; tests H17 to H29
 * and H51). Written before the code: red until the members exist.
 */
import { code, counts, hist, sorted, unmoved } from './history-rig'
import {
  batchesOf, boardBase, boardInput, counting, getSnapshot, idOf, is, isAlive, isnt, onModel, quiet,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** A board with history on and five steps (`setCount(1)` to `setCount(5)`). */
async function fiveSteps(history: unknown = true): Promise<{ f: any; journal: any[]; s: any[] }> {
  const { f, journal } = hist(history)
  const s = await counts(f, 5)
  return { f, journal, s }
}

describe('a navigation step', () => {
  it('H17 [TL10, TL11, TL16] rewindTo(2): the state of step 2, stepId 2, detached, the same epoch, tip, length and oldest unmoved', async () => {
    const { f, s } = await fiveSteps()
    f.rewindTo(2)
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect(f.stepId).toBe(2)
    expect(f.detached).toBe(true)
    expect(f.epoch).toBe(0)
    expect(f.history.tip).toBe(5)
    expect(f.history.length).toBe(5)
    expect(f.history.oldest).toBe(0)
  })

  it('H18 [TL10] the control states are those recorded, frozen, a control state that depends on the past included', async () => {
    const { f } = hist(true)
    await f.actions.setCount(1)
    await f.actions.setCount(7)
    await f.actions.setCount(0)
    f.rewindTo(2)
    expect(sorted(f.controlStates)).toEqual(['BIG', 'POSITIVE'])
    f.rewindTo(1)
    expect(sorted(f.controlStates)).toEqual(['POSITIVE'])
    f.rewindTo(0)
    expect(sorted(f.controlStates)).toEqual([])
    expect(Object.isFrozen(f.controlStates)).toBe(true)

    const { f: past } = hist(true, boardBase().addControlState(
      'JUST_POSITIVE', ({ data, previousControlStates }: any) => data.count > 0 && !previousControlStates.includes('POSITIVE'),
    ))
    await past.actions.setCount(1)
    await past.actions.setCount(2)
    await past.actions.setCount(3)
    past.rewindTo(1)
    expect(sorted(past.controlStates)).toEqual(['JUST_POSITIVE', 'POSITIVE'])
  })

  it('H19 [TL10, TL16] one navigation step whatever the distance: one batch, the batch number up by one, one wake', async () => {
    const { f } = await fiveSteps()
    const batches = batchesOf(f.container)
    const reader = onModel(f, () => { void f.model.count; void f.stepId; void f.controlStates; void f.detached })
    f.rewindTo(0)
    expect(batches).toHaveLength(1)
    expect(f.container.batchId).toBe(6)
    expect(reader.runs()).toBe(2)
  })

  it('H20 [TL11] fastForward() after rewindTo(0): the head again, one batch more, one wake more', async () => {
    const { f, s } = await fiveSteps()
    const batches = batchesOf(f.container)
    const reader = onModel(f, () => { void f.model.count; void f.stepId; void f.controlStates; void f.detached })
    f.rewindTo(0)
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[5])
    expect(f.stepId).toBe(5)
    expect(f.detached).toBe(false)
    expect(sorted(f.controlStates)).toEqual(['POSITIVE'])
    expect(batches).toHaveLength(2)
    expect(f.container.batchId).toBe(7)
    expect(reader.runs()).toBe(3)
  })

  it('H21 [TL11] fastForward(3) stays detached, fastForward(5) returns; then one step per call gives every state', async () => {
    const { f, s } = await fiveSteps()
    f.rewindTo(0)
    f.fastForward(3)
    expect(getSnapshot(f.model)).toEqual(s[3])
    expect(f.stepId).toBe(3)
    expect(f.detached).toBe(true)
    f.fastForward(5)
    expect(f.detached).toBe(false)
    f.rewindTo(0)
    for (let i = 1; i <= 5; i++) {
      f.fastForward(f.stepId + 1)
      expect(getSnapshot(f.model)).toEqual(s[i])
    }
  })

  it('H22 [TL11] refusals: each throws its code and changes nothing', async () => {
    const { f } = await fiveSteps()
    for (const bad of [-1, 1.5, '2']) expect([String(bad), unmoved(f, () => f.rewindTo(bad))?.code]).toEqual([String(bad), 'INVALID_VALUE'])
    expect(unmoved(f, () => f.rewindTo())?.code).toBe('INVALID_VALUE')
    expect(unmoved(f, () => f.rewindTo(6))?.code).toBe('INVALID_VALUE')

    const { f: short } = await fiveSteps(2)
    expect(short.history.oldest).toBe(3)
    expect(unmoved(short, () => short.rewindTo(2))?.code).toBe('OUT_OF_BUFFER')
    expect(unmoved(short, () => short.fastForward(6))?.code).toBe('OUT_OF_BUFFER')
    short.rewindTo(3)
    expect(unmoved(short, () => short.fastForward(2))?.code).toBe('INVALID_VALUE')
    expect(unmoved(short, () => short.fastForward(1.5))?.code).toBe('INVALID_VALUE')
  })

  it('H23 [TL11] the step the instance stands on: no batch, the batch number unmoved, no reader runs', async () => {
    const { f } = await fiveSteps()
    const batches = batchesOf(f.container)
    const reader = onModel(f, () => { void f.model.count; void f.stepId; void f.controlStates; void f.detached })
    f.rewindTo(5)
    f.fastForward(5)
    f.fastForward()
    expect(batches).toHaveLength(0)
    expect(f.container.batchId).toBe(5)
    expect(reader.runs()).toBe(1)
    f.rewindTo(2)
    f.rewindTo(2)
    f.fastForward(2)
    expect(batches).toHaveLength(1)
    expect(f.container.batchId).toBe(6)
    expect(reader.runs()).toBe(2)
  })

  it('H24 [TL6, TL11] the base keeps its control states', async () => {
    const { f } = hist(2)
    await f.actions.setCount(1)
    await f.actions.setCount(2)
    await f.actions.setCount(7)
    const third = getSnapshot(f.model)
    await f.actions.setCount(8)
    await f.actions.setCount(9)
    expect(f.history.oldest).toBe(3)
    f.rewindTo(3)
    expect(getSnapshot(f.model)).toEqual(third)
    expect(sorted(f.controlStates)).toEqual(['BIG', 'POSITIVE'])
  })

  it('H25 [TL16] after a walk the batch number is ahead of the step; the next action takes the step after the tip', async () => {
    const { f } = await fiveSteps()
    f.rewindTo(2)
    f.fastForward()
    expect(f.stepId).toBe(5)
    expect(f.container.batchId).toBe(7)
    await f.actions.setCount(9)
    expect(f.stepId).toBe(6)
    expect(f.container.batchId).toBe(8)
    expect(f.lastProposal.step).toBe(6)
    expect(f.lastProposal.proposalId.n).toBe(6)
  })

  it('H26 [TL10] nothing of a step: no journal line, the same lastProposal, no reaction', async () => {
    const runs = { n: 0 }
    const { f, journal } = hist(true, boardBase().addStepReaction({ runOnInit: false, do: () => { runs.n++ } }))
    await counts(f, 5)
    const lines = journal.length
    const last = f.lastProposal
    const ran = runs.n
    f.rewindTo(1)
    f.fastForward()
    expect(journal).toHaveLength(lines)
    is(f.lastProposal, last)
    expect(runs.n).toBe(ran)
  })

  it('H27 [TL10, AP5] identities: the root and the nodes that live through the walk are the same objects; a removed node comes back as another object under its id', async () => {
    const { f } = hist(true)
    const root = f.model
    const a = f.model.todos.at(0)
    const b = f.model.todos.at(1)
    const idA = f.idOf(a)
    const reader = onModel(f, () => { void b.label })
    await f.actions.addTodo('d')
    const d = f.model.todos.at(3)
    const idD = f.idOf(d)
    await f.actions.toggle(0)
    await f.actions.removeFirst()
    f.rewindTo(2)
    is(f.model, root)
    const x = f.model.todos.at(0)
    expect(idOf(x)).toBe(idA)
    expect(x.label).toBe('a')
    expect(x.done).toBe(true)
    isnt(x, a)
    expect(isAlive(a)).toBe(false)
    is(f.model.todos.at(1), b)
    is(f.model.todos.at(3), d)
    f.rewindTo(0)
    expect(f.model.todos.length).toBe(3)
    expect(isAlive(d)).toBe(false)
    is(f.model.todos.at(0), x)
    expect(x.done).toBe(false)
    f.fastForward(1)
    expect(f.idOf(f.model.todos.at(3))).toBe(idD)
    isnt(f.model.todos.at(3), d)
    expect(reader.runs()).toBe(1)
  })

  it('H28 [TL7] the walk gives the states back, and at the tip the hydration is the one before the walk', async () => {
    const { f } = hist(true)
    const acts: Array<() => Promise<void>> = [
      () => f.actions.setCount(3),
      () => f.actions.addTodo('d'),
      () => f.actions.toggle(1),
      () => f.actions.reverse(),
      () => f.actions.removeFirst(),
      () => f.actions.setTitle('t'),
      () => f.actions.addTodo('e'),
      () => f.actions.toggle(0),
    ]
    const s = [getSnapshot(f.model)]
    for (const act of acts) {
      await act()
      s.push(getSnapshot(f.model))
    }
    const head = f.container.getHydration().state
    for (let k = 7; k >= 0; k--) {
      f.rewindTo(k)
      expect([k, getSnapshot(f.model)]).toEqual([k, s[k]])
    }
    for (let k = 1; k <= 8; k++) {
      f.fastForward(k)
      expect([k, getSnapshot(f.model)]).toEqual([k, s[k]])
    }
    expect(f.container.getHydration().state).toEqual(head)
  })

  it('H29 [TL10] steps that cancel each other: no batch, the batch number unmoved, stepId and detached move', async () => {
    const { f } = hist(true)
    await f.actions.setCount(1)
    await f.actions.setCount(0)
    const batches = batchesOf(f.container)
    const reader = onModel(f, () => { void f.stepId })
    f.rewindTo(0)
    expect(batches).toHaveLength(0)
    expect(f.container.batchId).toBe(2)
    expect(f.stepId).toBe(0)
    expect(f.detached).toBe(true)
    expect(reader.runs()).toBe(2)
  })

  it('H51 [TL10, AP8] an id removed and added again: the walk is cut there, two batches and two wakes, one run of the transformation', async () => {
    const shown = counting()
    const base = boardBase()
      .addAcceptor('putBack', { mutator: (m: any, entry: any) => { m.todos.push(entry) } })
      .addActions({ putBack: (entry: any) => [{ type: 'putBack', payload: entry }] })
      .setRepresentation(shown.fn)
    const { f } = hist(true, base, boardInput())
    const a = f.model.todos.at(0)
    const idA = f.idOf(a)
    const s0 = getSnapshot(f.model)
    await f.actions.removeFirst()
    await f.actions.putBack({ $id: idA, label: 'a', done: false })
    const a2 = f.model.todos.at(2)
    expect(f.idOf(a2)).toBe(idA)
    const s2 = getSnapshot(f.model)
    const batches = batchesOf(f.container)
    const steps: number[] = []
    onModel(f, () => { steps.push(f.stepId) })

    let ran = shown.calls.n
    let seen = steps.length
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s0)
    expect(batches).toHaveLength(2)
    expect(steps.slice(seen)).toEqual([1, 0])
    expect(f.stepId).toBe(0)
    expect(f.detached).toBe(true)
    const x = f.model.todos.at(0)
    expect(idOf(x)).toBe(idA)
    isnt(x, a)
    isnt(x, a2)
    expect(shown.calls.n).toBe(ran + 1)

    ran = shown.calls.n
    seen = steps.length
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s2)
    expect(batches).toHaveLength(4)
    expect(steps.slice(seen)).toEqual([1, 2])
    expect(f.detached).toBe(false)
    expect(shown.calls.n).toBe(ran + 1)
  })
})
