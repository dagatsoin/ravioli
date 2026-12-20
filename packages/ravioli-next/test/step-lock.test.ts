/**
 * R3, the step lock (parity row 45, reason code STEP_LOCKED of row 44). Oracle: 1.9 `intentQueue.spec.ts:2169-2470` ("an action
 * called while a proposal is presented"), `attempt.spec.ts:1078`.
 *
 * Rule: an action sent from inside the step (a condition, a mutator, a control state predicate) is discarded: it is not
 * presented, not queued, and no Crafter step is started inside the Crafter step (parity row 45: "Ravioli must refuse before
 * calling Crafter"). The queue (intent-queue.test.ts) is for what is sent while the observers wake, after the step.
 *
 * Decisions that differ from 1.9, and the tests that follow them:
 *  - [N20] the call that is discarded returns the promise of a bound action, which resolves with undefined: 1.9 told the
 *    author through `attempt` (removed). It does not throw.
 *  - [a refused proposal makes no step] the discarded call moves neither the step number nor the batch number.
 *  - the model listener, the jump and the undo of the row are not covered: a listener of the batches wakes after the commit (it
 *    is an observer, intent-queue.test.ts); the jump and the undo are lots R4/R5.
 * OPEN: how the discarded call is reported (the 1.9 `lastAttempt` is gone); the test marked [OPEN] reads the journal only.
 */
import { callOf, createContainer, guard, list, mentions, model, num, ReasonCode, refuse, str } from './queue-rig'

const Hero = model('LockedHero', { hp: num, potions: num, log: list(str) })
type Place = 'condition' | 'mutator' | 'predicate'

function drinker(): { f: any; journal: any[]; steps: string[][]; hit(hp: number): void; calls: Array<{ promise?: Promise<void>; thrown?: unknown }> } {
  const journal: any[] = []
  const steps: string[][] = []
  const calls: Array<{ promise?: Promise<void>; thrown?: unknown }> = []
  let armed: Place | undefined
  let f: any
  const from = (place: Place): void => { if (armed === place) calls.push(callOf(() => f.actions.drink())) }
  f = createContainer(Hero)
    .addAcceptor('addHP', {
      condition: (m: any, hp: number) => { from('condition'); return m.hp + hp >= 0 || refuse('DEAD') },
      mutator: (m: any, hp: number) => { m.hp += hp; from('mutator'); m.log.push(`hp ${m.hp}`) },
    })
    .addAcceptor('drink', { mutator: (m: any) => { m.potions--; m.hp += 10; m.log.push('potion') } })
    .addControlState('IS_WEAK', ({ data }: any) => { from('predicate'); return data.hp < 5 })
    .addActions({
      hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
      drink: () => [{ type: 'drink' }],
      sip: { isAsync: true, action: async () => [{ type: 'drink' }] },
      gulp: { isAsync: true, isCancelable: true, action: async () => [{ type: 'drink' }] },
    })
    .addStepReaction({ runOnInit: false, do: ({ outcome }: any) => { steps.push(outcome.accepted.map((a: any) => a.mutation.type)) } })
    .create({ hp: 10, potions: 3, log: [] }, { journal: (o: any) => { journal.push(o) } })
  f = guard(f)
  return {
    f, journal, steps, calls,
    hit: (hp: number) => { armed = hitPlace; f.actions.hit(hp) },
  }
}
/** the place the next `drinker()` calls the potion from */
let hitPlace: Place | undefined

