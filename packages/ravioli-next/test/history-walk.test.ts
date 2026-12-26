/**
 * Time travel, lot 1: a generated walk (spec/TIME-TRAVEL.md, TL7, TL10, TL16; test H45). Written before the code: red until the
 * members exist.
 */
import { sorted, hist } from './history-rig'
import { boardBase, boardInput, getSnapshot, quiet, repOf, show } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** A small seeded generator (mulberry32). */
function random(seed: number): (n: number) => number {
  let a = seed >>> 0
  return (n: number) => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (((t ^ (t >>> 14)) >>> 0) % n)
  }
}

describe('a generated walk', () => {
  it('H45 [TL7, TL10, TL16] three seeds: sixty actions, then two hundred navigations; each lands on the state of its step', async () => {
    let overRemoval = 0
    for (const seed of [1, 2, 3]) {
      const rng = random(seed)
      const { f } = hist(16, boardBase().setRepresentation(show), boardInput())
      const state = (): any => ({ snapshot: getSnapshot(f.model), controlStates: sorted(f.controlStates), rep: repOf(f) })
      const record = new Map<number, any>([[0, state()]])
      const removals = new Set<number>()
      let labels = 0
      for (let i = 0; i < 60; i++) {
        const before = f.stepId
        const length = f.model.todos.length
        const kind = rng(6)
        if (kind === 0) await f.actions.setCount(rng(10))
        else if (kind === 1) await f.actions.setTitle(`t${rng(4)}`)
        else if (kind === 2) await f.actions.addTodo(`n${labels++}`)
        else if (kind === 3 && length > 0) await f.actions.removeFirst()
        else if (kind === 4) await f.actions.reverse()
        else if (kind === 5 && length > 0) await f.actions.toggle(rng(length))
        if (f.stepId !== before) {
          record.set(f.stepId, state())
          if (kind === 3) removals.add(f.stepId)
        }
      }
      const { tip, oldest } = f.history
      let batchId = f.container.batchId
      for (let i = 0; i < 200; i++) {
        const from = f.stepId
        const to = oldest + rng(tip - oldest + 1)
        if (to === from) continue
        if (to < from) f.rewindTo(to)
        else f.fastForward(to)
        const where = `seed ${seed}, navigation ${i}, ${from} to ${to}`
        expect([where, state()]).toEqual([where, record.get(to)])
        expect([where, f.stepId]).toEqual([where, to])
        expect([where, f.detached]).toEqual([where, to !== tip])
        expect(f.container.batchId).toBeGreaterThanOrEqual(batchId)
        batchId = f.container.batchId
        for (let k = to + 1; k <= from; k++) if (removals.has(k)) { overRemoval++; break }
      }
    }
    expect(overRemoval).toBeGreaterThan(0)
  })
})
