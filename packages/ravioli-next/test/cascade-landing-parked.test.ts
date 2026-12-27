/**
 * S13 / RS10 / T26: the cascade limit and a parked first batch.
 *
 * Question: can the first batch of a landing (creation, `reset`, `restore`) be parked (T26), so that it restarts later through
 * `resume` -> `drain(first, [first])` with the default limit of 50 although the landing step is already counted (51 steps)?
 *
 * Finding: no. A first batch is parked only when `this.raw.transaction(root)` of `step` (or the record of `discardCall`) finds Crafter
 * waking the observers of a write that was not a step: `root` is queued, `entered` stays false (src/factory.ts, `step` `!entered`,
 * `discardCall` `!entered`). The first batch of a landing is stepped by `afterInitial` -> `drain` right after `runPass`, and:
 *   - `jump` (reset / restore) is refused with BUSY while Crafter is waking or in a foreign transaction (`foreign()`), and while an
 *     entry is parked (`this.parked`); its own commit, and the wake of its observers, are over when `transaction` returns, before `runPass`;
 *   - creation: the container is built inside the constructor and nobody holds it before `create` returns, so no write, no wake;
 *   - the awaited landing resumes from `hook`, always a microtask, never inside a wake;
 *   - a wake that a reaction's `do` starts (a raw write) ends inside that `do`, before `runPass` returns.
 * So at the moment the first batch is stepped, `activity` is never `waking`: it is never parked. The tests below try it (the hostile
 * ones) and see it in the cut itself: a first batch of a landing that was parked would not be cut at 50 (the engine refuses it,
 * `PARKED_PAST_LIMIT`). The guard pins the one chain that IS parked and must keep its full limit of 50 (it starts with a call, the
 * call's step is not a reaction step); its park is seen at the call: made while Crafter wakes, nothing is stepped nor recorded
 * until the wake is over.
 *
 * The counts of `isAllowed` prove no park: the guard is asked when the control states change, never by a call (GUARDS-CONTRACT.md,
 * C16), and this fixture declares none.
 */
import { createContainer, model, num, ReasonCode, settle } from './queue-rig'
import { bool } from './step-rig'
import { rawContainer } from './rig'

const drop = (p: any): void => { void p?.catch?.(() => undefined) }

const Gauge = model('Gauge', { n: num, on: bool, tick: num })

type Variant = { name: string; awaited: boolean; wait: boolean }
const variants: Variant[] = [
  { name: 'plain', awaited: false, wait: false },
  { name: 'awaited, never waits', awaited: true, wait: false },
  { name: 'awaited, waits (async)', awaited: true, wait: true },
]

const told = (): { errors: any[]; onError: (e: any) => void } => {
  const errors: any[] = []
  return { errors, onError: (e: any) => { errors.push(e) } }
}
const codes = (errors: any[]): string[] => errors.map(e => e?.code)

interface Counts { asked: number; called: number; startAsked: number }

/** `inc` and `start` have a gate, counted. */
const gauge = (v: Variant, counts: Counts, limit = Infinity, onDo?: (f: any) => void): any => {
  const holder: { f?: any } = {}
  const factory = createContainer(Gauge)
    .addAcceptor('inc', { condition: (d: any) => d.on === true, mutator: (d: any) => { d.n += 1 } })
    .addAcceptor('start', { mutator: (d: any) => { d.on = true } })
    .addActions({
      inc: { isAllowed: () => { counts.asked++; return true }, action: () => [{ type: 'inc', payload: {} }] },
      start: { isAllowed: () => { counts.startAsked++; return true }, action: () => [{ type: 'start', payload: {} }] },
    })
    .addStepReaction({
      runOnInit: true,
      awaited: v.awaited,
      when: ({ data }: any) => data.on === true && data.n < limit,
      do: ({ actions }: any) => {
        counts.called++
        if (onDo !== undefined && holder.f !== undefined) onDo(holder.f)
        drop(actions.inc())
        return v.wait ? Promise.resolve() : undefined
      },
    })
  return { factory, holder }
}

