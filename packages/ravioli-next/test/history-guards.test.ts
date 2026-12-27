/**
 * Time travel, lot 1, with the guards of alpha.6 (spec/TIME-TRAVEL.md, TL10, TL10b; GUARDS-CONTRACT.md G8 to G11, G15; tests H47 to
 * H50). The instance is used as `create` returns it: the `guard` of the rig wraps the actions and would lose their tag.
 */
import { boardBase, boardInput, onModel, quiet, thrown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const base = (): any =>
  boardBase().addActions({
    big: {
      isAllowed: ({ controlStates }: any) => controlStates.includes('BIG'),
      action: () => [{ type: 'setNote', payload: 'big' }],
    },
  })

/** `setCount(7)` (BIG), then `setCount(1)` (not BIG). */
async function twoSteps(factory: any = base()): Promise<any> {
  const f = factory.create(boardInput(), { history: true })
  await f.actions.setCount(7)
  await f.actions.setCount(1)
  return f
}

// needs alpha.6 guards (fix/guards-compose); unskip when rebased
describe.skip('the guards at a position of the past', () => {
  it('H47 [TL10, G8, G9] the tag follows the position, and its readers are told', async () => {
    const f = await twoSteps()
    expect(f.actions.big.enabled).toBe(false)
    const reader = onModel(f, () => { void f.actions.big.enabled })
    f.rewindTo(1)
    expect(f.actions.big.enabled).toBe(true)
    expect(reader.runs()).toBe(2)
    f.fastForward()
    expect(f.actions.big.enabled).toBe(false)
  })

  it('H48 [TL10b, G10] detached, the tag true: the call throws DETACHED_READONLY', async () => {
    const f = await twoSteps()
    f.rewindTo(1)
    expect(f.actions.big.enabled).toBe(true)
    expect(thrown(() => f.actions.big())?.code).toBe('DETACHED_READONLY')
  })

  it('H49 [TL10b, G15] detached: compose throws DETACHED_READONLY and its function is not run', async () => {
    const f = await twoSteps()
    f.rewindTo(1)
    let runs = 0
    expect(thrown(() => f.compose(({ big }: any) => { runs++; return [big()] }))?.code).toBe('DETACHED_READONLY')
    expect(runs).toBe(0)
  })

  it('H50 [TL10, G11] a transformation is given `enabled` of the position', async () => {
    const f = await twoSteps(base().setRepresentation(({ enabled }: any) => ({ big: enabled.big })))
    f.rewindTo(1)
    expect(f.representation.big).toBe(true)
    f.fastForward()
    expect(f.representation.big).toBe(false)
  })

  it('F34 [TL11, G8 to G10] after a fork() on the past the tag is that of the position and the action is presented', async () => {
    const f = await twoSteps()
    f.rewindTo(1)
    expect(f.actions.big.enabled).toBe(true)
    const reader = onModel(f, () => { void f.actions.big.enabled })
    f.fork()
    expect(f.actions.big.enabled).toBe(true)
    expect(reader.runs()).toBe(1)
    await f.actions.big()
    expect(f.lastProposal.status).not.toBe('discarded')
    expect([f.stepId, f.epoch]).toEqual([2, 1])
  })
})
