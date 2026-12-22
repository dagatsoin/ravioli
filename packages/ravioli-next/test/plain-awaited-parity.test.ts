/**
 * Differential guard (R4 review): the fast path of an instance with no awaited reaction (`chainPlain`, `plainPass`, `plainEnd`,
 * the plain branch of `drain`) duplicates the awaited machinery. The same scenario is run on instance A, no awaited reaction,
 * and on instance B, the same plus `{ awaited: true, once: true, runOnInit: true, do: () => {} }` declared first: it runs at
 * creation and is spent, so every step of B goes through the awaited machinery without ever being held (a `when: () => false`
 * awaited reaction would hold the step and rightly change the order of the journal, U5). What A and B give must be identical:
 * the journal in order (seq, status, step, action, reasons, accepted, failed), `lastProposal`, `stepId`, the control states, the
 * model, how every promise settles (value, or the error: the shared ones by identity), the calls of `onError`, and what went to
 * the console.
 */
import { createContainer, guard, model, num, refuse, settle, str } from './queue-rig'
import { rawContainer } from './rig'

const Probe = model('Probe', { hp: num, n: num, name: str, potions: num })
const input = () => ({ hp: 10, n: 0, name: 'a', potions: 1 })
const boom = new Error('boom')
const shared = new Map<unknown, string>([[boom, 'boom']])
const label = (e: any): string => shared.get(e) ?? (e?.code ?? e?.message ?? String(e))

const spentReaction = (): any => ({ awaited: true, once: true, runOnInit: true, do: () => undefined })

