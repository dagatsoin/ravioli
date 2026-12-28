/**
 * Time travel, lot 2: the fork on the wire (spec/TIME-TRAVEL.md, TL6, TL7, TL10, TL16, TL20, TL21; tests F13 to F22 and F37 to
 * F39). Written before the code: red until the members exist. `fork` and `forkFrom` are read on values typed `any`.
 *
 * On an instance whose history is on, no test compares the patches or the inverse of a batch, or the state of a hydration, with a
 * literal (TL3; a hydration is compared with another hydration only).
 */
import { code, copy, counts, hist, mirrorOf, modelOf, pair, same, sorted, TimedBoard } from './history-rig'
import {
  batchesOf, boardBase, boardInput, build, crafterContainer, getSnapshot, idOf, is, isAlive, nowOf, onModel, quiet, repOf,
  show, thrown, wireOf,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const last = (list: any[]): any => list[list.length - 1]

/** History on, a mirror made at creation, then five steps. */
async function mirrored(): Promise<{ f: any; m: { mirror: any; errors: any[]; batches: any[] }; s: any[] }> {
  const f: any = hist(true).f
  const m = mirrorOf(f)
  const s = await counts(f, 5)
  return { f, m, s }
}

/**
 * A Crafter container made from a JSON copy of the hydration of an instance whose history is on, with its root model (lot 3,
 * TL26; `forkFrom` and `applyBatch` of a fork are not typed yet).
 */
const fromHydration = (h: any): any => (crafterContainer as any)(TimedBoard, { hydration: copy(h) })

/** A small seeded generator (mulberry32), as H45. */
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

describe('the fork batch', () => {
  it('F13 [TL11, TL20; EP9] from the past: exactly one batch, with forkFrom and the base it applies on', async () => {
    const { f } = await mirrored()
    const seen: Array<{ batch: any; read: any[] }> = []
    f.container.subscribe((b: any) => { seen.push({ batch: b, read: [f.epoch, f.stepId, f.detached, f.history.lastStepBatch] }) })
    f.rewindTo(2)
    expect(seen).toHaveLength(1)
    expect(seen[0].batch.id).toBe(6)
    expect('epoch' in seen[0].batch).toBe(false)
    f.fork()
    expect(seen).toHaveLength(2)
    const fork = seen[1].batch
    expect([fork.id, fork.epoch, fork.forkFrom]).toEqual([2, 1, 2])
    expect(fork.base).toEqual({ epoch: 0, id: 6 })
    expect(Array.isArray(fork.inverse)).toBe(true)
    expect(seen[1].read).toEqual([1, 2, false, 2])
    await f.actions.setCount(9)
    expect(seen).toHaveLength(3)
    const step = seen[2].batch
    expect([step.id, step.epoch]).toEqual([3, 1])
    expect('forkFrom' in step).toBe(false)
    expect('base' in step).toBe(false)
    expect(f.history.lastStepBatch).toBe(3)
  })

  it('F14 [TL20] [Daniel-2] at the tip, twice: the same number, one epoch more, the base of each', async () => {
    const { f } = await mirrored()
    const batches = batchesOf(f.container)
    f.fork()
    expect(batches).toHaveLength(1)
    expect([batches[0].id, batches[0].epoch, batches[0].forkFrom]).toEqual([5, 1, 5])
    expect(batches[0].base).toEqual({ epoch: 0, id: 5 })
    f.fork()
    expect(batches).toHaveLength(2)
    expect([batches[1].id, batches[1].epoch, batches[1].forkFrom]).toEqual([5, 2, 5])
    expect(batches[1].base).toEqual({ epoch: 1, id: 5 })
  })

  it('F15 [TL16, TL20; A2-F7] [Daniel-2] a mirror follows steps, navigations and forks with no BATCH_GAP', async () => {
    const f: any = hist(true).f
    const m = mirrorOf(f)
    const step = async (n: number): Promise<void> => { await f.actions.setCount(n); same(f, m) }
    for (const n of [1, 2, 3, 4, 5]) await step(n)
    f.rewindTo(2)
    same(f, m)
    f.fork()
    same(f, m)
    await step(6)
    await step(7)
    f.rewindTo(1)
    same(f, m)
    f.fastForward()
    same(f, m)
    f.fork()
    same(f, m)
    await step(8)
    f.rewindTo(0)
    same(f, m)
    f.fork()
    same(f, m)
    await step(9)
    expect(pair(m.mirror)).toEqual([3, 1])
  })

  it('F16 [TL21] the pair of the batches is the pair of the timeline after a fork', async () => {
    const { f } = await mirrored()
    const batches = batchesOf(f.container)
    f.rewindTo(2)
    expect([f.container.batchId, f.stepId]).toEqual([6, 2])
    f.fork()
    expect(pair(f.container)).toEqual([f.epoch, f.stepId])
    for (const n of [7, 8, 9]) {
      await f.actions.setCount(n)
      const batch = last(batches)
      expect([batch.epoch, batch.id]).toEqual([f.epoch, f.stepId])
      expect(batch.id).toBe(f.history.lastStepBatch)
    }
    f.rewindTo(3)
    expect([f.container.batchId, f.stepId]).toEqual([6, 3])
    f.fork()
    expect(pair(f.container)).toEqual([2, 3])
  })

  it('F17 [TL20; EP16, EP17] the hydration is dated by the pair; a container made from it follows', async () => {
    const { f } = await mirrored()
    const batches = batchesOf(f.container)
    f.rewindTo(2)
    f.fork()
    const forkBatch = last(batches)
    await f.actions.setCount(9)
    const h = f.container.getHydration()
    expect([h.batch, h.epoch, h.forkFrom]).toEqual([3, 1, 2])
    const c = fromHydration(h)
    expect(pair(c)).toEqual([1, 3])
    expect(c.forkFrom).toBe(2)
    await f.actions.setCount(4)
    c.applyBatch(copy(last(batches)))
    expect(c.getHydration().state).toEqual(f.container.getHydration().state)
    expect(code(() => c.applyBatch(copy(forkBatch)))).toBe('BATCH_GAP')

    const never: any = hist(true).f
    await counts(never, 5)
    expect(sorted(Object.keys(never.container.getHydration()))).toEqual(['batch', 'state'])
  })

  it('F18 [TL20; EP19] after a fork from the past, a node of the new branch never takes the id of one of the branch left', async () => {
    const run = hist(true)
    const f: any = run.f
    const m = mirrorOf(f)
    await f.actions.addTodo('d')
    const d = f.model.todos.at(3)
    const idD = f.idOf(d)
    await f.actions.setCount(1)
    f.rewindTo(0)
    expect(isAlive(d)).toBe(false)
    f.fork()
    await f.actions.addTodo('e')
    expect(last(run.journal).status).toBe('stepped')
    const idE = f.idOf(f.model.todos.at(3))
    expect(idE).not.toBe(idD)
    f.rewindTo(0)
    f.fastForward()
    expect(f.idOf(f.model.todos.at(3))).toBe(idE)
    same(f, m)
  })

  it('F19 [TL20; EP19, EP20] after a restore to a lower number whose state holds the nodes, the next step mints a new id', async () => {
    for (const run of [build(boardBase(), boardInput()), hist(true)]) {
      const f: any = run.f
      await f.actions.addTodo('d')
      const d = f.model.todos.at(3)
      const idD = f.idOf(d)
      f.restore(wireOf(f))
      expect(f.stepId).toBe(0)
      is(f.model.todos.at(3), d)
      expect(isAlive(d)).toBe(true)
      await f.actions.addTodo('e')
      expect(last(run.journal).status).toBe('stepped')
      expect(f.stepId).toBe(1)
      expect(pair(f.container)).toEqual([1, 1])
      const e = f.model.todos.at(4)
      expect(isAlive(e)).toBe(true)
      expect(f.idOf(e)).not.toBe(idD)
      is(f.model.todos.at(3), d)
    }
  })

  it('F20 [TL20; A2-F2, A2-F4] the facade: forkFrom is a plain read, fork is refused CONTAINER_READ_ONLY', async () => {
    const run = hist(true)
    const f: any = run.f
    expect(f.container.forkFrom).toBeUndefined()
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    expect(f.container.forkFrom).toBeUndefined()
    f.restore(given)
    expect(f.container.forkFrom).toBe(1)
    await f.actions.setCount(4)
    await f.actions.setCount(5)
    f.rewindTo(2)
    f.fork()
    expect(f.container.forkFrom).toBe(f.stepId)
    expect(f.stepId).toBe(2)
    expect(Object.keys(f.container)).toContain('forkFrom')
    expect(Object.keys(f.container)).not.toContain('fork')

    const off: any = build(boardBase(), boardInput()).f
    await off.actions.setCount(1)
    const read = (i: any): any => [getSnapshot(i.model), i.stepId, i.epoch, i.container.batchId, i.container.epoch, i.container.forkFrom]
    const refused = (i: any): void => {
      const before = read(i)
      const error = thrown(() => i.container.fork(() => undefined, { step: 0 }))
      expect(error?.code).toBe('CONTAINER_READ_ONLY')
      expect(error?.message).toContain('fork')
      expect(error?.message).toContain('restore')
      expect(read(i)).toEqual(before)
    }
    refused(off)
    refused(f)
    f.rewindTo(1)
    refused(f)

    const plain = onModel(f, () => { void f.container.forkFrom; void f.container.epoch })
    const observed = onModel(f, () => { void f.epoch })
    f.fork()
    expect(plain.runs()).toBe(1)
    expect(observed.runs()).toBe(2)
  })

  it('F21 [TL6, TL20; RV3] restore and reset with the history on land by a fork batch, one per landing', async () => {
    const f: any = hist(true).f
    const m = mirrorOf(f)
    await f.actions.setCount(1)
    const given = nowOf(f, { outcome: f.lastProposal })
    await f.actions.setCount(2)
    await f.actions.setCount(3)
    const batches = batchesOf(f.container)
    const landed = (id: number, epoch: number, base: { epoch: number; id: number }, count: number): void => {
      expect(batches).toHaveLength(count)
      const batch = last(batches)
      expect([batch.id, batch.epoch, batch.forkFrom]).toEqual([id, epoch, id])
      expect(batch.base).toEqual(base)
      same(f, m)
    }
    f.restore(given)
    landed(1, 1, { epoch: 0, id: 3 }, 1)
    expect(pair(f.container)).toEqual([1, 1])
    expect([f.history.length, f.history.oldest, f.history.tip, f.history.lastStepBatch]).toEqual([0, 1, 1, 1])
    f.restore(nowOf(f, { outcome: given.outcome }))
    landed(1, 2, { epoch: 1, id: 1 }, 2)
    f.reset(boardInput())
    landed(0, 3, { epoch: 2, id: 1 }, 3)
    expect(pair(f.container)).toEqual([3, 0])
  })

  it('F22 [TL7, TL10, TL21] [Daniel-2] three seeds: three hundred moves of actions, navigations, forks and restores; a mirror follows', async () => {
    let forksFromThePast = 0
    let forksAtTheTip = 0
    let crossings = 0
    let forksAfterACut = 0
    let restores = 0
    for (const seed of [1, 2, 3]) {
      const rng = random(seed)
      const base = boardBase()
        .addAcceptor('putBack', { mutator: (m: any, entry: any) => { m.todos.push(entry) } })
        .addActions({ putBack: (entry: any) => [{ type: 'putBack', payload: entry }] })
        .setRepresentation(show)
      const f: any = hist(16, base, boardInput()).f
      const m = mirrorOf(f)
      const state = (): any => ({ snapshot: getSnapshot(f.model), controlStates: sorted(f.controlStates), rep: repOf(f) })
      const record = new Map<number, any>([[0, state()]])
      let labels = 0
      let landings = 0
      let removed: any
      let cut = false

      for (let i = 0; i < 300; i++) {
        const where = `seed ${seed}, move ${i}`
        const draw = rng(30)
        let landed = false
        const afterCut = cut // "a fork after a cut" is the very next move
        if (draw === 0 || (draw > 3 && draw <= 16)) cut = false // a restore or an action: not a navigation
        if (draw === 0) { // a restore of the state shown, with no outcome: step 0
          if (f.detached) expect([where, code(() => f.restore(nowOf(f)))]).toEqual([where, 'DETACHED_READONLY'])
          else {
            const shownState = state()
            f.restore(nowOf(f))
            record.clear()
            record.set(0, shownState)
            landings++
            restores++
            landed = true
          }
        } else if (draw <= 3) {
          const position = f.stepId
          if (position === f.history.tip) forksAtTheTip++
          else forksFromThePast++
          if (afterCut) forksAfterACut++
          cut = false
          f.fork()
          for (const step of Array.from(record.keys())) if (step > position) record.delete(step)
          landings++
          landed = true
        } else if (draw <= 16) {
          const length = f.model.todos.length
          const kind = rng(7)
          let act: (() => Promise<void>) | undefined
          let taken: any
          if (kind === 0) { const n = rng(10); act = () => f.actions.setCount(n) }
          else if (kind === 1) { const t = `t${rng(4)}`; act = () => f.actions.setTitle(t) }
          else if (kind === 2) { const l = `n${labels++}`; act = () => f.actions.addTodo(l) }
          else if (kind === 3 && length > 0) {
            const t = f.model.todos.at(0)
            taken = { $id: idOf(t), label: t.label, done: t.done }
            act = () => f.actions.removeFirst()
          } else if (kind === 4) act = () => f.actions.reverse()
          else if (kind === 5 && length > 0) { const at = rng(length); act = () => f.actions.toggle(at) }
          else if (kind === 6 && removed !== undefined && !f.model.todos.toArray().some((t: any) => idOf(t) === removed.$id)) {
            const entry = removed
            act = () => f.actions.putBack(entry)
          }
          if (act !== undefined) {
            if (f.detached) expect([where, code(() => act!())]).toEqual([where, 'DETACHED_READONLY'])
            else {
              const before = f.stepId
              await act()
              if (f.stepId !== before) {
                record.set(f.stepId, state())
                if (taken !== undefined) removed = taken
              }
            }
          }
        } else {
          const from = f.stepId
          const { oldest, tip } = f.history
          const to = oldest + rng(tip - oldest + 1)
          if (to !== from) {
            const batchId = f.container.batchId
            const forkStep = f.container.forkFrom
            if (to < from) f.rewindTo(to)
            else f.fastForward(to)
            if (forkStep !== undefined && Math.min(from, to) < forkStep && Math.max(from, to) > forkStep) crossings++
            if (to < from && f.container.batchId - batchId >= 2) cut = true // the two navigation batches of H51
          }
        }
        expect([where, state()]).toEqual([where, record.get(f.stepId)])
        expect([where, f.detached]).toEqual([where, f.stepId !== f.history.tip])
        expect([where, f.epoch, f.container.epoch]).toEqual([where, landings, landings])
        same(f, m)
        if (landed) expect([where, f.container.batchId]).toEqual([where, f.stepId])
      }
    }
    expect(forksFromThePast).toBeGreaterThan(0)
    expect(forksAtTheTip).toBeGreaterThan(0)
    expect(crossings).toBeGreaterThan(0)
    expect(forksAfterACut).toBeGreaterThan(0)
    expect(restores).toBeGreaterThan(0)
  })

  it('F37 [TL16, TL20; Finding 9] a follower that publishes: it applies every batch and publishes those of the timeline', async () => {
    const f: any = hist(true).f
    const atCreation = copy(f.container.getHydration())
    const m = mirrorOf(f)
    const published: any[] = []
    const timeline: any[] = []
    f.container.subscribe((b: any) => {
      if (f.history.lastStepBatch === b.id) {
        timeline.push(b)
        published.push([b.epoch ?? 0, b.id, 'forkFrom' in b, modelOf(m)])
      }
    })
    const s = await counts(f, 5)
    f.rewindTo(2)
    f.fork()
    await f.actions.setCount(9)
    const t = getSnapshot(f.model)
    expect(published).toEqual([
      ...[1, 2, 3, 4, 5].map(i => [0, i, false, s[i]]),
      [1, 2, true, s[2]],
      [1, 3, false, t],
    ])
    expect(m.batches).toHaveLength(8)
    expect(m.errors).toEqual([])

    // the counter-case: a layer that applies the batches of the timeline only
    const other: any = fromHydration(atCreation)
    for (const b of timeline.slice(0, 5)) other.applyBatch(copy(b))
    expect(timeline[5].base).toEqual({ epoch: 0, id: 6 })
    expect(pair(other)).toEqual([0, 5])
    expect(code(() => other.applyBatch(copy(timeline[5])))).toBe('BATCH_GAP')
  })

  it('F38 [TL20; ENTORSE 1] [Daniel-2] the hydration after a navigation is ahead of the step; a container made from it follows', async () => {
    const { f } = await mirrored()
    const batches = batchesOf(f.container)
    const twin: any = hist(true).f
    await counts(twin, 2)

    f.rewindTo(2)
    const detached = f.container.getHydration()
    expect(sorted(Object.keys(detached))).toEqual(['batch', 'state'])
    expect(detached.batch).toBe(6)
    expect(detached.state).toEqual(twin.container.getHydration().state)
    f.fastForward()
    const h = f.container.getHydration()
    expect([h.batch, f.stepId]).toEqual([7, 5])
    const c = fromHydration(h)
    expect(pair(c)).toEqual([0, 7])
    await f.actions.setCount(6)
    expect(last(batches).id).toBe(8)
    c.applyBatch(copy(last(batches)))
    f.fork()
    const fork = last(batches)
    expect([fork.id, fork.epoch, fork.forkFrom]).toEqual([6, 1, 6])
    expect(fork.base).toEqual({ epoch: 0, id: 8 })
    c.applyBatch(copy(fork))
    expect(pair(c)).toEqual([1, 6])
    expect(c.forkFrom).toBe(6)
    expect(c.getHydration().state).toEqual(f.container.getHydration().state)
    f.rewindTo(5)
    f.fastForward()
    const after = f.container.getHydration()
    expect([after.batch, after.epoch, after.forkFrom, f.stepId]).toEqual([8, 1, 6, 6])
  })

  it('F39 [TL20; EP20; crafter FREE-RANK.md FR1] the second life goes on: with no key, an id the state holds takes the next free rank', async () => {
    const life1 = build(boardBase(), boardInput())
    const f: any = life1.f
    f.restore(wireOf(f))
    await f.actions.addTodo('d')
    const idD = f.idOf(f.model.todos.at(3))
    const saved = wireOf(f)
    const outcome = f.lastProposal

    const life2 = build(boardBase(), boardInput())
    const g: any = life2.f
    g.restore(copy(saved))
    expect([g.epoch, g.stepId]).toEqual([1, 0])
    expect(g.idOf(g.model.todos.at(3))).toBe(idD)
    // the key of this step is that of life 1's: `o:1.1:0` is held by `d`
    await g.actions.addTodo('e')
    expect(last(life2.journal).failed).toEqual([])
    expect(last(life2.journal).status).toBe('stepped')
    expect(g.stepId).toBe(1)
    expect(g.model.todos.length).toBe(5)
    expect(g.idOf(g.model.todos.at(4))).not.toBe(idD)
    expect(g.idOf(g.model.todos.at(3))).toBe(idD)

    // no longer needed, and still true: the outcome given with the state ...
    const life3 = build(boardBase(), boardInput())
    const h: any = life3.f
    h.restore({ ...copy(saved), outcome })
    expect([h.epoch, h.stepId]).toEqual([1, 1])
    await h.actions.addTodo('e')
    expect(last(life3.journal).status).toBe('stepped')
    expect(h.idOf(h.model.todos.at(4))).not.toBe(idD)

    // ... or another origin
    const life4 = build(boardBase(), boardInput(), { origin: 'other' })
    const k: any = life4.f
    // the state as it is carries life 1's root `$id`, which is not this root's (RC4): refused, nothing changed
    expect(code(() => k.restore(copy(saved)))).toBe('INVALID_VALUE')
    expect([k.epoch, k.stepId]).toEqual([0, 0])
    expect(k.model.todos.length).toBe(3)
    const { $id: _root, ...content } = copy(saved).data
    k.restore({ ...copy(saved), data: content })
    expect([k.epoch, k.stepId]).toEqual([1, 0])
    expect(k.idOf(k.model.todos.at(3))).toBe(idD)
    await k.actions.addTodo('e')
    expect(last(life4.journal).status).toBe('stepped')
    expect(k.idOf(k.model.todos.at(4))).not.toBe(idD)
  })
})
