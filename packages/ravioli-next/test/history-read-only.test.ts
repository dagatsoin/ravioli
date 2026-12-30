/**
 * K1, the open history: the past is read-only (spec/K1-OPEN-HISTORY.md, k), "Safety 1"; j), group 5): KT28 to KT35. Each case
 * on `hist(true)` and, where the member exists, on `open()`: three steps, then `rewindTo(1)`. On `hist(true)`, KT28 to KT31,
 * KT34 and KT35 are pins, green; on `open()` they are red until the class exists.
 */
import { code, counts, hist, open, stepOf, still, twin } from './history-rig'
import { boardBase, boardInput, deferred, nowOf, quiet, rejected, settle } from './r5-rig'
import type { Run } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

type Make = (base?: any) => Run
const onTrue: Make = (base = boardBase()) => hist(true, base)
const onOpen: Make = (base = boardBase()) => open({}, base)

/** Three steps, then `rewindTo(1)`. */
async function detached(run: Run): Promise<any> {
  const f: any = run.f
  await counts(f, 3)
  f.rewindTo(1)
  return f
}

async function action(make: Make): Promise<void> {
  const ran = { n: 0 }
  const run = make(boardBase().addActions({ spy: () => { ran.n++; return [{ type: 'setNote', payload: 'spy' }] } }))
  const f = await detached(run)
  expect(still(run, () => f.actions.spy())?.code).toBe('DETACHED_READONLY')
  expect(ran.n).toBe(0)
}

async function inFlight(make: Make): Promise<void> {
  const gate = deferred()
  const run = make(boardBase().addActions({
    slow: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setNote', payload: 'slow' }] } },
  }))
  const f: any = run.f
  await counts(f, 3)
  const call = f.actions.slow()
  f.rewindTo(1)
  const lines = run.journal.length
  const p = f.lastProposal
  gate.resolve()
  expect((await rejected(call))?.code).toBe('DETACHED_READONLY')
  expect(run.journal).toHaveLength(lines)
  expect(f.lastProposal === p).toBe(true)
  expect(f.stepId).toBe(1)
  f.fastForward()
  await settle()
  expect([f.stepId, f.history.tip, f.model.note]).toEqual([3, 3, ''])
  expect(run.journal).toHaveLength(lines)
}

async function trim(make: Make): Promise<void> {
  const run = make()
  const f = await detached(run)
  for (const step of [1, 0]) {
    const error = still(run, () => f.history.trim(step))
    expect([step, error?.code]).toEqual([step, 'DETACHED_READONLY'])
  }
}

async function noReaction(make: Make): Promise<void> {
  const ran = { n: 0 }
  const run = make(boardBase().addStepReaction({ runOnInit: false, when: () => true, do: () => { ran.n++ } }))
  const f: any = run.f
  await counts(f, 3)
  const before = ran.n
  expect(before).toBeGreaterThan(0)
  f.rewindTo(1)
  f.fastForward(2)
  f.fastForward()
  await settle()
  expect(ran.n).toBe(before)
}

async function keptActions(make: Make): Promise<void> {
  const kept: { actions?: any } = {}
  const run = make(boardBase().addStepReaction({ runOnInit: false, do: ({ actions }: any) => { kept.actions = actions } }))
  const f = await detached(run)
  expect(still(run, () => kept.actions.setCount(9))?.code).toBe('DETACHED_READONLY')
  expect(f.stepId).toBe(1)
}

describe('the past is read-only', () => {
  it('KT28 [k)] on hist(true): an action is DETACHED_READONLY at the call, its function does not run (a pin, green)', async () => {
    await action(onTrue)
  })

  it('KT28 [k)] on open(): an action is DETACHED_READONLY at the call, its function does not run', async () => {
    await action(onOpen)
  })

  it('KT29 [k)] on hist(true): compose is DETACHED_READONLY, its function does not run (a pin, green)', async () => {
    const run = onTrue()
    const f = await detached(run)
    let ran = 0
    const error = still(run, () => f.compose((a: any) => { ran++; return [a.setCount(9)] }))
    expect(error?.code).toBe('DETACHED_READONLY')
    expect(ran).toBe(0)
  })

  it('KT30 [k)] on hist(true): an asynchronous action that resolves while detached is not presented (a pin, green)', async () => {
    await inFlight(onTrue)
  })

  it('KT30 [k)] on open(): an asynchronous action that resolves while detached is not presented', async () => {
    await inFlight(onOpen)
  })

  it('KT31 [k)] on hist(true): restore and reset are DETACHED_READONLY (a pin, green)', async () => {
    const run = onTrue()
    const f = await detached(run)
    const given = nowOf(f)
    for (const call of [() => f.restore(given), () => f.reset(boardInput())]) {
      expect(still(run, call)?.code).toBe('DETACHED_READONLY')
    }
  })

  it('KT32 [k), d)] on hist(true): trim is DETACHED_READONLY', async () => {
    await trim(onTrue)
  })

  it('KT32 [k), d)] on open(): trim is DETACHED_READONLY', async () => {
    await trim(onOpen)
  })

  it('KT33 [k), b)] on open(): localFork is DETACHED_READONLY, the message naming fastForward() and not localFork', async () => {
    const run = onOpen()
    const f = await detached(run)
    const t: any = twin().f
    await t.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(2))
    expect(code(() => f.history.at(3))).toBeUndefined()
    for (const call of [() => f.localFork(1), () => f.localFork(1, b), () => f.localFork(3)]) {
      const error = still(run, call)
      expect(error?.code).toBe('DETACHED_READONLY')
      expect(error?.message).toContain('fastForward()')
      expect(error?.message).not.toContain('localFork')
    }
  })

  it('KT34 [k)] on hist(true): no reaction runs while the instance moves on its path (a pin, green)', async () => {
    await noReaction(onTrue)
  })

  it('KT34 [k)] on open(): no reaction runs while the instance moves on its path', async () => {
    await noReaction(onOpen)
  })

  it('KT35 [k)] on hist(true): a reaction that kept actions and calls later is refused (a pin, green)', async () => {
    await keptActions(onTrue)
  })

  it('KT35 [k)] on open(): a reaction that kept actions and calls later is refused', async () => {
    await keptActions(onOpen)
  })
})
