/**
 * R3, the NAP buffer and the step reactions that are not awaited (parity rows 47, 52, 53, 54, 55, 58, 59). Oracle: 1.9
 * `intentQueue.spec.ts:442-636`, `stepReaction.test.ts` (100, 146, 225-283), `stepReactionFailure.spec.ts:11-82`.
 *
 * Decisions that differ from 1.9, and the tests that follow them:
 *  - [NAP, spec "Next-action predicate"] the 1.9 reactions and their options are taken back; the reaction gets `outcome` (the
 *    record of N23) where 1.9 gave `delta`. See queue-rig.ts for the provisional names.
 *  - [N5b] what the reactions of a step propose is "composed into one next step": read as `compose(...)`, a plain list, one
 *    item per proposal (OPEN, marked).
 *  - [errors are never swallowed, N20b] a reaction that throws leaves the step standing; the promise of the call rejects with
 *    that error (R2b tests, step-errors.test.ts); 1.9 reported `settled: false` on `lastAttempt`, which is gone.
 *  - [a refused / unchanged proposal makes no step] no reaction runs for it (row 59).
 * Not covered: `once` given back when the step is undone (undo, R4); awaited reactions (R4); `delta.patches` and the lazy model
 * record (rows 60, 61, Crafter's batch).
 */
import { build, fraktarBase, mentions, ReasonCode } from './queue-rig'

const blessing = (extra: any = {}): any => ({
  runOnInit: false,
  when: ({ outcome }: any) => outcome.accepted.some((a: any) => a.mutation.payload < 0),
  ...extra,
})

describe('[row 47] what the reactions of a step propose is composed in one next step', () => {
  it('[row 47] two calls through `actions` are one step: heal and rename', () => {
    const run = build(fraktarBase().addStepReaction(blessing({
      do: ({ actions }: any) => { void actions.heal(1); void actions.rename('Fraktar the blessed') },
    })))
    run.f.actions.hit(3)
    expect(run.steps()).toEqual([['addHP -3'], ['addHP 1', 'setName Fraktar the blessed']])
    expect(run.f.stepId).toBe(2)
    expect(run.f.model.hp).toBe(8)
  })

  it('[row 47] the instance itself proposes the same way: `instance.actions` called by a reaction is the NAP too', () => {
    let f: any
    const base = fraktarBase().addStepReaction(blessing({
      do: () => { void f.actions.heal(1); void f.actions.rename('Fraktar the blessed') },
    }))
    const run = build(base)
    f = run.f
    f.actions.hit(3)
    expect(run.steps()).toEqual([['addHP -3'], ['addHP 1', 'setName Fraktar the blessed']])
  })

  it('[row 47] the reactions propose in the order of the reactions, all in the same step', () => {
    const run = build(fraktarBase()
      .addStepReaction(blessing({ do: ({ actions }: any) => { void actions.heal(1) } }))
      .addStepReaction(blessing({ do: ({ actions }: any) => { void actions.rename('late') } })))
    run.f.actions.hit(3)
    expect(run.steps()).toEqual([['addHP -3'], ['addHP 1', 'setName late']])
  })

  it('[row 47][N5b] the composed step is a plain list: partial acceptance, each proposal keeps its own path', () => {
    const run = build(fraktarBase().addStepReaction(blessing({
      do: ({ actions }: any) => { void actions.hit(100); void actions.rename('still') },
    })))
    run.f.actions.hit(3)
    const next = run.journal[1]
    expect(next.accepted.map((a: any) => a.path)).toEqual([[1]])
    expect(next.rejected.map((r: any) => [r.path, r.reason.code])).toEqual([[[0], 'DEAD']])
    expect(run.f.model.name).toBe('still')
  })

  it('[row 47][N20] the promise of the action that started the chain resolves with undefined, the chain being done', async () => {
    const run = build(fraktarBase().addStepReaction(blessing({ do: ({ actions }: any) => { void actions.heal(1) } })))
    const p = run.f.actions.hit(3)
    expect(run.f.stepId).toBe(2) // row 51: nothing is awaited, the chain is complete when the call returns
    await expect(p).resolves.toBeUndefined()
  })

  it('[row 47] a reaction that proposes nothing composes nothing: no second step', () => {
    const run = build(fraktarBase().addStepReaction(blessing({ do: () => undefined })))
    run.f.actions.hit(3)
    expect(run.f.stepId).toBe(1)
  })

  it('[row 47][a refused proposal makes no step] what the reactions propose is refused: no second step, the chain ends', () => {
    const run = build(fraktarBase().addStepReaction(blessing({ do: ({ actions }: any) => { void actions.hit(100) } })))
    run.f.actions.hit(3)
    expect(run.f.stepId).toBe(1)
    expect(run.journal.map(o => o.status)).toEqual(['stepped', 'rejected'])
    expect(run.journal[1].step).toBe(1)
  })

  it('[row 47] the next step has its own reactions, and a reaction that proposes after a refusal leaves the actions which wait their turn', async () => {
    const run = build(fraktarBase().addStepReaction(blessing({ do: ({ actions }: any) => { void actions.hit(100) } })))
    let fired = false
    run.f.container.autorun(() => {
      if (run.f.model.hp < 10 && !fired) { fired = true; void run.f.actions.rename('waited') }
    })
    await run.f.actions.hit(3)
    expect(run.f.model.name).toBe('waited')
    expect(run.f.stepId).toBe(2)
  })
})

