/**
 * S13 / RS10 / S16: the cascade limit is the same wherever the chain starts. "After the step of a call, the reactions may
 * propose 50 steps in a row. The 51st is not presented." A chain of `runOnInit` reactions started at CREATION (and one
 * replayed by `restore` / `reset`, RS10: "The cascade limit (S13) counts from the arrival") stops at 50 reaction steps,
 * as the chain an action call starts, with the same error (REACTIONS_DID_NOT_SETTLE, told to `onError`: S16, RS13).
 * Found by the differential test of Jared (`ravioli-level-cut.mjs`): the chain at creation ran 51 steps.
 */
import { createContainer, model, num, ReasonCode, settle } from './queue-rig'
import { bool } from './step-rig'

const drop = (p: any): void => { void p?.catch?.(() => undefined) }

const Counter = model('Counter', { n: num, on: bool })

/** `n` counts the steps of the reactions; the reaction runs while `on` and `n < limit` (no limit: a runaway chain). */
const counterBase = (runOnInit: boolean, limit = Infinity): any =>
  createContainer(Counter)
    .addAcceptor('inc', { condition: (d: any) => d.on === true, mutator: (d: any) => { d.n += 1 } })
    .addAcceptor('start', { mutator: (d: any) => { d.on = true } })
    .addActions({ inc: () => [{ type: 'inc', payload: {} }], start: () => [{ type: 'start', payload: {} }] })
    .addStepReaction({
      runOnInit,
      when: ({ data }: any) => data.on === true && data.n < limit,
      do: ({ actions }: any) => { drop(actions.inc()) },
    })

const told = (): { errors: any[]; onError: (e: any) => void } => {
  const errors: any[] = []
  return { errors, onError: (e: any) => { errors.push(e) } }
}
const codes = (errors: any[]): string[] => errors.map(e => e?.code)

