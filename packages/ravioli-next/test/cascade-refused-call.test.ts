/**
 * S1.3 / S13: a call that `isAllowed` refuses is discarded AT THE CALL and queues nothing, so it is not a step, and the cascade
 * limit counts steps ("the reactions may propose 50 steps in a row. The 51st is not presented"; "the proposals that wait in the
 * queue are not counted"). A chain that settles by itself after exactly 50 steps, beside a reaction that keeps calling a refused
 * action, must therefore settle: no REACTIONS_DID_NOT_SETTLE, no cut.
 * Found by the differential test of Jared (seed 414, fixture d17): Ravioli 2.0 cut it, 1.x did not. In `chainPlain` and in its
 * awaited twin (`chain` / `account`) the refused call stays in `report.nap`, so with `napSteps >= limit` the batch is not empty
 * and the chain is cut, though the only thing left in the batch is a call that is no step.
 *
 * The rig: `inc` is the allowed action, `rot` is refused by its `isAllowed`. Two reactions: the chain (`inc` while `n < limit`) and
 * the refused caller (`rot`, either at every step, or only once the chain has ended, `n >= 50`). A chain starts by a call (`start`),
 * at creation, by `reset` and by `restore`, in the three forms of reaction of `cascade-landing.test.ts`.
 *
 * Reds are the tests whose title says [RED]: each says in a comment why. The others are green guards that the fix must keep.
 * Open question (not tested): see the end of the file.
 */
import { createContainer, model, num, ReasonCode, settle } from './queue-rig'
import { bool } from './step-rig'

const drop = (p: any): void => { void p?.catch?.(() => undefined) }

const M = model('M', { n: num, on: bool })

type Variant = { name: string; awaited: boolean; wait: boolean }
const variants: Variant[] = [
  { name: 'plain', awaited: false, wait: false },
  { name: 'awaited, never waits', awaited: true, wait: false },
  { name: 'awaited, waits (async)', awaited: true, wait: true },
]

type Start = 'call' | 'creation' | 'reset' | 'restore'
const starts: Start[] = ['call', 'creation', 'reset', 'restore']

/** `always`: `rot` is called at every step; `atEnd`: only when `n >= 50`, so the batch of the 51st step holds nothing else. */
type RotWhen = 'always' | 'atEnd'

const build = (v: Variant, runOnInit: boolean, limit: number, rotWhen: RotWhen): any => {
  const wait = (): Promise<void> | undefined => (v.wait ? Promise.resolve() : undefined)
  return createContainer(M)
    .addAcceptor('inc', { condition: (d: any) => d.on === true, mutator: (d: any) => { d.n += 1 } })
    .addAcceptor('start', { mutator: (d: any) => { d.on = true } })
    .addAcceptor('rot', { mutator: () => undefined })
    .addActions({
      inc: () => [{ type: 'inc', payload: {} }],
      start: () => [{ type: 'start', payload: {} }],
      rot: { isAllowed: () => false, action: () => [{ type: 'rot', payload: {} }] },
    })
    .addStepReaction({
      runOnInit,
      awaited: v.awaited,
      when: ({ data }: any) => data.on === true && data.n < limit,
      do: ({ actions }: any) => { drop(actions.inc()); return wait() },
    })
    .addStepReaction({
      runOnInit,
      awaited: v.awaited,
      when: ({ data }: any) => data.on === true && (rotWhen === 'always' || data.n >= 50),
      do: ({ actions }: any) => { drop(actions.rot()); return wait() },
    })
}

interface Result { n: number; codes: string[]; discarded: string[] }

/** Runs the chain started the way `start` says, lets it end, and reads what `onError` and the journal were told. */
const run = async (v: Variant, start: Start, limit: number, rotWhen: RotWhen): Promise<Result> => {
  const errors: any[] = []
  const journal: any[] = []
  const options = { onError: (e: any) => { errors.push(e) }, journal: (o: any) => { journal.push(o) } }
  const f = build(v, start !== 'call', limit, rotWhen).create({ n: 0, on: start === 'creation' }, options)
  if (start === 'call') drop(f.actions.start())
  else if (start === 'reset') f.reset({ n: 0, on: true })
  else if (start === 'restore') f.restore({ data: { n: 0, on: true }, controlStates: [] })
  await settle()
  await settle()
  return {
    n: f.model.n,
    codes: errors.map(e => e?.code),
    discarded: journal.filter(o => o.status === 'discarded').map(o => o.reason?.code),
  }
}