describe('[row 45] an action sent from inside the step is discarded', () => {
  const places: Place[] = ['condition', 'mutator', 'predicate']
  places.forEach(place => {
    it(`[row 45] the ${place} of the proposal calls it: the blow is whole, no potion is drunk in the middle of it`, async () => {
      hitPlace = place
      const d = drinker()
      d.hit(8)
      expect(d.f.model.hp).toBe(2)
      expect(d.f.model.potions).toBe(3)
      expect(d.f.model.log.toArray()).toEqual(['hp 2'])
      expect(d.f.stepId).toBe(1)
      expect(d.steps).toEqual([['addHP']])
      expect(d.calls.length).toBeGreaterThan(0)
    })

    it(`[row 45][N20] the ${place} call does not throw: its promise resolves with undefined`, async () => {
      hitPlace = place
      const d = drinker()
      d.hit(8)
      expect(d.calls.length).toBeGreaterThan(0) // the place did call it
      for (const c of d.calls) {
        expect(c.thrown).toBeUndefined()
        await expect(c.promise).resolves.toBeUndefined()
      }
    })

    it(`[row 45][refused proposal = no step] the ${place} call starts no Crafter step: one batch, one outcome for the blow`, () => {
      hitPlace = place
      const d = drinker()
      const batches: any[] = []
      d.f.container.subscribe((b: any) => batches.push(b))
      d.hit(8)
      expect(batches.length).toBe(1)
      expect(d.f.container.batchId).toBe(1)
      expect(d.f.lastProposal.accepted.map((a: any) => a.mutation.type)).toEqual(['addHP'])
    })
  })

  it('[row 45] the discarded action is not presented later either: not queued behind the step', async () => {
    hitPlace = 'mutator'
    const d = drinker()
    d.hit(8)
    await Promise.all(d.calls.map(c => c.promise))
    await new Promise(r => setTimeout(r, 0))
    expect(d.f.model.potions).toBe(3)
    expect(d.f.stepId).toBe(1)
  })

  it('[row 45][row 34] an asynchronous action, cancelable or not, called from the mutator is refused when it is called: it does not come back with a proposal', async () => {
    const journal: any[] = []
    let armed = false
    let asked = 0
    let f: any
    f = createContainer(Hero)
      .addAcceptor('addHP', {
        mutator: (m: any, hp: number) => {
          m.hp += hp
          if (armed) { asked++; void f.actions.sip(); void f.actions.gulp() }
        },
      })
      .addAcceptor('drink', { mutator: (m: any) => { m.potions-- } })
      .addActions({
        hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
        sip: { isAsync: true, action: async () => [{ type: 'drink' }] },
        gulp: { isAsync: true, isCancelable: true, action: async () => [{ type: 'drink' }] },
      })
      .create({ hp: 10, potions: 3, log: [] }, { journal: (o: any) => { journal.push(o) } })
    f = guard(f)
    armed = true
    await f.actions.hit(8)
    await new Promise(r => setTimeout(r, 0))
    expect(asked).toBe(1)
    expect(f.model.potions).toBe(3)
    expect(f.stepId).toBe(1)
    // not vacuous: the same actions, called outside a step, do come back with their proposal
    armed = false
    await f.actions.sip()
    expect(f.model.potions).toBe(2)
  })

  it('[row 45] a hero who answers each of its own blows by the same action from the mutator is stopped: one step', () => {
    let f: any
    f = createContainer(Hero)
      .addAcceptor('addHP', { mutator: (m: any, hp: number) => { m.hp += hp; void f.actions.hit(1) } })
      .addActions({ hit: (hp: number) => [{ type: 'addHP', payload: -hp }] })
      .create({ hp: 10, potions: 0, log: [] })
    f = guard(f)
    f.actions.hit(1)
    expect(f.model.hp).toBe(9)
    expect(f.stepId).toBe(1)
  })

  it('[row 45][OPEN] the discarded call is reported: the journal receives an outcome that carries STEP_LOCKED', () => {
    hitPlace = 'mutator'
    const d = drinker()
    d.hit(8)
    expect(mentions(d.journal, ReasonCode.stepLocked)).toBe(true)
  })

  it('[row 45][row 44] the code is STEP_LOCKED, and the proposal under way keeps lastProposal', () => {
    hitPlace = 'mutator'
    const d = drinker()
    d.hit(8)
    expect(ReasonCode.stepLocked).toBe('STEP_LOCKED')
    expect(d.f.lastProposal.status).toBe('stepped')
    expect(d.f.lastProposal.accepted.map((a: any) => a.mutation.type)).toEqual(['addHP'])
  })
})
