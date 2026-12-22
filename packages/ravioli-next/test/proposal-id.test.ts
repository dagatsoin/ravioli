/**
 * 2.0.0-alpha.2, A2-P1 to A2-P4 and A2-P7: every proposal the model examines has an id `{ origin, n }`, carried by its record as
 * `proposalId` (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", "Identified proposals"; tests 14 to 22 of its list, in its order). Written
 * before the code: red until the member `proposalId` exists on the records.
 *
 * Reading of the contract where it is silent: "frozen" is `Object.isFrozen(proposalId)`; the record that reactions are given
 * (`outcome`), `lastProposal` and the line of the journal are one object (`toBe`).
 */
import { build, createContainer, deferred, fraktarBase, fraktarInput, model, num, refuse, rejection, settle, str } from './queue-rig'
import { boardBase, boardInput, is, nowOf, quiet } from './r5-rig'
import { all, bag, pay, player, store } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const boom = new Error('boom')
const idsOf = (journal: any[]): Array<number | undefined> => journal.map(o => o.proposalId?.n)

/** The hero of the mix: stepped, unchanged, rejected, not allowed, locked, stale. `box.armed`: the next blow calls an action under the lock. */
function mixed(options: any = {}): { f: any; journal: any[]; box: { armed: boolean }; gate: ReturnType<typeof deferred> } {
  const box: { f?: any; armed: boolean } = { armed: false }
  const gate = deferred()
  const run = build(
    createContainer(model('Mixed', { hp: num, name: str, potions: num }))
      .addAcceptor('addHP', {
        condition: (m: any, hp: number) => m.hp + hp >= 0 || refuse('DEAD'),
        mutator: (m: any, hp: number) => { m.hp += hp; if (box.armed) void box.f.actions.rename('locked') },
      })
      .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
      .addAcceptor('usePotion', { mutator: (m: any) => { m.potions-- } })
      .addControlState('HAS_POTION', ({ data }: any) => data.potions > 0)
      .addActions({
        hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
        rename: (name: string) => [{ type: 'setName', payload: name }],
        drink: { isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'), action: () => [{ type: 'usePotion' }] },
        gulp: { isAsync: true, isCancelable: true, action: async () => { await gate.promise; return [{ type: 'setName', payload: 'gulped' }] } },
      }),
    { hp: 10, name: 'Mixed', potions: 1 },
    options,
  )
  box.f = run.f
  return { f: run.f, journal: run.journal, box: box as { armed: boolean }, gate }
}

describe('[A2-P1][A2-P2] the id of a proposal', () => {
  // 14
  it("14. the first examined proposal has proposalId { origin: 'o', n: 1 }, frozen; with create(input, { origin: 'a' }) the origin is 'a', in the ids of the nodes too", async () => {
    const { f, journal } = mixed()
    expect(f.lastProposal).toBeUndefined()
    await f.actions.hit(1)
    expect(f.lastProposal.proposalId).toEqual({ origin: 'o', n: 1 })
    expect(Object.isFrozen(f.lastProposal.proposalId)).toBe(true)
    expect(Object.keys(f.lastProposal.proposalId).sort()).toEqual(['n', 'origin'])
    expect(journal[0].proposalId).toEqual({ origin: 'o', n: 1 })

    const a = mixed({ origin: 'a' })
    await a.f.actions.hit(1)
    expect(a.f.lastProposal.proposalId).toEqual({ origin: 'a', n: 1 })
    expect(a.journal[0].proposalId.origin).toBe('a')

    const b = bag('a')
    b.instance.actions.raw({ type: 'add', payload: { label: 'x' } })
    expect(b.instance.lastProposal.proposalId).toEqual({ origin: 'a', n: 1 })
    expect(b.ids()[0]).toMatch(/^a:/) // one option, one meaning: the ids of the nodes too
  })

  // 15
  it('15. n goes up by one for a stepped, an unchanged and a rejected proposal; a call discarded UNAUTHORIZED, STEP_LOCKED or STALE_PROPOSAL has no proposalId and takes no n; seq numbers them all, as before', async () => {
    const { f, journal, box, gate } = mixed()
    await f.actions.hit(1) // stepped
    await f.actions.rename('Mixed') // unchanged: the name is the same
    await f.actions.hit(100) // rejected: DEAD
    await f.actions.drink() // stepped
    await f.actions.drink() // not allowed: discarded UNAUTHORIZED
    box.armed = true
    await f.actions.hit(1) // stepped, and a call under the lock journaled just before it
    box.armed = false
    const p = f.actions.gulp() // stale: another step is taken before it resolves
    await f.actions.rename('between') // stepped
    gate.resolve()
    await p
    const kinds = journal.map(o => (o.status === 'discarded' ? o.reason.code : o.status))
    expect(kinds).toEqual(['stepped', 'unchanged', 'rejected', 'stepped', 'UNAUTHORIZED', 'STEP_LOCKED', 'stepped', 'stepped', 'STALE_PROPOSAL'])
    expect(idsOf(journal)).toEqual([1, 2, 3, 4, undefined, undefined, 5, 6, undefined])
    for (const o of journal) expect(['proposalId', o.status, 'proposalId' in o]).toEqual(['proposalId', o.status, o.status !== 'discarded'])
    expect(journal.map(o => o.seq)).toEqual(journal.map((_, i) => i + 1)) // seq numbers them all
    // the id carries the origin of the instance, the same for every record
    for (const o of journal.filter(x => x.status !== 'discarded')) expect(o.proposalId.origin).toBe('o')
  })

  // 16
  it('16. the proposal that the reactions of a step compose takes the next n; proposals that waited take theirs in the order they are examined', async () => {
    const composed = build(
      fraktarBase().addStepReaction({
        runOnInit: false,
        once: true,
        do: ({ actions }: any) => { void actions.rename('reacted') },
      }),
      fraktarInput,
    )
    await composed.f.actions.hit(1)
    await settle()
    expect(composed.f.model.name).toBe('reacted')
    expect(composed.journal.map(o => o.status)).toEqual(['stepped', 'stepped'])
    expect(idsOf(composed.journal)).toEqual([1, 2]) // the proposal of the reaction is the next one (S10)

    // proposals that waited: called by an observer that the step woke, examined one after the other in the order called
    const waited = build(fraktarBase(), fraktarInput)
    let fired = false
    waited.f.container.autorun(() => {
      if (waited.f.model.hp < 10 && !fired) {
        fired = true
        void waited.f.actions.rename('first')
        void waited.f.actions.heal(2)
        void waited.f.actions.rename('third')
      }
    })
    await waited.f.actions.hit(1)
    await settle()
    expect(waited.journal.map(o => o.accepted[0].mutation.type)).toEqual(['addHP', 'setName', 'addHP', 'setName'])
    expect(idsOf(waited.journal)).toEqual([1, 2, 3, 4])
    expect(waited.f.model.name).toBe('third')
  })

  // 17
  it('17. a proposal undone whole by a broken exclusion or by a predicate that throws takes no n', async () => {
    const exclusion = build(
      fraktarBase()
        .addControlState('AWAKE', ({ data }: any) => data.hp > 3)
        .addControlState('HURT', ({ data }: any) => data.hp < 8)
        .addExclusion(['AWAKE', 'HURT']),
      fraktarInput,
    )
    await exclusion.f.actions.hit(1) // hp 9: AWAKE only
    expect(exclusion.f.lastProposal.proposalId.n).toBe(1)
    const broken = await rejection(exclusion.f.actions.hit(3)) // hp 6: both
    expect(broken?.code).toBe('EXCLUSION_VIOLATED')
    expect(exclusion.f.lastProposal.proposalId.n).toBe(1) // no record: the last one is still the first
    expect(exclusion.journal).toHaveLength(1)
    await exclusion.f.actions.hit(1)
    expect(exclusion.f.lastProposal.proposalId.n).toBe(2) // the number the broken one would have had
    expect(idsOf(exclusion.journal)).toEqual([1, 2])

    const thrower = build(
      fraktarBase().addControlState('BOOM', ({ data }: any) => { if (data.hp === 7) throw boom; return false }),
      fraktarInput,
    )
    await thrower.f.actions.hit(1)
    const failed = await rejection(thrower.f.actions.hit(2)) // hp 7: the predicate throws
    expect(failed?.code).toBe('CONTROL_STATE_FAILED')
    expect(thrower.journal).toHaveLength(1)
    await thrower.f.actions.heal(1)
    await thrower.f.actions.hit(1)
    expect(idsOf(thrower.journal)).toEqual([1, 2, 3])
  })

  // 18
  it("18. a held step that is undone: the 'undone' record carries the proposalId and the seq of the published one; the next proposal takes the next n", async () => {
    const down = new Error('the database is down')
    const writes: Array<{ done(): void; fail(error: unknown): void }> = []
    const published: any[] = []
    // an awaited reaction that keeps the outcome it was given (the published record) and ends when the test says
    const factory = fraktarBase().addStepReaction({
      runOnInit: false,
      awaited: true,
      do: ({ outcome }: any) => new Promise<void>((done, fail) => { published.push(outcome); writes.push({ done: () => done(), fail }) }),
    })
    const held = build(factory, fraktarInput, { onError: () => undefined })
    void held.f.actions.hit(1)
    await settle()
    expect(published).toHaveLength(1)
    const before = published[0]
    expect(before.proposalId).toEqual({ origin: 'o', n: 1 })
    writes[writes.length - 1].fail(down)
    await settle()
    const undone = held.f.lastProposal
    expect(undone.status).toBe('undone')
    expect(undone.proposalId).toEqual(before.proposalId)
    expect(undone.seq).toBe(before.seq)
    const next = held.f.actions.hit(1)
    await settle()
    writes[writes.length - 1].done()
    await next
    expect(held.f.lastProposal.status).toBe('stepped')
    expect(held.f.lastProposal.proposalId).toEqual({ origin: 'o', n: 2 })
  })

  // 19
  it('19. restore and reset do not reset n', async () => {
    const { f } = build(boardBase(), boardInput())
    await f.actions.setCount(1)
    const early = nowOf(f)
    await f.actions.setCount(2)
    expect(f.lastProposal.proposalId.n).toBe(2)
    f.restore(early)
    await f.actions.setNote('a')
    expect(f.lastProposal.proposalId.n).toBe(3)
    f.reset(boardInput())
    await f.actions.setNote('b')
    expect(f.lastProposal.proposalId.n).toBe(4)
    expect(f.lastProposal.proposalId.origin).toBe('o')
  })

  // 20
  it('20. two instances of one factory and one origin, given the same calls, make equal proposalIds; Date.now and Math.random, spied, are never called by Ravioli in create, a step, a discard and a jump', async () => {
    const factory = fraktarBase()
    const ids = async (): Promise<any[]> => {
      const run = build(factory, fraktarInput, { origin: 'same' })
      await run.f.actions.hit(1)
      await run.f.actions.rename('x')
      await run.f.actions.hit(100)
      await run.f.actions.drink()
      await run.f.actions.drink() // discarded
      return run.journal.map(o => o.proposalId)
    }
    const a = await ids()
    const b = await ids()
    expect(a).toEqual(b)
    expect(a.filter(x => x !== undefined)).toEqual([1, 2, 3, 4].map(n => ({ origin: 'same', n })))

    const now = jest.spyOn(Date, 'now')
    const random = jest.spyOn(Math, 'random')
    const run = build(boardBase(), boardInput())
    await run.f.actions.setCount(1) // a step
    const early = nowOf(run.f)
    await run.f.actions.never() // a refusal
    await run.f.actions.blocked() // a call that is discarded
    await run.f.actions.setCount(2)
    run.f.restore(early) // a jump
    run.f.reset(boardInput()) // another
    await run.f.actions.setCount(3)
    expect(now).not.toHaveBeenCalled()
    expect(random).not.toHaveBeenCalled()
  })

  // 21
  it('21. lastProposal, the line of the journal and the outcome a reaction is given are one record, with the id', async () => {
    const seen: any[] = []
    const { f, journal } = build(
      fraktarBase().addStepReaction({ runOnInit: false, do: ({ outcome }: any) => { seen.push(outcome) } }),
      fraktarInput,
    )
    await f.actions.hit(1)
    expect(seen).toHaveLength(1)
    expect(journal).toHaveLength(1)
    is(seen[0], f.lastProposal)
    is(journal[0], f.lastProposal)
    expect(f.lastProposal.proposalId).toEqual({ origin: 'o', n: 1 })
    expect(Object.isFrozen(f.lastProposal)).toBe(true)
    expect(Object.isFrozen(f.lastProposal.proposalId)).toBe(true)
  })

  // 22
  it('22. the proposal part of a record goes through JSON unchanged, and the proposal is built again from the paths of the record: a plain list, a group, both', () => {
    const items: any[] = [
      pay(10),
      all(pay(5), store('x')),
      { type: 'cond', payload: { result: false } }, // rejected
      { type: 'boom' }, // failed
      { type: 'ghost', payload: { deep: [1, { two: null }] } }, // rejected: UNKNOWN_ACCEPTOR
    ]
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    r.present(...items)
    const o = r.outcome()
    expect(o.proposalId).toEqual({ origin: 'o', n: 1 })
    const viaJson = (x: any): any => JSON.parse(JSON.stringify(x))
    expect(viaJson(o.proposalId)).toEqual(o.proposalId)
    const parts = [...o.accepted, ...o.rejected, ...o.failed]
    expect(parts).toHaveLength(6) // pay, pay, store, cond, boom, ghost
    for (const part of parts) {
      expect(viaJson(part.mutation)).toEqual(part.mutation)
      expect(viaJson(part.path)).toEqual(part.path)
    }
    // built again from the paths: `[i]` is the item i of the list, `[i, j]` the mutation j of the group at i
    const rebuilt: any[] = []
    for (const part of parts) {
      const [i, j] = part.path
      if (j === undefined) rebuilt[i] = part.mutation
      else {
        rebuilt[i] = rebuilt[i] ?? { all: [] }
        rebuilt[i].all[j] = part.mutation
      }
    }
    expect(viaJson(rebuilt)).toEqual(viaJson(items))
    // and the same proposal presented again gives the same result: the proposal part is the whole input
    const again = player({ gold: 100, capacity: 5, inventory: [] })
    again.present(...viaJson(rebuilt))
    expect(again.outcome().accepted.map((x: any) => [x.path, x.mutation])).toEqual(o.accepted.map((x: any) => [x.path, x.mutation]))
    expect(again.outcome().rejected.map((x: any) => [x.path, x.reason.code])).toEqual(o.rejected.map((x: any) => [x.path, x.reason.code]))
  })

  // 37 (A2-P9, A2-P7 as amended)
  it('37. a proposal whose mutations carry another member (a Date, a function), in a plain list and in a group, is built again from the paths of its record with the type and the payload of each mutation, through JSON; given to a second instance of the same factory, it gives the same snapshot and, path for path, the same three lists', () => {
    const more = (m: any, extra: any): any => ({ ...m, ...extra })
    const items: any[] = [
      more(pay(10), { when: new Date(0) }),
      all(more(pay(5), { fn: () => 1 }), more(store('x'), { when: new Date(1), deep: { fn: () => 2 } })),
      more({ type: 'cond', payload: { result: false } }, { when: new Date(2) }), // rejected
      more({ type: 'boom' }, { fn: () => 3 }), // failed
      more({ type: 'ghost', payload: { deep: [1, { two: null }] } }, { when: new Date(3) }), // rejected: UNKNOWN_ACCEPTOR
    ]
    const viaJson = (x: any): any => JSON.parse(JSON.stringify(x))
    const first = player({ gold: 100, capacity: 5, inventory: [] })
    first.present(...items)
    const o = first.outcome()
    const parts = [...o.accepted, ...o.rejected, ...o.failed]
    expect(parts).toHaveLength(6) // pay, pay, store, cond, boom, ghost
    expect(o.rejected.map((x: any) => x.reason.code)).toEqual(['CONDITION_FAILED', 'UNKNOWN_ACCEPTOR']) // the Date and the function refuse nothing
    // built again from the paths, each mutation as { type, payload }, through JSON
    const rebuilt: any[] = []
    for (const part of parts) {
      const [i, j] = part.path
      const bare = { type: part.mutation.type, payload: part.mutation.payload }
      if (j === undefined) rebuilt[i] = bare
      else {
        rebuilt[i] = rebuilt[i] ?? { all: [] }
        rebuilt[i].all[j] = bare
      }
    }
    const second = player({ gold: 100, capacity: 5, inventory: [] })
    second.present(...viaJson(rebuilt))
    const p = second.outcome()
    const lists = (r: any): any => ({
      status: r.status,
      accepted: r.accepted.map((x: any) => [x.path, x.mutation.type, viaJson(x.mutation.payload ?? null)]),
      rejected: r.rejected.map((x: any) => [x.path, x.reason.code]),
      failed: r.failed.map((x: any) => [x.path, x.mutation.type]),
    })
    expect(lists(p)).toEqual(lists(o))
    expect([second.gold(), second.inventory()]).toEqual([first.gold(), first.inventory()])
  })
})
