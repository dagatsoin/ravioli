/**
 * The history keeps each batch by reference, and `container.subscribe` gives that same object to every subscriber. A subscriber
 * that writes into `batch.patches` or `batch.inverse` must not change what `rewindTo` and `fastForward` apply: either the state
 * comes back exactly, or the write is refused (a frozen batch).
 */
import { counts, hist } from './history-rig'
import { getSnapshot, quiet, repOf, show, boardBase } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface Tamper { tried: number; refused: number }

/** History on, `tamper` run by a subscriber on the batches of the steps `run` makes; the snapshots before and after each. */
async function tampered(
  tamper: (batch: any) => void, run: (f: any) => Promise<any[]> = f => counts(f, 2),
): Promise<{ f: any; s: any[]; t: Tamper }> {
  const { f } = hist(true, boardBase().setRepresentation(show))
  const t: Tamper = { tried: 0, refused: 0 }
  const stop = f.container.subscribe((batch: any) => {
    t.tried++
    try { tamper(batch) } catch { t.refused++ }
  })
  const s = await run(f)
  stop()
  expect(t.tried).toBeGreaterThan(0)
  return { f, s, t }
}

const countPatch = (patches: any[]): any => patches.find(p => p.path.endsWith('/count'))

describe('a subscriber that writes into the batch it receives', () => {
  it('witness: a subscriber that only reads leaves the way back and forward exact', async () => {
    const { f, s } = await tampered(() => undefined)
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[2])
  })

  it('a value written into batch.inverse: rewindTo(1) gives the state of step 1', async () => {
    const { f, s } = await tampered(batch => { countPatch(batch.inverse).value = 99 })
    f.rewindTo(1)
    expect(getSnapshot(f.model)).toEqual(s[1])
    expect(repOf(f).count).toBe(1)
  })

  it('a value written into batch.patches: fastForward() gives the state of the head', async () => {
    const { f, s } = await tampered(batch => { countPatch(batch.patches).value = 99 })
    f.rewindTo(0)
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[2])
    expect(repOf(f).count).toBe(2)
  })

  it('batch.inverse emptied: rewindTo(0) gives the state of step 0', async () => {
    const { f, s } = await tampered(batch => { batch.inverse.length = 0 })
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
  })

  it('a field written inside the value of a patch (an added todo): fastForward() gives the head', async () => {
    const { f, s } = await tampered(
      batch => {
        for (const p of batch.patches) if (p.value !== null && typeof p.value === 'object' && p.value.label === 'd') p.value.label = 'forged'
      },
      async f => {
        const before = getSnapshot(f.model)
        await f.actions.addTodo('d')
        return [before, getSnapshot(f.model)]
      },
    )
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
    f.fastForward()
    expect(getSnapshot(f.model)).toEqual(s[1])
  })
})
