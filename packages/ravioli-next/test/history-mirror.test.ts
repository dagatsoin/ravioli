/**
 * Time travel, lot 3: `factory.historySchema` and the mirror (spec/TIME-TRAVEL.md, TL3, TL24, TL26 to TL29; tests S23 to S31).
 * Written before the code: red until the root model exists, but S25 (a pin) and S26, which hold what an instance does today.
 * The codes of the errors of Crafter in S29 are read at the first run after the code and pinned then.
 */
import {
  code, copy, counts, hist, mirrorOf, modelOf, same, sorted, stampOf, TimedBoard,
} from './history-rig'
import {
  batchesOf, Board, boardBase, boardInput, build, crafterContainer, getSnapshot, nowOf, quiet, thrown,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const last = (list: any[]): any => list[list.length - 1]

/** The six actions of H16. */
const SIX: Array<(f: any) => Promise<void>> = [
  f => f.actions.setCount(1),
  f => f.actions.addTodo('d'),
  f => f.actions.toggle(0),
  f => f.actions.removeFirst(),
  f => f.actions.never(),
  f => f.actions.setTitle('t'),
]

const AT_CREATION = { step: 0, origin: null, n: null, from: null, on: null }

describe('factory.historySchema', () => {
  it('S23 [TL26] [Daniel-5] one object per factory, read with no instance, and reading it changes nothing', () => {
    const base = boardBase()
    const schema = base.historySchema
    expect(base.historySchema === schema).toBe(true)
    expect(schema).toBeDefined()

    const before: any = base.create(boardInput(), { history: true })
    const state = copy(before.container.getHydration().state)
    expect(base.historySchema === schema).toBe(true)
    expect(before.container.getHydration().state).toEqual(state)
    const after: any = base.create(boardInput(), { history: true })
    expect(after.container.getHydration().state).toEqual(state)

    const c: any = (crafterContainer as any)(schema, { input: { model: boardInput() } })
    expect(copy(c.root.stamp)).toEqual(AT_CREATION)
    expect(getSnapshot(c.root.model)).toEqual(boardInput())
  })
})

describe('a mirror', () => {
  it('S24 [TL26; A2-F7] follows the steps of an instance whose history is on', async () => {
    const f: any = hist(true).f
    const m = mirrorOf(f)
    for (const act of SIX) {
      await act(f)
      same(f, m)
      expect(copy(m.mirror.root.stamp)).toEqual(stampOf(f))
      expect(modelOf(m)).toEqual(getSnapshot(f.model))
    }
  })

  it('S25 [TL29] off, a pin: a mirror made with the user\'s schema, no stamp, the paths of the user\'s model', async () => {
    const f: any = build(boardBase(), boardInput()).f
    const m = mirrorOf(f)
    const kept = batchesOf(f.container)
    for (const act of SIX) {
      await act(f)
      same(f, m)
    }
    expect(Object.keys(f.container.getHydration().state)).not.toContain('stamp')
    expect(kept[0].patches).toHaveLength(1)
    expect(kept[0].patches[0].path).toBe('/count')
    for (const batch of kept) {
      for (const p of batch.patches) {
        expect([p.path, p.path === '/stamp' || p.path.startsWith('/model')]).toEqual([p.path, false])
      }
    }
  })

  it('S26 [TL24, TL29; H16] [Daniel-1] off against on: the same states, statuses, steps and proposal numbers, every line', async () => {
    const off = build(boardBase(), boardInput())
    const on = hist(true)
    const acts: Array<(f: any) => Promise<void>> = [...SIX, f => f.actions.setCount(1), f => f.actions.never()]
    for (const act of acts) {
      await act(off.f)
      await act(on.f)
      expect(getSnapshot(on.f.model)).toEqual(getSnapshot(off.f.model))
    }
    const lines = (journal: any[]): any => journal.map(o => [o.status, o.step, o.proposalId.n])
    expect(lines(on.journal)).toEqual(lines(off.journal))
    expect(on.journal).toHaveLength(8)
    expect([on.journal[6].status, on.journal[7].status]).toEqual(['unchanged', 'rejected'])
    expect([off.journal[6].status, off.journal[7].status]).toEqual(['unchanged', 'rejected'])
  })

  it('S27 [TL26, TL27, TL28] follows the visits and the landings, and tells its position by itself', async () => {
    const f: any = hist(true).f
    const m = mirrorOf(f)
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    for (const n of [2, 3, 4, 5]) await f.actions.setCount(n)
    const acts: Array<() => unknown> = [
      () => f.rewindTo(2),
      () => f.fastForward(4),
      () => f.rewindTo(1),
      () => f.fork(),
      () => f.actions.setCount(9),
      () => f.restore(given),
      () => f.actions.setCount(3),
      () => f.reset(boardInput()),
    ]
    for (let i = 0; i < acts.length; i++) {
      await acts[i]()
      same(f, m)
      expect([i, m.mirror.epoch, m.mirror.root.stamp.step]).toEqual([i, f.epoch, f.stepId])
      expect(m.errors).toEqual([])
    }
  })

  it('S28 [TL28; ENTORSE 1] a hydration carries its position, ahead of the batch number after a navigation', async () => {
    const f: any = hist(true).f
    await counts(f, 5)
    f.rewindTo(2)
    let h = f.container.getHydration()
    expect(h.batch).toBe(6)
    expect(h.state.stamp.step).toBe(2)
    f.fastForward()
    h = f.container.getHydration()
    expect(h.batch).toBe(7)
    expect(h.state.stamp.step).toBe(5)

    const c: any = (crafterContainer as any)(TimedBoard, { hydration: copy(h) })
    expect(c.root.stamp.step).toBe(5)
    const kept = batchesOf(f.container)
    await f.actions.setCount(6)
    c.applyBatch(copy(last(kept)))
    expect(c.root.stamp.step).toBe(6)
  })

  // S29: the codes are Crafter's, read and pinned at the first run after the code; until then `toBeDefined()` accepts any throw.
  it('S29 (a) [TL26, TL3] the user\'s schema refuses the hydration of an instance whose history is on', async () => {
    const on: any = hist(true).f
    const h = copy(on.container.getHydration())
    expect(thrown(() => (crafterContainer as any)(Board, { hydration: h }))).toBeDefined()
  })

  // S29: the code is Crafter's, pinned at the first run after the code; until then `toBeDefined()` accepts any throw.
  it('S29 (b) [TL26, TL3] the root model refuses the hydration of an instance whose history is off', () => {
    const off: any = build(boardBase(), boardInput()).f
    const h = copy(off.container.getHydration())
    expect(TimedBoard).toBeDefined()
    expect(thrown(() => (crafterContainer as any)(TimedBoard, { hydration: h }))).toBeDefined()
  })

  // S29: the code is Crafter's, pinned at the first run after the code; until then `toBeDefined()` accepts any code.
  it('S29 (c) [TL26, TL3] a mirror of an off instance refuses the batch of an instance whose history is on, and is unmoved', async () => {
    const off: any = build(boardBase(), boardInput()).f
    const m = mirrorOf(off)
    const on: any = hist(true).f
    const kept = batchesOf(on.container)
    await on.actions.setCount(1)
    const before = m.mirror.getSnapshot()
    expect(code(() => m.mirror.applyBatch(copy(kept[0])))).toBeDefined()
    expect(m.mirror.getSnapshot()).toEqual(before)
  })

  it('S30 [TL26] a mirror made late, while detached, follows', async () => {
    const f: any = hist(true).f
    await counts(f, 5)
    f.rewindTo(3)
    const m = mirrorOf(f)
    expect(m.mirror.root.stamp.step).toBe(3)
    f.fastForward()
    await f.actions.setCount(6)
    same(f, m)
  })

  it('S31 [TL26, TL20, TL28] across a fork in place and a walk back to the fork step', async () => {
    const f: any = hist(true).f
    const m = mirrorOf(f)
    await counts(f, 5)
    f.rewindTo(2)
    f.fork()
    await f.actions.setCount(9)
    f.rewindTo(1)
    f.fastForward(2)
    expect(m.mirror.root.stamp.from).toBe('fork')
    same(f, m)
    expect(sorted(Object.keys(m.mirror.getHydration().state))).toEqual(['$id', 'model', 'stamp'])
  })
})
