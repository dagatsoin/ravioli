/**
 * Time travel, lot 1: the option `history` and the buffer (spec/TIME-TRAVEL.md, TL1, TL2, TL6, TL8, TL16; tests H1 to H13 and H52).
 * Written before the code: red until the members exist.
 */
import { settle, start } from './awaited-rig'
import type { Write } from './awaited-rig'
import { code, counts, hist } from './history-rig'
import { batchesOf, boardBase, boardInput, build, is, nowOf, onModel, quiet } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')

describe('the option `history`', () => {
  it('H1 [TL1, TL2] created with no option: history is undefined, detached is false', () => {
    const { f } = build(boardBase(), boardInput())
    expect(f.history).toBeUndefined()
    expect(f.detached).toBe(false)
  })

  it('H2 [TL1] history: false and history: 0: as H1', () => {
    for (const off of [false, 0]) {
      const { f } = hist(off)
      expect(f.history).toBeUndefined()
      expect(f.detached).toBe(false)
    }
  })

  it('H3 [TL1, TL8] history: true: size 256; history: 3: 3; history is the same object at two reads', () => {
    const { f } = hist(true)
    expect(f.history.size).toBe(256)
    is(f.history, f.history)
    const { f: three } = hist(3)
    expect(three.history.size).toBe(3)
  })

  // CONTRACT-QUESTION: K1 (a) makes `{}` mean `true`, so it left this list (KT7 pins it); j) does not name H4
  it('H4 [TL1] create throws INVALID_VALUE for -1, 1.5, NaN, Infinity, "10", null, 2 ** 53', () => {
    for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '10', null, 2 ** 53]) {
      expect([String(bad), code(() => hist(bad))]).toEqual([String(bad), 'INVALID_VALUE'])
    }
  })

  it('H5 [TL8] history: 4, at creation: size 4, length 0, oldest 0, tip 0, stepId 0, not detached', () => {
    const { f } = hist(4)
    expect(f.history.size).toBe(4)
    expect(f.history.length).toBe(0)
    expect(f.history.oldest).toBe(0)
    expect(f.history.tip).toBe(0)
    expect(f.stepId).toBe(0)
    expect(f.detached).toBe(false)
  })
})