/** The factory of the scenarios; `spent` adds the spent awaited reaction, first in the chain. */
function proto(spent: boolean, gate: Promise<void> = Promise.resolve(), peek?: () => void): any {
  let f: any = createContainer(Probe)
  if (spent) f = f.addStepReaction(spentReaction())
  return f
    .addAcceptor('setHP', {
      condition: (_m: any, hp: number) => hp >= 0 || refuse('NEGATIVE'),
      mutator: (m: any, hp: number) => { m.hp = hp; peek?.() },
    })
    .addAcceptor('bump', { mutator: (m: any) => { m.n++ } })
    .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
    .addAcceptor('usePotion', { mutator: (m: any) => { m.potions--; m.hp += 5 } })
    .addControlState('HAS_POTION', ({ data }: any) => data.potions > 0)
    .addControlState('ALIVE', ({ data }: any) => data.hp > 0)
    .addActions({
      setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
      bump: () => [{ type: 'bump' }],
      rename: (name: string) => [{ type: 'setName', payload: name }],
      drink: { isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'), action: () => [{ type: 'usePotion' }] },
      slow: { isAsync: true, isCancelable: true, action: async (hp: number) => { await gate; return [{ type: 'setHP', payload: hp }] } },
      lazy: { isAsync: true, action: async (hp: number) => { await gate; return [{ type: 'setHP', payload: hp }] } },
    })
}

function record(o: any): unknown {
  if (o === undefined) return undefined
  return [
    o.seq, o.status, o.step, o.action, o.reason?.code, o.reason?.meta,
    (o.accepted ?? []).map((a: any) => a.mutation.type),
    (o.rejected ?? []).map((r: any) => r.reason?.code),
    (o.failed ?? []).map((x: any) => label(x.error)),
  ]
}

interface Run {
  f: any
  journal: any[]
  errors: string[]
  fates: Record<string, string>
  /** a call: its promise, or the throw, told by name */
  call(name: string, fn: () => Promise<unknown>): void
}

function instance(factory: any, options: { journal?: (o: any) => void } = {}): Run {
  const journal: any[] = []
  const errors: string[] = []
  const fates: Record<string, string> = {}
  const f = guard(factory.create(input(), {
    journal: (o: any) => { journal.push(o); options.journal?.(o) },
    onError: (e: unknown) => { errors.push(label(e)) },
  }))
  const call = (name: string, fn: () => Promise<unknown>): void => {
    try {
      fn().then(() => { fates[name] = 'resolved' }, (e: unknown) => { fates[name] = `rejected:${label(e)}` })
    } catch (e) { fates[name] = `thrown:${label(e)}` }
  }
  return { f, journal, errors, fates, call }
}

let spies: jest.SpyInstance[] = []
beforeEach(() => {
  spies = [
    jest.spyOn(console, 'info').mockImplementation(() => undefined),
    jest.spyOn(console, 'error').mockImplementation(() => undefined),
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
  ]
})
afterEach(() => { jest.restoreAllMocks() })

async function observe(run: Run) {
  await settle()
  await settle()
  const logs = [spies[1], spies[2]].map(s => s.mock.calls.map((args: any[]) => args.map((a: any) => label(a)).join(' ')))
  spies.forEach(s => s.mockClear())
  const { f } = run
  return {
    journal: run.journal.map(record),
    last: record(f.lastProposal),
    stepId: f.stepId,
    states: [...f.controlStates].sort(),
    model: { hp: f.model.hp, n: f.model.n, name: f.model.name, potions: f.model.potions },
    errors: run.errors,
    fates: run.fates,
    logs,
  }
}

type Scenario = (spent: boolean) => Promise<Awaited<ReturnType<typeof observe>>>

/** The scenario on A and on B: identical, and A must have done what the scenario is about. */
async function differential(scenario: Scenario, about: (a: Awaited<ReturnType<typeof observe>>) => void): Promise<void> {
  const a = await scenario(false)
  const b = await scenario(true)
  expect(b).toEqual(a)
  about(a)
}

const codes = (o: { journal: unknown[] }): unknown[] => o.journal.map((r: any) => r[4])

describe('[R4 review] the plain path and the awaited path give the same results', () => {
  it('a NAP cascade cut at the limit', async () => {
    await differential(async spent => {
      const run = instance(proto(spent).addStepReaction({ runOnInit: false, do: ({ actions }: any) => { actions.bump() } }))
      run.call('bump', () => run.f.actions.bump())
      return observe(run)
    }, a => {
      expect(codes(a)).toContain('REACTIONS_DID_NOT_SETTLE')
      expect(a.stepId).toBeGreaterThanOrEqual(50)
    })
  })

  it('a reaction that throws', async () => {
    await differential(async spent => {
      const run = instance(proto(spent).addStepReaction({ runOnInit: false, do: () => { throw boom } }))
      run.call('one', () => run.f.actions.setHP(5))
      run.call('two', () => run.f.actions.setHP(6))
      return observe(run)
    }, a => {
      expect(a.errors).toEqual(['boom', 'boom'])
      expect(a.stepId).toBe(2)
    })
  })

  it('a journal that throws', async () => {
    await differential(async spent => {
      const run = instance(proto(spent), { journal: o => { if (o.seq === 1) throw boom } })
      run.call('one', () => run.f.actions.setHP(5))
      run.call('two', () => run.f.actions.setHP(6))
      return observe(run)
    }, a => {
      expect(a.journal).toHaveLength(2)
      expect(a.model.hp).toBe(6)
    })
  })

  it('an observer that throws', async () => {
    await differential(async spent => {
      const run = instance(proto(spent))
      run.f.container.autorun(() => { if (run.f.model.hp === 5) throw boom })
      run.call('one', () => run.f.actions.setHP(5))
      run.call('two', () => run.f.actions.setHP(6))
      return observe(run)
    }, a => {
      expect(a.model.hp).toBe(6)
      expect(a.stepId).toBe(2)
    })
  })

  it('a call under the lock: STEP_LOCKED is journaled before the record of the step', async () => {
    await differential(async spent => {
      let run!: Run
      let armed = true
      run = instance(proto(spent, undefined, () => { if (armed) { armed = false; run.call('inner', () => run.f.actions.rename('x')) } })
        .addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome.accepted.some((x: any) => x.mutation.type === 'setName'), do: ({ actions }: any) => { actions.bump() } }))
      run.call('outer', () => run.f.actions.setHP(5))
      return observe(run)
    }, a => {
      expect(codes(a)).toEqual(['STEP_LOCKED', undefined])
      expect(a.model.name).toBe('a')
    })
  })

  it('a call made in a transaction that Ravioli did not open (A21, known red in R3: only the parity is asserted)', async () => {
    await differential(async spent => {
      const run = instance(proto(spent))
      rawContainer(run.f).transaction(() => {
        run.f.model.potions = 5
        run.call('inner', () => run.f.actions.rename('x'))
      })
      return observe(run)
    }, a => {
      expect(a.model.potions).toBe(5)
    })
  })

  it('a park on the wake of Crafter (T26): the call waits for the wake to be over', async () => {
    await differential(async spent => {
      const run = instance(proto(spent).addStepReaction({ runOnInit: false, when: ({ outcome }: any) => outcome.accepted.some((x: any) => x.mutation.type === 'setName'), do: ({ actions }: any) => { actions.bump() } }))
      let asked = false
      run.f.container.autorun(() => {
        if (run.f.model.hp === 7 && !asked) { asked = true; run.call('parked', () => run.f.actions.rename('after')) }
      })
      rawContainer(run.f).transaction(() => { run.f.model.hp = 7 })
      return observe(run)
    }, a => {
      expect(a.model.name).toBe('after')
      expect(a.model.n).toBe(1)
      expect(a.fates.parked).toBe('resolved')
    })
  })

  it('a cancelable call made stale', async () => {
    await differential(async spent => {
      let open!: () => void
      const run = instance(proto(spent, new Promise<void>(r => { open = r })))
      run.call('slow', () => run.f.actions.slow(15))
      run.call('step', () => run.f.actions.setHP(5))
      await settle()
      open()
      return observe(run)
    }, a => {
      expect(codes(a)).toContain('STALE_PROPOSAL')
      expect(a.model.hp).toBe(5)
    })
  })

  it('an async call that is not cancelable is presented after the step', async () => {
    await differential(async spent => {
      let open!: () => void
      const run = instance(proto(spent, new Promise<void>(r => { open = r })))
      run.call('lazy', () => run.f.actions.lazy(15))
      run.call('step', () => run.f.actions.setHP(5))
      await settle()
      open()
      return observe(run)
    }, a => {
      expect(a.model.hp).toBe(15)
      expect(a.stepId).toBe(2)
    })
  })

  it('a guard asked again after waiting: the second potion is discarded at its turn', async () => {
    await differential(async spent => {
      const run = instance(proto(spent))
      let asked = false
      run.f.container.autorun(() => {
        if (run.f.model.hp === 7 && !asked) {
          asked = true
          run.call('first', () => run.f.actions.drink())
          run.call('second', () => run.f.actions.drink())
        }
      })
      rawContainer(run.f).transaction(() => { run.f.model.hp = 7 })
      return observe(run)
    }, a => {
      expect(a.model.potions).toBe(0)
      expect(a.model.hp).toBe(12)
      expect(codes(a)).toContain('UNAUTHORIZED')
    })
  })

  it('a `once` reaction runs once, in the same step', async () => {
    await differential(async spent => {
      const seen: number[] = []
      const run = instance(proto(spent).addStepReaction({ runOnInit: false, once: true, do: ({ data }: any) => { seen.push(data.hp) } }))
      run.call('one', () => run.f.actions.setHP(5))
      run.call('two', () => run.f.actions.setHP(6))
      await settle()
      const obs = await observe(run)
      return { ...obs, model: { ...obs.model, seen } as any }
    }, a => {
      expect((a.model as any).seen).toEqual([5])
    })
  })

  it('a call made in a computed (A16, TRANSACTION_IN_COMPUTED, known red in R3: only the parity is asserted)', async () => {
    await differential(async spent => {
      const run = instance(proto(spent))
      const c = run.f.container.computed(() => { run.call('inner', () => run.f.actions.rename('from a computed')); return 1 })
      run.f.container.autorun(() => { if (run.f.model.hp < 10) c.get() })
      run.call('outer', () => run.f.actions.setHP(5))
      return observe(run)
    }, a => {
      expect(a.fates.outer).toBe('resolved')
    })
  })
})

describe('[R4 review] no awaited reaction: the chain is synchronous', () => {
  it('a reaction that calls an action through `actions` during the pass: the entry settles within the same chain', async () => {
    const journal: any[] = []
    let inner: Promise<void> | undefined
    const f = guard(proto(false)
      .addStepReaction({
        runOnInit: false,
        when: ({ outcome }: any) => outcome.accepted.some((x: any) => x.mutation.type === 'setHP'),
        do: ({ actions }: any) => { inner = actions.rename('from the reaction') },
      })
      .create(input(), { journal: (o: any) => { journal.push(o) } }))
    const outer = f.actions.setHP(5)
    // synchronous: both steps are taken when the call returns, before any promise ran
    expect(f.model.name).toBe('from the reaction')
    expect(f.stepId).toBe(2)
    expect(journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    await expect(outer).resolves.toBeUndefined()
    await expect(inner).resolves.toBeUndefined()
  })
})
