/**
 * A detached instance is read-only: can a call that waits in the queue reach its turn while the instance stands in the past? The
 * queue only holds calls while the instance is busy (or parked), and a navigation is refused then. These cases try the narrow
 * paths: a step held by an awaited reaction, an async action that resolves during it, a call made by an observer of the return.
 */
import { persist } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist } from './history-rig'
import { accepted, boardBase, boardInput, deferred, quiet, settle } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** History on, two steps, and an awaited reaction that holds the step of `setTitle`. */
async function held(base: any = boardBase()): Promise<{ f: any; journal: any[]; writes: Write[] }> {
  const writes: Write[] = []
  const { f, journal } = hist(true, base.addStepReaction(persist(writes, { when: accepted('setTitle') })), boardInput())
  await counts(f, 2)
  return { f, journal, writes }
}

describe('a queued call and a rewind', () => {
  it('a call queued behind a held step: rewindTo is refused until the queue is empty, and no step lands on a past position', async () => {
    const { f, journal, writes } = await held()
    const first = f.actions.setTitle('held')
    const waited = f.actions.setCount(9)
    await settle()
    expect(code(() => f.rewindTo(0))).toBe('INSTANCE_BUSY')
    writes[0].done()
    // between the end of the write and the end of the step
    expect(code(() => f.rewindTo(0))).toBe('INSTANCE_BUSY')
    await first
    await waited
    f.rewindTo(0)
    await settle()
    expect(f.stepId).toBe(0)
    expect(f.model.count).toBe(0)
    expect(journal.filter(o => o.status === 'stepped')).toHaveLength(4)
  })

  it('an async action resolved while a step is held: queued, rewindTo refused, presented at the head', async () => {
    const gate = deferred()
    const base = boardBase().addActions({
      slow: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setNote', payload: 'slow' }] } },
    })
    const { f, writes } = await held(base)
    const slow = f.actions.slow()
    const first = f.actions.setTitle('held')
    gate.resolve()
    await settle()
    expect(code(() => f.rewindTo(0))).toBe('INSTANCE_BUSY')
    writes[0].done()
    await first
    await slow
    expect(f.model.note).toBe('slow')
    expect(f.stepId).toBe(4)
    expect(f.detached).toBe(false)
  })

  it('a call queued by an observer of fastForward takes its turn at the head; a rewind asked there is refused', async () => {
    const { f, writes } = await held()
    f.rewindTo(0)
    const codes: Array<string | undefined> = []
    let armed = false
    f.container.autorun(() => {
      const count = f.model.count
      if (armed && count === 2) {
        armed = false
        void f.actions.setTitle('late')
        codes.push(code(() => f.rewindTo(0)))
      }
    })
    armed = true
    f.fastForward()
    await settle()
    expect(codes).toEqual(['INSTANCE_BUSY'])
    expect(code(() => f.rewindTo(0))).toBe('INSTANCE_BUSY')
    writes[0].done()
    await settle()
    expect(f.stepId).toBe(3)
    expect(f.detached).toBe(false)
    expect(f.model.title).toBe('late')
  })
})