describe.each(variants)('[S1.3][S13] a refused call is no step for the cascade limit, $name', v => {
  describe.each(starts)('chain started by %s', start => {
    // [RED] with the fix missing: the refused `rot` of the step is still in `report.nap` when `napSteps` is 50, so the chain is cut
    // (n stays 50, but REACTIONS_DID_NOT_SETTLE is told and `inc` is discarded with it) though it settled by itself.
    it('[RED] a chain that settles after exactly 50 steps beside a refused caller is not cut', async () => {
      const r = await run(v, start, 50, 'always')
      expect(r.n).toBe(50)
      expect(r.codes).toEqual([])
      expect(r.discarded).not.toContain(ReasonCode.reactionsDidNotSettle)
      expect(r.discarded).toContain(ReasonCode.unauthorized) // the refused call is discarded at the call, with its own reason
    })

    // green guard: 49 steps, the batch after the 49th holds nothing the cut could see
    it('a chain that settles after exactly 49 steps beside a refused caller is not cut', async () => {
      const r = await run(v, start, 49, 'always')
      expect(r.n).toBe(49)
      expect(r.codes).toEqual([])
      expect(r.discarded).not.toContain(ReasonCode.reactionsDidNotSettle)
    })

    // green guard: the fix must not hide a real runaway; the refused calls stay UNAUTHORIZED, `inc` of the 51st is the one cut
    it('a runaway chain beside a refused caller is still cut at 50, told REACTIONS_DID_NOT_SETTLE', async () => {
      const r = await run(v, start, Infinity, 'always')
      expect(r.n).toBe(50)
      expect(r.codes).toEqual([ReasonCode.reactionsDidNotSettle])
      expect(r.discarded.filter(c => c === ReasonCode.reactionsDidNotSettle)).toHaveLength(1)
    })

    // green guard: the 51st step is real (an allowed call that changes the model) next to a refused call: only the allowed call counts,
    // and it is cut. The fix must not drop the batch because of the refused call it holds.
    it('a 51st batch that holds a refused call and an allowed call that changes state is still cut at 50', async () => {
      const r = await run(v, start, 51, 'always')
      expect(r.n).toBe(50)
      expect(r.codes).toEqual([ReasonCode.reactionsDidNotSettle])
      expect(r.discarded.filter(c => c === ReasonCode.reactionsDidNotSettle)).toHaveLength(1)
    })

    // [RED] with the fix missing: after the 50th step the whole batch is `rot`, refused at the call and no step; `napSteps` is 50 and
    // the batch is not empty, so the chain is cut with REACTIONS_DID_NOT_SETTLE. (`rot` is called only from n = 50, so no earlier
    // batch carries it: this is the refused call alone as the whole batch of the 51st step.)
    it('[RED] a refused call alone as the whole batch at step 51 is not a step: no cut', async () => {
      const r = await run(v, start, 50, 'atEnd')
      expect(r.n).toBe(50)
      expect(r.codes).toEqual([])
      expect(r.discarded).toContain(ReasonCode.unauthorized)
      expect(r.discarded).not.toContain(ReasonCode.reactionsDidNotSettle)
    })
  })
})

/**
 * S13 mixed batch at the cut (step 51): `rot` is called only from n = 50 (`atEnd`), so the only UNAUTHORIZED record of the run is the
 * one made in the cut batch; `inc` (allowed, would change state) shares that batch and is discarded with REACTIONS_DID_NOT_SETTLE.
 * The refused call keeps its own record (`entry.discard ?? ...`), the chain error is told once.
 */
describe.each(variants)('[S13] mixed batch at the cut keeps the refused call its own record, $name', v => {
  describe.each(starts)('chain started by %s', start => {
    it('rot keeps one UNAUTHORIZED record, inc one REACTIONS_DID_NOT_SETTLE record, the error is told once, in call order', async () => {
      const errors: any[] = []
      const journal: any[] = []
      const options = { onError: (e: any) => { errors.push(e) }, journal: (o: any) => { journal.push(o) } }
      const f = build(v, start !== 'call', Infinity, 'atEnd').create({ n: 0, on: start === 'creation' }, options)
      if (start === 'call') drop(f.actions.start())
      else if (start === 'reset') f.reset({ n: 0, on: true })
      else if (start === 'restore') f.restore({ data: { n: 0, on: true }, controlStates: [] })
      await settle()
      await settle()

      const discarded = journal.filter(o => o.status === 'discarded')
      const rot = discarded.filter(o => o.action === 'rot')
      const inc = discarded.filter(o => o.action === 'inc')
      expect(f.model.n).toBe(50)
      expect(rot).toHaveLength(1)
      expect(rot[0].reason.code).toBe(ReasonCode.unauthorized)
      expect(inc).toHaveLength(1)
      expect(inc[0].reason.code).toBe(ReasonCode.reactionsDidNotSettle)
      expect(discarded.filter(o => o.reason?.code === ReasonCode.unauthorized)).toHaveLength(1)
      expect(discarded.filter(o => o.reason?.code === ReasonCode.reactionsDidNotSettle)).toHaveLength(1)
      expect(errors.map(e => e?.code)).toEqual([ReasonCode.reactionsDidNotSettle])
      // order of the records: the order of the calls in the batch (the `inc` reaction is declared before the `rot` one)
      expect(discarded.map(o => o.action)).toEqual(['inc', 'rot'])
      expect(inc[0].seq).toBeLessThan(rot[0].seq)
    })
  })
})

/**
 * OPEN QUESTION (not tested, the spec does not settle it): a 51st batch whose allowed calls change nothing (`unchanged`), beside a
 * refused call. S13 says "the reactions may propose 50 steps in a row. The 51st is not presented", and S2 says a proposal "without
 * net change is no step", but whether the cut counts a proposal that is only known to be without net change once it is presented
 * is not written. The engine today cuts on any allowed call in the batch; the refused call must not change that answer either way.
 */
