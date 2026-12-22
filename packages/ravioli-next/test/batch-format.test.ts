/**
 * 2.0.0-alpha.2, A2-B11 and A2-B12: the container of an instance is in epoch 0, always, in this lot: what a subscriber of
 * `instance.container` receives and the hydration it gives are those of 2.0.0-alpha.1, to the character (spec/RAVIOLI-NEXT.md,
 * "2.0.0-alpha.2", "The format"; test 13 of its list). Written before the code: the part that reads the member `epoch` is red until
 * the lot; the rest holds on the alpha.1 and must go on holding.
 */
import { boardBase, boardInput, build, crafterContainer, Board, getSnapshot, nowOf, quiet } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const keysOf = (o: any): string[] => Object.keys(o).sort()

describe('[A2-B11] the format of an instance is the alpha.1 format', () => {
  it('13. the batches and the hydration of an instance carry no epoch key, before and after a restore and a reset; a batch and a snapshot written by the alpha.1 (two literals kept in the test) are applied to a mirror and given to restore', async () => {
    const { f } = build(boardBase(), boardInput(), { inverse: true })
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    const noEpoch = (): void => {
      expect(f.container.epoch).toBe(0) // the read exists (A2-B1) and says 0
      expect(keysOf(f.container.getHydration())).toEqual(['batch', 'state'])
      expect(JSON.stringify(f.container.getHydration())).not.toContain('"epoch"')
      for (const b of batches) {
        expect(keysOf(b)).toEqual(['id', 'inverse', 'origin', 'patches'])
        expect('epoch' in b).toBe(false)
        expect(JSON.stringify(b)).not.toContain('"epoch"')
      }
    }
    noEpoch() // a new instance: no batch yet
    await f.actions.setCount(1)
    await f.actions.addTodo('d')
    expect(batches).toHaveLength(2)
    noEpoch()
    const given = nowOf(f)
    await f.actions.setCount(2)
    f.restore(given)
    expect(batches.length).toBeGreaterThan(2)
    noEpoch()
    await f.actions.setTitle('t')
    f.reset(boardInput())
    noEpoch()
    await f.actions.setNote('n')
    expect(f.epoch).toBe(2) // Ravioli's own count of jumps: it is not the epoch of the batches (A2-B12)
    noEpoch()

    // two literals written by the alpha.1: a batch and a snapshot (an entry for restore)
    const alphaBatch = { id: 1, origin: 'o', patches: [{ op: 'replace', path: '/count', value: 5 }] }
    const alphaEntry = {
      data: { title: 'Board', note: 'old', count: 9, todos: [{ label: 'a', done: false }, { label: 'b', done: true }] },
      controlStates: ['POSITIVE', 'BIG'],
    }
    const fresh = build(boardBase(), boardInput())
    const mirror: any = crafterContainer(Board, { hydration: JSON.parse(JSON.stringify(fresh.f.container.getHydration())) })
    expect(() => mirror.applyBatch(JSON.parse(JSON.stringify(alphaBatch)))).not.toThrow()
    expect(mirror.getSnapshot().count).toBe(5)
    expect(mirror.batchId).toBe(1)
    fresh.f.restore(JSON.parse(JSON.stringify(alphaEntry)))
    expect(getSnapshot(fresh.f.model)).toEqual(alphaEntry.data)
    expect([...fresh.f.controlStates].sort()).toEqual(['BIG', 'POSITIVE'])
    expect(fresh.f.container.epoch).toBe(0)
  })
})