describe('[rows 52, 53, 54, 55] the options of a step reaction', () => {
  it('[row 52] `when` is asked with the data, the control states and the outcome of the step; `do` runs only when it says true', () => {
    // [R3 T3][S11] `when` records values, not its argument: `data` is the model itself, so a kept argument reads later steps
    const asked: any[] = []
    const datas: any[] = []
    const ran: number[] = []
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: (args: any) => {
        asked.push({ hp: args.data.hp, seq: args.outcome.seq, states: args.controlStates })
        datas.push(args.data)
        return args.data.hp < 8
      },
      do: ({ data }: any) => { ran.push(data.hp) },
    }))
    run.f.actions.hit(1)
    run.f.actions.hit(3)
    expect(asked.length).toBe(2)
    expect(asked[0].hp).toBe(9)
    expect(asked[0].seq).toBe(1)
    expect(asked[1].states).toEqual(['HAS_POTION'])
    expect(ran).toEqual([6])
    // `=== ` and not `toBe`: a failed `toBe` would print the model, a circular structure
    expect(datas[0] === run.f.model).toBe(true)
    expect(datas[1] === run.f.model).toBe(true)
  })

  it('[row 52] `do` is given the data, the outcome and `actions`', () => {
    let given: any
    const run = build(fraktarBase().addStepReaction({ runOnInit: false, do: (args: any) => { given = args } }))
    run.f.actions.hit(1)
    expect(given.data.hp).toBe(9)
    expect(given.outcome.status).toBe('stepped')
    expect(typeof given.actions.heal).toBe('function')
  })

  it('[row 53] runOnInit is true by default: the reaction runs at creation, with no outcome, on the open container', () => {
    const calls: any[] = []
    build(fraktarBase().addStepReaction({ do: ({ data, outcome }: any) => { calls.push([data.hp, outcome]) } }))
    expect(calls).toEqual([[10, undefined]])
  })

  it('[row 53] runOnInit: false does not run it at creation, and it runs at each step', () => {
    const calls: number[] = []
    const run = build(fraktarBase().addStepReaction({ runOnInit: false, do: ({ data }: any) => { calls.push(data.hp) } }))
    expect(calls).toEqual([])
    run.f.actions.hit(1)
    expect(calls).toEqual([9])
  })

  it('[row 53] a reaction of the creation that proposes starts a step at once: the instance is created at step 1', () => {
    const run = build(fraktarBase().addStepReaction({
      when: ({ data }: any) => data.hp === 10,
      do: ({ actions }: any) => { void actions.heal(5) },
    }))
    expect(run.f.model.hp).toBe(15)
    expect(run.f.stepId).toBe(1)
  })

  it('[row 54] once: the reaction is disposed after its run, three of them all run at the first step', () => {
    let runs = 0
    const once = { once: true, runOnInit: false, do: () => { runs++ } }
    const run = build(fraktarBase().addStepReaction({ ...once }).addStepReaction({ ...once }).addStepReaction({ ...once }))
    run.f.actions.hit(1)
    expect(runs).toBe(3)
    run.f.actions.hit(1)
    expect(runs).toBe(3)
  })

  it('[row 54] a once reaction of the creation that starts a step runs once, not twice: it is disposed before the step it starts (1.9 ran it twice)', () => {
    let welcomes = 0
    const run = build(fraktarBase().addStepReaction({
      once: true,
      do: ({ actions }: any) => { welcomes++; void actions.heal(1) },
    }))
    expect(welcomes).toBe(1)
    expect(run.f.model.hp).toBe(11)
    run.f.actions.hit(1)
    expect(welcomes).toBe(1)
  })

  it('[row 55] debugName: console.info("[SAM] reaction:", name) when the reaction runs, and not when its `when` says no', () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => undefined)
    try {
      const run = build(fraktarBase().addStepReaction({
        debugName: 'bless', runOnInit: false, when: ({ data }: any) => data.hp < 9, do: () => undefined,
      }))
      run.f.actions.hit(1)
      expect(info).not.toHaveBeenCalled()
      run.f.actions.hit(1)
      expect(info).toHaveBeenCalledWith('[SAM] reaction:', 'bless')
    } finally { info.mockRestore() }
  })
})

