/**
 * S13 / RS10 / S16: the cascade limit is the same wherever the chain starts. "After the step of a call, the reactions may
 * propose 50 steps in a row. The 51st is not presented." A chain of `runOnInit` reactions started at CREATION (and one
 * replayed by `restore` / `reset`, RS10: "The cascade limit (S13) counts from the arrival") stops at 50 reaction steps,
 * as the chain an action call starts, with the same error (REACTIONS_DID_NOT_SETTLE, told to `onError`: S16, RS13).
 * Found by the differential test of Jared (`ravioli-level-cut.mjs`): the chain at creation ran 51 steps.
 */
import { createContainer, model, num, ReasonCode } from './queue-rig'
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
