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
 * ones) and prove it by counting `isAllowed`: a parked entry is `waited`, so it is asked again at its turn; a count above the number
 * of calls would show a park. They are green: there is nothing red to write. The guard pins the one chain that IS parked and must
 * keep its full limit of 50 (it starts with a call, the call's step is not a reaction step).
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

/** `inc` has a gate, counted: a parked call is asked again at its turn (`waited`), so `asked` exceeds `called`. */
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
  const parkedStart = async (limit: number | undefined): Promise<{ f: any; counts: Counts; errors: any[] }> => {
    const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
    const { errors, onError } = told()
    const { factory } = gauge(v, counts, limit)
    const f = factory.create({ n: 0, on: false, tick: 0 }, { onError })
    let asked = false
    f.container.autorun(() => { if (f.model.tick === 1 && !asked) { asked = true; drop(f.actions.start()) } })
    rawContainer(f).transaction(() => { f.model.tick = 1 })
    await settle()
    await settle()
    return { f, counts, errors }
  }

  // guard (green): the call IS parked (its gate is asked twice: at the call and at its turn), then the chain gets 50 steps, not 49
  it('[S13] a runaway chain after a parked call is cut at n = 50, with REACTIONS_DID_NOT_SETTLE', async () => {
    const { f, counts, errors } = await parkedStart(undefined)
    expect(counts.startAsked).toBe(2) // `start`: at the call, again at its turn after the park
    expect(f.model.n).toBe(50)
    expect(f.stepId).toBe(51) // `start`, then 50 steps of the reactions
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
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
  it('[S13] creation: runaway cut at 50, exactly 50 not cut, 51 cut at 50, and no call was asked twice', async () => {
    for (const [limit, cut] of [[undefined, true], [50, false], [51, true]] as const) {
      const counts: Counts = { asked: 0, called: 0, startAsked: 0 }
      const { errors, onError } = told()
      const f = gauge(v, counts, limit).factory.create({ n: 0, on: true, tick: 0 }, { onError })
      if (v.wait) await settle()
      expect(f.model.n).toBe(50)
      expect(codes(errors)).toEqual(cut ? [ReasonCode.reactionsDidNotSettle] : [])
      expect(counts.asked).toBe(counts.called)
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
        expect(counts.asked).toBe(counts.called) // no entry was parked: none was asked again at its turn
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
