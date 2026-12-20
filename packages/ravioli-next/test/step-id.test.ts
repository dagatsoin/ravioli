/**
 * R2, `stepId` (parity row 36, and the clock of rows 78 and 39). Oracle: 1.9 `reactivity.spec.ts` ("stepId"),
 * `rejection.spec.ts` (stepId after an accepted, a refused and a partly refused proposal, reactivity of attempt and step),
 * `unchangedStep.spec.ts` (stepId stays on an unchanged proposal), `lastProposal.spec.ts` (stepId of an outcome).
 *
 * Decisions that differ from 1.9:
 *  - [D5, N24] the clock never goes back and moves for a `stepped` proposal only. An outcome carries `step`, the number AFTER
 *    the proposal (1.9 `attemptedAt` was the step the proposal was presented against, `stepId` of lastProposal the step after:
 *    the two are no longer told apart, `step` is N24's).
 *  - [row 36, stale proposal] 1.9 discarded an async proposal tagged with an outdated step id. That is asynchronous (R3/R4):
 *    not covered here (see the todo). A synchronous proposal cannot be stale.
 * Provisional name: `instance.stepId` (see step-rig.ts). Red until the package exports it.
 */
import { counter, createContainer, Hero, heroBase, rejection, watch } from './step-rig'

describe('[row 36] the step number', () => {
  it('[row 36][D5] it starts at 0 and moves by one for each proposal that changes the model, and only then', () => {
    const c = counter()
    expect(c.stepId).toBe(0)
    c.actions.set(1)
    expect(c.stepId).toBe(1)
    c.actions.set(1) // accepted, no net change
    expect(c.stepId).toBe(1)
    c.actions.set(-1) // refused
    expect(c.stepId).toBe(1)
    c.actions.set(2)
    expect(c.stepId).toBe(2)
  })

  it('[row 36][N24] the outcome carries the step number after the proposal, as `step`: the same one for the next outcomes until the next step', () => {
    const c = counter()
    c.actions.set(1)
    expect(c.lastProposal.step).toBe(1)
    c.actions.set(-1)
    expect(c.lastProposal.step).toBe(1)
    expect(c.lastProposal.seq).toBe(2)
    c.actions.set(3)
    expect([c.lastProposal.step, c.stepId]).toEqual([2, 2])
  })

  it('[row 36][D5] a proposal partly refused is one step, whole', () => {
    const f: any = heroBase().create({ hp: 1, mp: 1 })
    f.actions.raw({ type: 'setMP', payload: 9 }, { type: 'ghost' })
    expect(f.stepId).toBe(1)
    expect(f.lastProposal.accepted).toHaveLength(1)
    expect(f.lastProposal.rejected).toHaveLength(1)
  })

  it('[row 36][N21b] a proposal undone by a failed commit check does not move the clock, and the next step takes the next number', async () => {
    const f: any = createContainer(Hero)
      .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
      .addControlState('P', ({ data }: any) => { if (data.hp === 13) throw new Error('P broke'); return true })
      .addActions({ setHP: (hp: number) => [{ type: 'setHP', payload: hp }] })
      .create({ hp: 1, mp: 0 })
    f.actions.setHP(2)
    expect(f.stepId).toBe(1)
    await rejection(f.actions.setHP(13))
    expect(f.stepId).toBe(1) // no number is skipped, none is published for the undone step
    f.actions.setHP(3)
    expect(f.stepId).toBe(2)
    expect(f.lastProposal.step).toBe(2)
  })

  it('[row 36] instances have clocks of their own', () => {
    const a = counter()
    const b = counter()
    a.actions.set(1)
    a.actions.set(2)
    expect([a.stepId, b.stepId]).toEqual([2, 0])
  })

  it('[row 36] a batch is one step: the number of the batches the model emits follows the step number', () => {
    const c = counter()
    const batches: any[] = []
    c.container.subscribe((b: any) => batches.push(b))
    c.actions.set(1)
    c.actions.set(1)
    c.actions.set(-1)
    c.actions.set(2)
    expect(batches).toHaveLength(2)
    expect(c.stepId).toBe(2)
  })

  // [row 36] a stale proposal: attempt.test.ts and r3-arbitration.test.ts (R3); after the undo of a step: undo-step.test.ts (R4).
})

describe('[row 39, 64] the clock and the outcome are observable', () => {
  it('[row 64] an observer of the step number runs once per step, with the new number', () => {
    const c = counter()
    const seen: number[] = []
    const w = watch(c, () => seen.push(c.stepId))
    c.actions.set(1)
    expect(seen).toEqual([0, 1])
    c.actions.set(1)
    c.actions.set(-1)
    expect(seen).toEqual([0, 1])
    w.stop()
  })

  it('[row 39] an observer of the last outcome is told of a refusal although no step happened, and again of an identical refusal', () => {
    const c = counter()
    const seen: Array<string | undefined> = []
    const w = watch(c, () => seen.push(c.lastProposal?.status))
    c.actions.set(-1)
    c.actions.set(-1)
    expect(seen).toEqual([undefined, 'rejected', 'rejected']) // each outcome is a new value
    w.stop()
  })

  it('[row 39, 36] the step number and the outcome land in the same wake-up: one notification for one step', () => {
    const c = counter()
    const w = watch(c, () => { void c.stepId; void c.lastProposal })
    c.actions.set(1)
    expect(w.runs()).toBe(2)
    w.stop()
  })
})