describe('the buffer', () => {
  it('H6 [TL6, TL8] history: 5, three steps: length 3, oldest 0, tip 3, stepId 3', async () => {
    const { f } = hist(5)
    await counts(f, 3)
    expect(f.history.length).toBe(3)
    expect(f.history.oldest).toBe(0)
    expect(f.history.tip).toBe(3)
    expect(f.stepId).toBe(3)
  })

  it('H7 [TL6] history: 2, five steps: length 2, oldest 3, tip 5', async () => {
    const { f } = hist(2)
    await counts(f, 5)
    expect(f.history.length).toBe(2)
    expect(f.history.oldest).toBe(3)
    expect(f.history.tip).toBe(5)
  })

  it('H8 [TL6] a rejected proposal and an unchanged one add nothing: length, tip and stepId are unmoved', async () => {
    const { f, journal } = hist(true)
    await f.actions.never()
    await f.actions.setCount(0)
    expect(journal.map(o => o.status)).toEqual(['rejected', 'unchanged'])
    expect(f.history.length).toBe(0)
    expect(f.history.tip).toBe(0)
    expect(f.stepId).toBe(0)
  })

  it('H9 [TL8] the reads are observable: a reader of length and tip runs once more per step; a reader of oldest alone runs once the buffer pushes an entry out', async () => {
    const { f } = hist(true)
    const both = onModel(f, () => { void f.history.length; void f.history.tip })
    expect(both.runs()).toBe(1)
    await f.actions.setCount(1)
    expect(both.runs()).toBe(2)
    await f.actions.setCount(2)
    expect(both.runs()).toBe(3)

    const { f: one } = hist(1)
    const oldest = onModel(one, () => { void one.history.oldest })
    await one.actions.setCount(1)
    expect(oldest.runs()).toBe(1)
    await one.actions.setCount(2)
    expect(oldest.runs()).toBe(2)
  })

  it('H10 [TL6] on: every batch a subscriber receives has an array inverse, also when create was given inverse: false', async () => {
    for (const options of [{}, { inverse: false }]) {
      const { f } = hist(true, boardBase(), boardInput(), options)
      const batches = batchesOf(f.container)
      await counts(f, 2)
      expect(batches).toHaveLength(2)
      for (const b of batches) expect(Array.isArray(b.inverse)).toBe(true)
    }
  })

  it('H11 [TL6] a restore cuts the path: length 0, oldest and tip on the landing; then a reset cuts it too', async () => {
    const { f } = hist(true)
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    f.restore(given)
    expect(f.history.length).toBe(0)
    expect(f.history.oldest).toBe(1)
    expect(f.history.tip).toBe(1)
    expect(f.stepId).toBe(1)
    expect(f.epoch).toBe(1)
    expect(f.detached).toBe(false)
    expect(code(() => f.rewindTo(0))).toBe('OUT_OF_BUFFER')
    await f.actions.setCount(9)
    expect(f.history.length).toBe(1)
    expect(f.history.tip).toBe(2)
    f.reset(boardInput())
    expect(f.history.length).toBe(0)
    expect(f.history.oldest).toBe(0)
    expect(f.history.tip).toBe(0)
  })

  it('H12 [TL6] a restore that is refused leaves the buffer: length 3, oldest 0, and rewindTo(1) lands on the state of step 1', async () => {
    const { f } = hist(true)
    const s = await counts(f, 3)
    expect(code(() => f.restore({ data: { ...s[3], count: 'x' }, controlStates: [] }))).toBe('INVALID_VALUE')
    expect(f.history.length).toBe(3)
    expect(f.history.oldest).toBe(0)
    f.rewindTo(1)
    expect(nowOf(f).data).toEqual(s[1])
  })

  it('H13 [TL6] a held step is counted during the hold, stays when released, and leaves the buffer as before it when undone, the entry it pushed out included', async () => {
    const writes: Write[] = []
    const { f } = start(writes, {}, { history: 2 })
    const buffer = (): any => [f.stepId, f.history.length, f.history.oldest, f.history.tip, f.detached]

    // (a) released
    void f.actions.setHP(9)
    await settle()
    expect(buffer()).toEqual([1, 1, 0, 1, false])
    writes[0].done()
    await settle()
    expect(buffer()).toEqual([1, 1, 0, 1, false])

    // (b) undone
    void f.actions.setHP(8)
    await settle()
    writes[1].fail(down)
    await settle()
    expect(buffer()).toEqual([1, 1, 0, 1, false])

    // (c) undone after it pushed the oldest entry out
    void f.actions.setHP(7)
    await settle()
    writes[2].done()
    await settle()
    void f.actions.setHP(6)
    await settle()
    expect(buffer()).toEqual([3, 2, 1, 3, false])
    writes[3].fail(down)
    await settle()
    expect(buffer()).toEqual([2, 2, 0, 2, false])
    f.rewindTo(0)
    expect(f.model.hp).toBe(10)
  })

  it('H52 [TL8, TL16] lastStepBatch is the id of the last batch of the timeline, never of a navigation; a listener reads it right for the batch it is given', async () => {
    const { f } = hist(true)
    expect(f.history.lastStepBatch).toBeUndefined()
    const seen: Array<[number, number | undefined]> = []
    f.container.subscribe((b: any) => { seen.push([b.id, f.history.lastStepBatch]) })
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    f.rewindTo(1)
    f.fastForward()
    await f.actions.setCount(4)
    f.restore(given)
    // the restore lands the container on step 1 of a new epoch: its batch is number 1 (TL20)
    expect(seen).toEqual([[1, 1], [2, 2], [3, 3], [4, 3], [5, 3], [6, 6], [1, 1]])

    // a held step: during the hold the one of the step before; the subscriber reads the new one when the batch arrives
    const writes: Write[] = []
    const { f: hero } = start(writes, {}, { history: true })
    const held: Array<[number, number | undefined]> = []
    hero.container.subscribe((b: any) => { held.push([b.id, hero.history.lastStepBatch]) })
    void hero.actions.setHP(9)
    await settle()
    expect(hero.history.lastStepBatch).toBeUndefined()
    writes[0].done()
    await settle()
    expect(held).toEqual([[1, 1]])
    void hero.actions.setHP(8)
    await settle()
    expect(hero.history.lastStepBatch).toBe(1)
    writes[1].done()
    await settle()
    expect(held).toEqual([[1, 1], [2, 2]])
  })
})
