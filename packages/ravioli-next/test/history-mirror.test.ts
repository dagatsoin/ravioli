/**
 * Time travel, lot 3: `factory.historySchema` and the mirror (spec/TIME-TRAVEL.md, TL3, TL24, TL26 to TL29, TL37, TL39; tests
 * S23 to S31 and S35). Written before the code: red until the root model exists, but S25 (a pin) and S26, which hold what an
 * instance does today.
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

/**
 * S35: red by construction (the containers are made with `TimedBoard`, absent before the code), and a pin by its content: what it
 * asserts is what Crafter does with a `frozen` value of any shape. Red after the code, it is a finding about Crafter.
 */
describe('S35 [TL37, TL39; TL26] at a mirror, a field of a stamp that is not known is carried and changes nothing', () => {
  const EXTRA = { deep: [1] }
  const stampPatches = (patches: any[]): any[] => patches.filter(p => p.path === '/stamp')
  const known = (s: any): unknown => [s.step, s.origin, s.n, s.from, s.on.epoch, s.on.step]

  interface World { container: (h?: any) => any; b1: any; b2: any; b3: any; e1: any }

  /** Three steps of an instance, and containers made from its creation and fed by hand; `e1` is `b1` with two unknown fields. */
  async function world(): Promise<World> {
    const f: any = hist(true).f
    const h0 = copy(f.container.getHydration())
    const kept = batchesOf(f.container)
    await f.actions.setCount(1)
    await f.actions.addTodo('d')
    await f.actions.setTitle('t')
    const [b1, b2, b3] = kept as any[]
    const e1 = copy(b1)
    const value = stampPatches(e1.patches)[0].value
    value.extra = copy(EXTRA)
    value.on.more = 'x'
    const container = (h: any = h0): any => (crafterContainer as any)(TimedBoard, { hydration: copy(h) })
    return { container, b1, b2, b3, e1 }
  }

  /** `plain`, the control, has applied `b1`; `open` has applied `e1`. */
  async function fed(): Promise<World & { plain: any; open: any }> {
    const w = await world()
    const plain = w.container()
    const open = w.container()
    plain.applyBatch(copy(w.b1))
    open.applyBatch(w.e1)
    return { ...w, plain, open }
  }

  it('S35 (a) [TL37] applyBatch: the fields are carried and sent on, nothing else moves', async () => {
    const { container, b1, e1 } = await world()
    const plain = container()
    const open = container()
    const sent = batchesOf(open)
    plain.applyBatch(copy(b1))
    open.applyBatch(e1)

    expect(open.root.stamp.extra).toEqual(EXTRA)
    expect(open.root.stamp.on.more).toBe('x')
    expect(sent).toHaveLength(1)
    const patches = stampPatches((sent[0] as any).patches)
    expect(patches).toHaveLength(1)
    expect([patches[0].value.extra, patches[0].value.on.more]).toEqual([EXTRA, 'x'])

    expect(known(open.root.stamp)).toEqual(known(plain.root.stamp))
    expect(open.getSnapshot().model).toEqual(plain.getSnapshot().model)
    expect([open.epoch, open.batchId]).toEqual([plain.epoch, plain.batchId])
  })

  it('S35 (b) [TL37] a hydration holds the field, and so does a container made from it', async () => {
    const { container, plain, open } = await fed()
    const h1 = copy(open.getHydration())
    expect(h1.state.stamp.extra).toEqual(EXTRA)
    expect(h1.state.model).toEqual(copy(plain.getHydration()).state.model)
    const late = container(h1)
    expect(late.root.stamp.extra).toEqual(EXTRA)
  })

  it('S35 (c) [TL37] the next batch is accepted by all, and its stamp replaces the whole of the one before', async () => {
    const { container, b2, plain, open } = await fed()
    const late = container(copy(open.getHydration()))
    const all = [plain, open, late]
    for (const c of all) c.applyBatch(copy(b2))

    const [first, ...others] = all.map(c => copy(c.root.stamp))
    for (const stamp of others) expect(stamp).toEqual(first)
    for (const c of all) {
      expect(Object.keys(c.root.stamp)).not.toContain('extra')
      expect(Object.keys(c.root.stamp.on)).not.toContain('more')
    }
    expect(open.getSnapshot().model).toEqual(plain.getSnapshot().model)
    expect(late.getSnapshot().model).toEqual(plain.getSnapshot().model)
  })

  it('S35 (d) [TL37] applyPatches: the same', async () => {
    const { container, e1, plain } = await fed()
    const byPatches = container()
    // the copy: `e1` was given to `open.applyBatch` in `fed()`, and its stamp value is frozen in place
    byPatches.transaction(() => { byPatches.applyPatches(copy(e1.patches)) })
    expect(byPatches.root.stamp.extra).toEqual(EXTRA)
    expect(known(byPatches.root.stamp)).toEqual(known(plain.root.stamp))
    expect(byPatches.getSnapshot().model).toEqual(plain.getSnapshot().model)
  })

  it('S35 (e) [TL39] two steps that carry one pair are two steps', async () => {
    const { b2, b3, plain, open } = await fed()
    plain.applyBatch(copy(b2))
    open.applyBatch(copy(b2))
    const pair = stampPatches(b2.patches)[0].value
    const e3 = copy(b3)
    const value = stampPatches(e3.patches)[0].value
    value.origin = pair.origin
    value.n = pair.n

    plain.applyBatch(copy(b3))
    open.applyBatch(e3)
    expect([plain.root.stamp.step, open.root.stamp.step]).toEqual([3, 3])
    expect(open.root.stamp.n).toBe(pair.n)
    expect(open.getSnapshot().model).toEqual(plain.getSnapshot().model)
  })
})
