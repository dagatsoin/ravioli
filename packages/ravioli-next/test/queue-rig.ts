/**
 * The rig of the R3 tests (step lock, intent queue, NAP, cascade limit, async actions). It builds on `step-rig.ts`.
 *
 * The decisions of the R3 arbitration (`_perf-ravioli/R3-ARBITRATION.md`, spec S1-S19; the `[Q n]` tags are its questions to
 * Daniel, the recommendation applies until he answers):
 *  - a step reaction is `{ when?(args), do(args), runOnInit?, once?, debugName? }` (1.9 form kept; the short form `fn(args)` is
 *    [Q 9], unchanged until the answer), where `args` is one frozen object per step,
 *    `{ data, controlStates, previousControlStates, outcome, actions }`: `data` is the model itself (S11) [Q 4]; `actions` is
 *    what a reaction calls to propose the NAP (row 47). `delta` of 1.9 is read as `outcome`;
 *  - at creation (`runOnInit`), `outcome` is `undefined` and `previousControlStates` is empty;
 *  - the reasons STEP_LOCKED, STALE_PROPOSAL, REACTIONS_DID_NOT_SETTLE are the 1.9 codes (row 44), read in `ReasonCode` under
 *    the keys `stepLocked`, `staleProposal`, `reactionsDidNotSettle`; REACTION_THREW is not a code of 2.0 (S17);
 *  - a call that is dropped (locked, stale, not allowed, cut) is a record `status: 'discarded'` with `action` and `reason`, in
 *    the journal and as `lastProposal` (S17-S19) [Q 1]; `mentions` stays for the negative assertions only.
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
