/**
 * The rig of the R3 tests (step lock, intent queue, NAP, cascade limit, async actions). It builds on `step-rig.ts`.
 *
 * PROVISIONAL NAMES (spec/RAVIOLI-NEXT.md does not name them: contract points left open, reported with the tests):
 *  - a step reaction is `fn(args)` or `{ when?(args), do(args), runOnInit?, once?, debugName? }` (1.9 form kept), where `args`
 *    is `{ data, controlStates, outcome, actions }`: the three first are what the R2 code already gives; `actions` is the
 *    1.9 `actions` handed to `do` (what a reaction calls through it is proposed as the NAP, row 47). `delta` of 1.9 is read
 *    as `outcome` (`outcome.accepted[i].mutation`, `outcome.rejected`...), as the R2 tests do;
 *  - at creation (`runOnInit`), `outcome` is `undefined`;
 *  - the reasons STEP_LOCKED, STALE_PROPOSAL, REACTION_THREW, REACTIONS_DID_NOT_SETTLE are the 1.9 codes (row 44), read in
 *    `ReasonCode` under the keys `stepLocked`, `staleProposal`, `reactionThrew`, `reactionsDidNotSettle`;
 *  - how a call that is dropped (locked, stale, not allowed) is reported is OPEN: tests that need it only look for the code in
 *    what the journal received (`mentions`).
 */
import { createContainer, list, model, num, refuse, rejection, ReasonCode, str } from './step-rig'

export { createContainer, list, model, num, refuse, rejection, ReasonCode, str }

export const Fraktar = model('Fraktar', { hp: num, name: str, potions: num })
export const fraktarInput = { hp: 10, name: 'Fraktar', potions: 1 }

/** A hero: `hit` and `heal` change `hp` (a blow that would kill is refused `DEAD`), `rename`, and `drink` (needs a potion). */
export const fraktarBase = (): any =>
  createContainer(Fraktar)
    .addAcceptor('addHP', {
      condition: (m: any, hp: number) => m.hp + hp >= 0 || refuse('DEAD'),
      mutator: (m: any, hp: number) => { m.hp += hp },
    })
    .addAcceptor('setName', { mutator: (m: any, name: string) => { m.name = name } })
    .addAcceptor('usePotion', { mutator: (m: any) => { m.potions--; m.hp += 5 } })
    .addControlState('HAS_POTION', ({ data }: any) => data.potions > 0)
    .addActions({
      hit: (hp: number) => [{ type: 'addHP', payload: -hp }],
      heal: (hp: number) => [{ type: 'addHP', payload: hp }],
      rename: (name: string) => [{ type: 'setName', payload: name }],
      drink: {
        isAllowed: ({ controlStates }: any) => controlStates.includes('HAS_POTION'),
        action: () => [{ type: 'usePotion' }],
      },
    })

export interface Run {
  f: any
  journal: any[]
  /** the accepted mutations of every step, as `type payload`, in order */
  steps(): string[][]
}

/**
 * The instance, with its bound actions marked as handled: a test that is red (a call that rejects, that nobody awaits) must
 * fail on its own assertion, not end the whole run by an unhandled rejection. A test that awaits still sees the rejection.
 */
export function guard(instance: any): any {
  const actions: Record<string, (...args: any[]) => any> = {}
  for (const name of Object.keys(instance.actions)) {
    actions[name] = (...args: any[]) => {
      const p = instance.actions[name](...args)
      if (p !== undefined && typeof p.catch === 'function') p.catch(() => undefined)
      return p
    }
  }
  return new Proxy(instance, { get: (target, key) => (key === 'actions' ? actions : Reflect.get(target, key)) })
}

export function build(factory: any = fraktarBase(), input: any = fraktarInput, options: any = {}): Run {
  const journal: any[] = []
  const f = guard(factory.create(input, { journal: (o: any) => { journal.push(o) }, ...options }))
  return {
    f, journal,
    steps: () => journal
      .filter(o => o.status === 'stepped')
      .map(o => o.accepted.map((a: any) => (a.mutation.payload === undefined ? a.mutation.type : `${a.mutation.type} ${a.mutation.payload}`))),
  }
}

/** The reaction of the hero: records what the step left, in `seen`, as `type: name`. Not run at creation. */
export const seeing = (seen: string[]): any => ({
  runOnInit: false,
  do: ({ data, outcome }: any) => { seen.push(`${outcome.accepted[0].mutation.type}: ${data.name}`) },
})

export interface Deferred { promise: Promise<void>; resolve(): void }
export function deferred(): Deferred {
  let resolve!: () => void
  const promise = new Promise<void>(r => { resolve = r })
  return { promise, resolve }
}

/** Lets the promises, then the timers that are due, run. */
export const settle = (): Promise<void> => new Promise(r => setTimeout(r, 0))

/** True when `code` is somewhere in what the journal received (OPEN: where a dropped call is reported). */
export function mentions(journal: ReadonlyArray<unknown>, code: string): boolean {
  return journal.some(o => {
    try { return JSON.stringify(o).includes(code) } catch { return false }
  })
}

/** A call made by an observer: the promise, or the error thrown at the call. */
export function callOf(f: () => Promise<void>): { promise?: Promise<void>; thrown?: unknown } {
  try { return { promise: f() } } catch (thrown) { return { thrown } }
}