describe.each(variants)('[S13][T26] a chain started by a parked call keeps its limit of 50, $name', v => {
  /** A raw write (not a step) wakes an autorun that calls `start`: Crafter queued the step, the call is parked and resumed. */
  const parkedStart = async (limit: number | undefined): Promise<{ f: any; counts: Counts; errors: any[]; journal: any[]; atCall: any }> => {
    const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
    const { errors, onError } = told()
    const journal: any[] = []
    const { factory } = gauge(v, counts, limit)
    const f = factory.create({ n: 0, on: false, tick: 0 }, { onError, journal: (o: any) => { journal.push(o) } })
    let asked = false
    let atCall: any
    f.container.autorun(() => {
      if (f.model.tick === 1 && !asked) {
        asked = true
        drop(f.actions.start())
        // what the call left behind it, seen before the wake of the raw write is over
        atCall = f.container.untracked(() => ({ activity: f.container.activity, stepId: f.stepId, on: f.model.on, records: journal.length }))
      }
    })
    rawContainer(f).transaction(() => { f.model.tick = 1 })
    await settle()
    await settle()
    return { f, counts, errors, journal, atCall }
  }

  // guard (green): the call IS parked (not stepped at the call, its record is the first one after the wake), then the chain gets 50 steps, not 49
  it('[S13] a runaway chain after a parked call is cut at n = 50, with REACTIONS_DID_NOT_SETTLE', async () => {
    const { f, counts, errors, journal, atCall } = await parkedStart(undefined)
    expect(atCall).toEqual({ activity: 'waking', stepId: 0, on: false, records: 0 })
    expect(journal[0]).toMatchObject({ seq: 1, step: 1, status: 'stepped' })
    expect(journal[0].accepted.map((a: any) => a.mutation.type)).toEqual(['start'])
    expect(f.model.n).toBe(50)
    expect(f.stepId).toBe(51) // `start`, then 50 steps of the reactions
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
    expect(counts.startAsked).toBe(1) // C16: once, the control states never change
  })

  it('[S13] a chain that settles after exactly 50 steps after a parked call is not cut', async () => {
    const { f, errors } = await parkedStart(50)
    expect(f.model.n).toBe(50)
    expect(errors).toEqual([])
  })

  it('[S13] a chain that would need 51 steps after a parked call is cut at 50', async () => {
    const { f, errors } = await parkedStart(51)
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })
})

describe.each(variants)('[S13][RS10][T26] the first batch of a landing is never parked, $name', v => {
  // The same three outcomes at creation: no handle on the container exists before `create` returns, so nothing can wake it
  it('[S13] creation: runaway cut at 50, exactly 50 not cut, 51 cut at 50, and the guard is asked once (C16)', async () => {
    for (const [limit, cut] of [[undefined, true], [50, false], [51, true]] as const) {
      const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
      const { errors, onError } = told()
      const f = gauge(v, counts, limit).factory.create({ n: 0, on: true, tick: 0 }, { onError })
      if (v.wait) await settle()
      expect(f.model.n).toBe(50)
      expect(codes(errors)).toEqual(cut ? [ReasonCode.reactionsDidNotSettle] : [])
      expect(counts.called).toBeGreaterThanOrEqual(50)
      expect(counts.asked).toBe(1)
    }
  })

  // Hostile: the observers of the landing's own commit call an action and write the container raw while they wake (all inside `jump`'s
  // transaction, over before `runPass`), and `do` writes the container raw in a transaction whose observers wake inside `do`.
  for (const form of ['reset', 'restore'] as const) {
    it(`[RS10][T26] ${form}: observers that wake on the landing, or inside a reaction, do not park the first batch`, async () => {
      for (const [limit, cut] of [[undefined, true], [50, false], [51, true]] as const) {
        const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
        const { errors, onError } = told()
        const { factory, holder } = gauge(v, counts, limit, f => { rawContainer(f).transaction(() => { f.model.tick += 1 }) })
        const f = factory.create({ n: 0, on: false, tick: 0 }, { onError })
        holder.f = f
        let wakes = 0
        f.container.autorun(() => { void f.model.tick; void f.model.on; wakes++ })
        const before = wakes
        if (form === 'reset') f.reset({ n: 0, on: true, tick: 0 })
        else f.restore({ data: { n: 0, on: true, tick: 0 }, controlStates: [] })
        if (v.wait) await settle()
        await settle()
        expect(wakes).toBeGreaterThan(before) // observers did wake, on the landing and inside the reactions
        expect(f.model.n).toBe(50)
        expect(codes(errors)).toEqual(cut ? [ReasonCode.reactionsDidNotSettle] : [])
        expect(counts.called).toBeGreaterThanOrEqual(50)
        expect(counts.asked).toBe(1) // C16: once, at the first read of the tag
      }
    })
  }

  // A landing asked while Crafter is waking is refused, not parked: the only door to a park at a landing is shut (RS3)
  it('[RS3][T26] reset and restore asked from an observer that wakes on a raw write are refused with BUSY', async () => {
    const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
    const { errors, onError } = told()
    const f = gauge(v, counts, undefined).factory.create({ n: 0, on: false, tick: 0 }, { onError })
    const thrown: any[] = []
    let asked = false
    f.container.autorun(() => {
      if (f.model.tick === 1 && !asked) {
        asked = true
        for (const jump of [() => f.reset({ n: 0, on: true, tick: 0 }), () => f.restore({ data: { n: 0, on: true, tick: 0 }, controlStates: [] })]) {
          try { jump() } catch (e) { thrown.push(e) }
        }
      }
    })
    rawContainer(f).transaction(() => { f.model.tick = 1 })
    await settle()
    expect(thrown).toHaveLength(2)
    expect(f.model.n).toBe(0)
    expect(f.model.on).toBe(false)
    expect(errors).toEqual([])
    expect(counts.called).toBe(0)
  })
})
