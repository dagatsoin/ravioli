/**
 * K1, the open history: `history.trim(step)` (spec/K1-OPEN-HISTORY.md, d) and j)): KT21 to KT27. Written before any code of K1.
 */
import { persist } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist, open, still } from './history-rig'
import { batchesOf, boardBase, getSnapshot, is, onModel, quiet, settle, thrown } from './r5-rig'
import type { Run } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** KT21 and KT27. */
async function trimmed(run: Run): Promise<void> {
  const f: any = run.f
  const s = await counts(f, 5)
  f.history.trim(3)
  expect([f.history.oldest, f.history.length, f.history.tip]).toEqual([3, 2, 5])
  f.rewindTo(3)
  expect(getSnapshot(f.model)).toEqual(s[3])
  expect(code(() => f.rewindTo(2))).toBe('OUT_OF_BUFFER')
  expect(code(() => f.history.at(3))).toBe('OUT_OF_BUFFER')
  expect(thrown(() => f.history.at(4))).toBeUndefined()
}

describe('history.trim', () => {
  it('KT21 [d)] the path forgets what is below the step', async () => {
    await trimmed(hist(true))
  })

  it('KT22 [d)] nothing else moves: no batch, no reaction, no line of the journal', async () => {
    const ran = { n: 0 }
    const run = hist(true, boardBase().addStepReaction({ runOnInit: false, do: () => { ran.n++ } }))
    const f: any = run.f
    await counts(f, 5)
    const kept = batchesOf(f.container)
    const read = (): any => ({
      snapshot: getSnapshot(f.model), stepId: f.stepId, epoch: f.epoch, batchId: f.container.batchId, lines: run.journal.length,
      controlStates: [...f.controlStates], reactions: ran.n,
    })
    const before = read()
    const p = f.lastProposal

    f.history.trim(3)
    expect(f.history.oldest).toBe(3)
    expect(read()).toEqual(before)
    is(f.lastProposal, p)
    expect(kept).toHaveLength(0)
  })

  it('KT23 [d)] who wakes, once: the readers of oldest and of length', async () => {
    const f: any = hist(true).f
    await counts(f, 5)
    const readers = [
      () => f.history.oldest, () => f.history.length, () => f.history.tip, () => f.stepId, () => getSnapshot(f.model),
    ].map(read => onModel(f, () => { void read() }))

    f.history.trim(3)
    expect(readers.map(r => r.runs())).toEqual([2, 2, 1, 1, 1])
  })

  it('KT24 [d)] the refusals: from a computed, from an observer a step woke, the argument, out of the path', async () => {
    const run = hist(true)
    const f: any = run.f
    await counts(f, 5)
    const refused = (call: () => unknown, expected: string): void => { expect(still(run, call)?.code).toBe(expected) }

    const inComputed = f.container.computed(() => { f.history.trim(3); return 1 })
    refused(() => inComputed.get(), 'TRANSACTION_IN_COMPUTED')
    refused(() => f.history.trim(-1), 'INVALID_VALUE')
    refused(() => f.history.trim(1.5), 'INVALID_VALUE')
    refused(() => f.history.trim(), 'INVALID_VALUE')
    refused(() => f.history.trim(6), 'OUT_OF_BUFFER')

    let armed = false
    const told: any[] = []
    f.container.autorun(() => {
      if (f.model.count === 6 && armed) {
        armed = false
        told.push(thrown(() => f.history.trim(3)))
      }
    })
    armed = true
    await f.actions.setCount(6)
    expect(told.map(e => e?.code)).toEqual(['INSTANCE_BUSY'])
    expect(told[0]?.message).toContain('trim')
    expect(f.history.oldest).toBe(0)

    f.history.trim(3)
    refused(() => f.history.trim(2), 'OUT_OF_BUFFER')
  })

  it('KT24 [d)] while a step is held: INSTANCE_BUSY', async () => {
    const writes: Write[] = []
    const run = hist(true, boardBase().addStepReaction(persist(writes)))
    const f: any = run.f
    const call = f.actions.setCount(1)
    await settle()
    const error = still(run, () => f.history.trim(0))
    expect(error?.code).toBe('INSTANCE_BUSY')
    expect(error?.message).toContain('trim')
    writes[0].done()
    await call
  })

  it('KT25 [d)] trim(oldest) does nothing', async () => {
    const run = hist(true)
    const f: any = run.f
    await counts(f, 5)
    f.history.trim(3)
    const kept = batchesOf(f.container)
    const readers = [
      () => f.history.oldest, () => f.history.length, () => f.history.tip, () => f.stepId, () => getSnapshot(f.model),
    ].map(read => onModel(f, () => { void read() }))

    expect(still(run, () => f.history.trim(3))).toBeUndefined()
    expect(readers.map(r => r.runs())).toEqual([1, 1, 1, 1, 1])
    expect(kept).toHaveLength(0)
  })

  it('KT26 [d)] trim(tip): an empty path; the next step is tip + 1 and can be rewound to tip', async () => {
    const f: any = hist(true).f
    const s = await counts(f, 3)
    f.history.trim(3)
    expect([f.history.oldest, f.history.length, f.history.tip]).toEqual([3, 0, 3])
    await f.actions.setCount(4)
    expect(f.history.tip).toBe(4)
    f.rewindTo(3)
    expect(getSnapshot(f.model)).toEqual(s[3])
  })

  it('KT27 [d)] on an open history: the same as KT21', async () => {
    await trimmed(open())
  })
})