describe('[S13] the cascade limit is the same at creation as after a call', () => {
  it('[S13] a runaway chain started by an action call stops at n = 50, and the cut is told with REACTIONS_DID_NOT_SETTLE', async () => {
    const { errors, onError } = told()
    const f = counterBase(false).create({ n: 0, on: false }, { onError })
    await f.actions.start()
    expect(f.model.n).toBe(50)
    expect(f.stepId).toBe(51) // `start`, then 50 steps of the reactions
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  it('[S13][S16] a runaway chain started at creation (runOnInit) stops at n = 50 too, with the same error', () => {
    const { errors, onError } = told()
    const f = counterBase(true).create({ n: 0, on: true }, { onError })
    expect(f.model.n).toBe(50)
    expect(f.stepId).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  it('[S13] a chain that settles after exactly 50 steps at creation is not cut', () => {
    const { errors, onError } = told()
    const f = counterBase(true, 50).create({ n: 0, on: true }, { onError })
    expect(f.model.n).toBe(50)
    expect(f.stepId).toBe(50)
    expect(errors).toEqual([])
  })

  it('[S13] a chain that would need 51 steps at creation is cut at 50', () => {
    const { errors, onError } = told()
    const f = counterBase(true, 51).create({ n: 0, on: true }, { onError })
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  it('[S13] a chain that settles after exactly 50 steps after a call is not cut', async () => {
    const { errors, onError } = told()
    const f = counterBase(false, 50).create({ n: 0, on: false }, { onError })
    await f.actions.start()
    expect(f.model.n).toBe(50)
    expect(errors).toEqual([])
  })
})

describe('[RS10] the cascade limit counts from the arrival of a restore and of a reset', () => {
  it('[RS10][RS13] a runaway chain replayed by `reset` stops at 50 reaction steps, told to onError', () => {
    const { errors, onError } = told()
    const f = counterBase(true).create({ n: 0, on: false }, { onError })
    expect(f.model.n).toBe(0)
    f.reset({ n: 0, on: true })
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  it('[RS10] a chain replayed by `reset` that settles after exactly 50 steps is not cut', () => {
    const { errors, onError } = told()
    const f = counterBase(true, 50).create({ n: 0, on: false }, { onError })
    f.reset({ n: 0, on: true })
    expect(f.model.n).toBe(50)
    expect(errors).toEqual([])
  })

  it('[RS10][RS13] a runaway chain replayed by `restore` stops at 50 reaction steps, told to onError', () => {
    const { errors, onError } = told()
    const f = counterBase(true).create({ n: 0, on: false }, { onError })
    f.restore({ data: { n: 0, on: true }, controlStates: [] })
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  it('[RS10] a chain replayed by `restore` that settles after exactly 50 steps is not cut', () => {
    const { errors, onError } = told()
    const f = counterBase(true, 50).create({ n: 0, on: false }, { onError })
    f.restore({ data: { n: 0, on: true }, controlStates: [] })
    expect(f.model.n).toBe(50)
    expect(errors).toEqual([])
  })
})

/**
 * The same limit through the three loops of the engine: the plain one (`drain` with locals, `chainPlain`), the awaited one that
 * never waits (an `awaited` reaction whose `do` hands back nothing: `loop`, `chain`, `account`, `sync` creation) and the awaited
 * one that waits (`do` hands back a promise: creation returns busy, `afterInitial` runs with `sync = false`, `loop` is resumed
 * by `hook`). A step of the reactions is counted from the chain's first batch, so each variant must give n = 50, never 49 or 51.
 *
 * Which line each test guards (src/factory.ts, with the fix applied):
 *   - `limit - 1` at :1028 / :1030 (creation): the runaway and the 51-step tests at creation, in the sync and the async variants;
 *   - `d.limit = limit` at :753 and `this.chain(.., d.limit)` at :804 (awaited `drain` and `loop`): the awaited landings;
 *   - `c.limit = limit` at :895 and `c.napSteps >= c.limit` at :943 (awaited `chain` / `account`): the awaited landings;
 *   - `cut = limit` / `cut = CASCADE_LIMIT` at :765 / :777 and `napSteps >= limit` at :863 (plain): the plain landings and queue;
 *   - `d.limit = CASCADE_LIMIT` at :816: the awaited queue test (a queued chain would stop at 49 if the landing limit survived).
 */
type Variant = { name: string; awaited: boolean; wait: boolean }
const variants: Variant[] = [
  { name: 'plain', awaited: false, wait: false },
  { name: 'awaited, never waits', awaited: true, wait: false },
  { name: 'awaited, waits (async)', awaited: true, wait: true },
]

/** The counter of `counterBase`, with a `zero` action (n = 0) and a reaction that is `awaited` and/or hands back a promise. */
const counter = (v: Variant, runOnInit: boolean, limit = Infinity): any =>
  createContainer(Counter)
    .addAcceptor('inc', { condition: (d: any) => d.on === true, mutator: (d: any) => { d.n += 1 } })
    .addAcceptor('zero', { mutator: (d: any) => { d.n = 0 } })
    .addActions({ inc: () => [{ type: 'inc', payload: {} }], zero: () => [{ type: 'zero', payload: {} }] })
    .addStepReaction({
      runOnInit,
      awaited: v.awaited,
      when: ({ data }: any) => data.on === true && data.n < limit,
      do: ({ actions }: any) => { drop(actions.inc()); return v.wait ? Promise.resolve() : undefined },
    })

/** `create`, then lets the chain run to its end when the variant waits. */
const born = async (v: Variant, runOnInit: boolean, input: any, limit: number | undefined, options: any): Promise<any> => {
  const f = counter(v, runOnInit, limit).create(input, options)
  if (v.wait) await settle()
  return f
}

describe.each(variants)('[S13][RS10] the limit at a landing, $name', v => {
  // guards :1028 / :1030 (creation) and, awaited, :753 / :895 / :943: a runaway chain is cut at 50 and told
  it('[S13][S16] a runaway chain at creation is cut at n = 50, told with REACTIONS_DID_NOT_SETTLE', async () => {
    const { errors, onError } = told()
    const f = await born(v, true, { n: 0, on: true }, undefined, { onError })
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  // guards the `>=` against `>` at :863 / :943 (a chain that settles at 50 is not cut) and the `- 1` of creation (not cut at 49)
  it('[S13] a chain that settles at exactly 50 at creation is not cut', async () => {
    const { errors, onError } = told()
    const f = await born(v, true, { n: 0, on: true }, 50, { onError })
    expect(f.model.n).toBe(50)
    expect(errors).toEqual([])
  })

  // guards :1028 / :1030: with the plain limit of 50 after the first batch a chain needing 51 would reach 51
  it('[S13] a chain that needs 51 steps at creation is cut at 50', async () => {
    const { errors, onError } = told()
    const f = await born(v, true, { n: 0, on: true }, 51, { onError })
    expect(f.model.n).toBe(50)
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle])
  })

  // guards the same lines for `reset`: the landing of a reset replays the chain with the same limit (RS10)
  it('[RS10][RS13] a runaway chain at `reset` is cut at 50; one that settles at 50 is not; one that needs 51 is cut at 50', async () => {
    for (const [limit, n, cut] of [[undefined, 50, true], [50, 50, false], [51, 50, true]] as const) {
      const { errors, onError } = told()
      const f = await born(v, true, { n: 0, on: false }, limit, { onError })
      f.reset({ n: 0, on: true })
      if (v.wait) await settle()
      expect(f.model.n).toBe(n)
      expect(codes(errors)).toEqual(cut ? [ReasonCode.reactionsDidNotSettle] : [])
    }
  })

  // guards the same lines for `restore`
  it('[RS10][RS13] a runaway chain at `restore` is cut at 50; one that settles at 50 is not; one that needs 51 is cut at 50', async () => {
    for (const [limit, n, cut] of [[undefined, 50, true], [50, 50, false], [51, 50, true]] as const) {
      const { errors, onError } = told()
      const f = await born(v, true, { n: 0, on: false }, limit, { onError })
      f.restore({ data: { n: 0, on: true }, controlStates: [] })
      if (v.wait) await settle()
      expect(f.model.n).toBe(n)
      expect(codes(errors)).toEqual(cut ? [ReasonCode.reactionsDidNotSettle] : [])
    }
  })

  // guards :777 (plain) / :816 (awaited): the limit of the landing is for the landing chain only. The subscriber calls `zero`
  // while the landing chain runs; it waits in the queue, and its own runaway chain (n back to 0, then 50 steps) must reach 50, not 49.
  it('[S13][RS10] a call made during the landing chain has a full chain of 50 steps of its own', async () => {
    const { errors, onError } = told()
    const f = await born(v, true, { n: 0, on: false }, undefined, { onError })
    let called = false
    f.container.subscribe(() => { if (!called) { called = true; drop(f.actions.zero()) } })
    f.reset({ n: 0, on: true })
    if (v.wait) await settle()
    await settle()
    expect(called).toBe(true)
    expect(f.model.n).toBe(50) // `zero` ran after the landing chain was cut, then 50 steps again
    expect(codes(errors)).toEqual([ReasonCode.reactionsDidNotSettle, ReasonCode.reactionsDidNotSettle])
  })
})

describe('[S16][RS13] without `onError`, the cut at a landing goes to console.error', () => {
  let spy: jest.SpyInstance
  beforeEach(() => { spy = jest.spyOn(console, 'error').mockImplementation(() => undefined) })
  afterEach(() => { spy.mockRestore() })
  const cuts = (): any[] => spy.mock.calls.map(c => c[0]).filter(e => e?.code === ReasonCode.reactionsDidNotSettle)

  // guards the `this.options.onError === undefined` branch of `finish` (:993) reached by the chain of creation
  it.each(variants)('[S16] creation, $name', async v => {
    await born(v, true, { n: 0, on: true }, undefined, {})
    expect(cuts()).toHaveLength(1)
  })

  // guards the same for the chain replayed by `reset` and by `restore`
  it.each(variants)('[RS13] reset and restore, $name', async v => {
    const f = await born(v, true, { n: 0, on: false }, undefined, {})
    f.reset({ n: 0, on: true })
    if (v.wait) await settle()
    expect(cuts()).toHaveLength(1)
    f.restore({ data: { n: 0, on: true }, controlStates: [] })
    if (v.wait) await settle()
    expect(cuts()).toHaveLength(2)
  })
})