describe('[row 59] no reaction for a proposal that changes nothing', () => {
  it('[row 59] a refused proposal, a proposal without net change and an empty one run no reaction', () => {
    let runs = 0
    const run = build(fraktarBase().addStepReaction({ runOnInit: false, do: () => { runs++ } }))
    run.f.actions.hit(100) // refused
    run.f.actions.heal(0) // no net change
    expect(runs).toBe(0)
    expect(run.f.stepId).toBe(0)
    run.f.actions.hit(1)
    expect(runs).toBe(1)
  })
})

describe('[row 58] a reaction (not awaited) which throws', () => {
  const boom = new Error('boom')
  const hero = (): Array<any> => {
    const run = build(fraktarBase().addStepReaction({
      runOnInit: false,
      when: ({ data }: any) => data.hp === 1,
      do: () => { throw boom },
    }))
    return [run, run.f]
  }

  it('[row 58][errors never swallowed] the step stands and the promise rejects with the error itself', async () => {
    const [run, f] = hero()
    const p = f.actions.hit(9)
    expect(f.model.hp).toBe(1)
    expect(f.stepId).toBe(1)
    await expect(p).rejects.toBe(boom)
    expect(run.journal[0].status).toBe('stepped')
  })

  it('[row 58] the container takes the next step', async () => {
    const [, f] = hero()
    await f.actions.hit(9).catch(() => undefined)
    await f.actions.heal(6)
    expect(f.model.hp).toBe(7)
    expect(f.stepId).toBe(2)
  })

  it('[row 58][D2] the actions which wait behind the step still have their turn: the step stands, so does the queue', async () => {
    const [, f] = hero()
    let fired = false
    f.container.autorun(() => { if (f.model.hp < 10 && !fired) { fired = true; void f.actions.rename('after') } })
    await f.actions.hit(9).catch(() => undefined)
    expect(f.model.name).toBe('after')
    expect(f.stepId).toBe(2)
  })

  it('[row 58][R3 T2][S17] REACTION_THREW is not a code of 2.0: the journal of the step is exactly the outcome of the step', async () => {
    const [run, f] = hero()
    await f.actions.hit(9).catch(() => undefined)
    expect(run.journal.length).toBe(1)
    expect(run.journal[0].status).toBe('stepped')
    expect(run.journal[0]).toBe(f.lastProposal)
    expect(ReasonCode.reactionThrew).toBeUndefined()
    expect(mentions(run.journal, 'REACTION_THREW')).toBe(false)
  })

  it('[row 58] a reaction that throws something else than an error: it is what the promise rejects with', async () => {
    const run = build(fraktarBase().addStepReaction({ runOnInit: false, do: () => { throw 'out of mana' } }))
    await expect(run.f.actions.hit(1)).rejects.toBe('out of mana')
    expect(run.f.stepId).toBe(1)
  })
})
