/**
 * Time travel, lot 1: off is the alpha (spec/TIME-TRAVEL.md, TL2; tests H14 to H16). H14 is red until the calls exist; H15 and H16
 * guard what an instance that is off does today, and are green before the code.
 */
import { hist } from './history-rig'
import { batchesOf, boardBase, boardInput, build, getSnapshot, quiet, thrown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

describe('an instance whose history is off', () => {
  it('H14 [TL2] rewindTo(0) and fastForward() throw HISTORY_DISABLED, the message says `history`; nothing moved', async () => {
    const { f } = build(boardBase(), boardInput())
    await f.actions.setCount(1)
    const snapshot = getSnapshot(f.model)
    for (const call of [() => f.rewindTo(0), () => f.fastForward()]) {
      const error = thrown(call)
      expect(error?.code).toBe('HISTORY_DISABLED')
      expect(error?.message).toContain('history')
    }
    expect(getSnapshot(f.model)).toEqual(snapshot)
    expect(f.stepId).toBe(1)
    expect(f.container.batchId).toBe(1)
  })

  it('H15 [TL2] the batches of a subscriber carry no inverse; created with inverse: true, they do', async () => {
    for (const inverse of [undefined, true]) {
      const { f } = build(boardBase(), boardInput(), inverse === undefined ? {} : { inverse })
      const batches = batchesOf(f.container)
      await f.actions.setCount(1)
      expect(batches).toHaveLength(1)
      expect(Array.isArray(batches[0].inverse)).toBe(inverse === true)
    }
  })

  it('H16 [TL2] off and history: 4, the same six actions: equal snapshots after each, and journals with the same status and step', async () => {
    const off = build(boardBase(), boardInput())
    const on = hist(4)
    const actions: Array<(f: any) => Promise<void>> = [
      f => f.actions.setCount(1),
      f => f.actions.addTodo('d'),
      f => f.actions.toggle(0),
      f => f.actions.removeFirst(),
      f => f.actions.never(),
      f => f.actions.setTitle('t'),
    ]
    for (const act of actions) {
      await act(off.f)
      await act(on.f)
      expect(getSnapshot(on.f.model)).toEqual(getSnapshot(off.f.model))
    }
    const lines = (journal: any[]): any => journal.map(o => [o.status, o.step])
    expect(lines(on.journal)).toEqual(lines(off.journal))
    expect(on.journal).toHaveLength(6)
  })
})
