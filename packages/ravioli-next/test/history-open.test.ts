/**
 * K1, the open history: its settings, what it refuses (spec/K1-OPEN-HISTORY.md, a) and j)): KT6 to KT9, and P2 and P14 of lot 4,
 * edited as j) says. P1 of lot 4 is KT6 and KT7; P16 is KT9. Written before any code of K1.
 */
import { counts, hist, open, stepOf, still, twin } from './history-rig'
import { batchesOf, boardBase, boardInput, build, getSnapshot, nowOf, quiet, thrown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

describe('the settings of the history', () => {
  const refusals: Array<[string, unknown, string]> = [
    ['{ size: 0 }', { size: 0 }, 'size'],
    ['{ size: true }', { size: true }, 'size'],
    ['{ size: 1.5 }', { size: 1.5 }, 'size'],
    ['{ calls: 1 }', { calls: 1 }, 'calls'],
    ['{ open: "yes" }', { open: 'yes' }, 'open'],
    ['{ keep: 3 }', { keep: 3 }, 'keep'],
    ['{ open: true, size: 8 }', { open: true, size: 8 }, 'size'],
    ['{ open: true, calls: false }', { open: true, calls: false }, 'calls'],
    ['[]', [], ''],
    ['null', null, ''],
  ]

  it.each(refusals)('KT6 P1 [a] history: %s: create throws INVALID_VALUE, the message naming what is at fault', (_name, history, word) => {
    const error = thrown(() => boardBase().create(boardInput(), { history }))
    expect(error?.code).toBe('INVALID_VALUE')
    expect(error?.message).toContain(word)
  })

  it.each<[string, unknown, number]>([
    ['{}', {}, 256],
    ['{ size: 4 }', { size: 4 }, 4],
    ['{ calls: true }', { calls: true }, 256],
    ['{ open: true }, with no checkProposals', { open: true }, Infinity],
    ['{ open: true, calls: true }', { open: true, calls: true }, Infinity],
  ])('KT7 P1 [a] history: %s is created, and reads its size', (_name, history, size) => {
    const f: any = hist(history).f
    expect(f.history.size).toBe(size)
  })
})

describe('an open history is never pushed out', () => {
  it('KT8 [a] open: 300 steps stay, and step 0 is reached', async () => {
    const f: any = open().f
    const s = await counts(f, 300)
    expect(f.history.oldest).toBe(0)
    expect(f.history.length).toBe(300)
    f.rewindTo(0)
    expect(getSnapshot(f.model)).toEqual(s[0])
  })

  it('KT8 [a] a history of size 4 pushes the oldest steps out (a pin, green)', async () => {
    const f: any = hist(4).f
    await counts(f, 6)
    expect(f.history.oldest).toBe(2)
  })
})

describe('what an open history refuses', () => {
  it('KT9 P16 [a] restore, reset, fork() and compose: INVALID_VALUE naming open, and the epoch never moves', async () => {
    const run = open()
    const f: any = run.f
    await counts(f, 3)
    const refused = (call: () => unknown): any => {
      const error = still(run, call)
      expect(error?.code).toBe('INVALID_VALUE')
      expect(error?.message).toContain('open')
      return error
    }
    refused(() => f.restore(nowOf(f)))
    refused(() => f.restore({ data: 5, controlStates: [] }))
    refused(() => f.reset(boardInput()))
    refused(() => f.fork())
    let ran = 0
    const error = refused(() => f.compose((a: any) => { ran++; return [a.setCount(9)] }))
    expect(error.message).toContain('call an action')
    expect(ran).toBe(0)
    f.rewindTo(2)
    refused(() => f.fork())
    expect(f.epoch).toBe(0)

    const t: any = twin().f
    await counts(t, 3)
    t.restore(nowOf(t))
    t.reset(boardInput())
    t.fork()
    expect(t.epoch).toBe(3)
  })

  // CONTRACT-QUESTION: a), 5, gives the code and the message of the refusal of the `compose` a reaction is handed, not how it
  // is told; read here as for `instance.compose`: thrown at the call, inside the reaction
  it('KT50 [a)] the compose a reaction is handed: INVALID_VALUE naming open, its function does not run', async () => {
    const told: any[] = []
    let ran = 0
    const base = boardBase().addStepReaction({
      runOnInit: false,
      once: true,
      do: ({ compose }: any) => { told.push(thrown(() => compose((a: any) => { ran++; return [a.setTitle('x')] }))) },
    })
    const f: any = open({}, base).f
    await f.actions.setCount(1)

    expect(told.map(e => e?.code)).toEqual(['INVALID_VALUE'])
    expect(told[0]?.message).toContain('open')
    expect(told[0]?.message).toContain('call an action')
    expect(ran).toBe(0)
    expect([f.stepId, f.history.tip, f.model.title]).toEqual([1, 1, 'Board'])
  })
})

describe('the other histories', () => {
  it('P2 [a), b)] history off: HISTORY_DISABLED; a history that is not open: localFork is INVALID_VALUE naming open', async () => {
    const off: any = build(boardBase(), boardInput()).f
    expect(off.history).toBeUndefined()
    expect(thrown(() => off.localFork(0))?.code).toBe('HISTORY_DISABLED')

    const run = twin()
    const f: any = run.f
    await counts(f, 2)
    const t: any = twin().f
    const b = await stepOf(t, t => t.actions.setCount(1))
    for (const call of [() => f.localFork(0), () => f.localFork(0, b)]) {
      const error = still(run, call)
      expect(error?.code).toBe('INVALID_VALUE')
      expect(error?.message).toContain('open')
    }
  })

  it('P14 [a)] on a model with no reaction, an open history changes nothing else: the states, the journals, the batches', async () => {
    const base = (): any => boardBase().addActions({
      slow: { isAsync: true, action: async () => [{ type: 'setTitle', payload: 's' }] },
    })
    const run = open({}, base())
    const f: any = run.f
    const other = twin({}, base())
    const t: any = other.f
    const mine = batchesOf(f.container)
    const theirs = batchesOf(t.container)

    /** Steps, a `rejected`, an `unchanged`, an asynchronous action. */
    const calls: Array<(i: any) => Promise<void>> = [
      i => i.actions.setCount(1),
      i => i.actions.addTodo('d'),
      i => i.actions.never(),
      i => i.actions.setCount(1),
      i => i.actions.slow(),
      i => i.actions.toggle(0),
      i => i.actions.reverse(),
    ]
    for (let k = 0; k < calls.length; k++) {
      await calls[k](f)
      await calls[k](t)
      expect([k, f.container.getHydration().state]).toEqual([k, t.container.getHydration().state])
    }
    expect(run.journal).toEqual(other.journal)
    expect(mine).toEqual(theirs)
  })
})
