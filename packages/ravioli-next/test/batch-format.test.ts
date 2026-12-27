/**
 * 2.0.0-alpha.2, the format of the batches (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", "The format"; test 13 of its list), read again by
 * time travel lot 2 (spec/TIME-TRAVEL.md, TL20; "the tests of the parent read again"): until a jump, what a subscriber of
 * `instance.container` receives and the hydration it gives are those of 2.0.0-alpha.1, to the character; a `restore` or a `reset`
 * then opens an epoch of the container by a fork batch. Red from the jump until the lot is coded.
 */
import { boardBase, boardInput, build, crafterContainer, Board, getSnapshot, nowOf, quiet } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const keysOf = (o: any): string[] => Object.keys(o).sort()

describe('[A2-B3][TL20] the format of an instance before a jump is the alpha.1 format', () => {
  it('13. the batches and the hydration of an instance carry no epoch key before any jump; after a restore and after a reset they carry the epoch, the batch of the jump with forkFrom and base; a batch and a snapshot written by the alpha.1 (two literals kept in the test) are applied to a mirror and given to restore', async () => {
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
    let seen = batches.length
    /** The batches since the last reading: the first is the batch of the jump, the others are ordinary, all in `epoch`. */
    const landed = (epoch: number): void => {
      expect(f.container.epoch).toBe(epoch)
      expect(f.epoch).toBe(epoch)
      expect(keysOf(f.container.getHydration())).toEqual(['batch', 'epoch', 'forkFrom', 'state'])
      const since = batches.slice(seen)
      expect(since.length).toBeGreaterThan(0)
      expect(keysOf(since[0])).toEqual(['base', 'epoch', 'forkFrom', 'id', 'inverse', 'origin', 'patches'])
      expect(since[0].epoch).toBe(epoch)
      for (const b of since.slice(1)) {
        expect(keysOf(b)).toEqual(['epoch', 'id', 'inverse', 'origin', 'patches'])
        expect(b.epoch).toBe(epoch)
      }
    }
    f.restore(given)
    landed(1)
    await f.actions.setTitle('t')
    landed(1)
    seen = batches.length
    f.reset(boardInput())
    landed(2)
    await f.actions.setNote('n')
    landed(2)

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
    expect(fresh.f.container.epoch).toBe(1) // that restore is a landing (TL20)
  })
})
