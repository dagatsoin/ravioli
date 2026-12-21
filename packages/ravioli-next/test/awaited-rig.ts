/**
 * The rig of the R4 tests (awaited reactions, parity row 56; the undo of a step whose save failed, row 57). It builds on
 * `queue-rig.ts` (R3) and adds the adventurer of the 1.9 oracle (`stepUndo.spec.ts`, `helpers.ts`): a hero whose every step
 * is written to a database by an awaited reaction, the write being ended by the test.
 *
 * Decisions that every R4 file rests on (spec/RAVIOLI-NEXT.md, "Next-action predicate (NAP)", D1 validated by Daniel,
 * 2026-12-20, functional question 10; D1 of the plan: the batch is held until the awaited reactions end, nothing leaves
 * before the save has finished, the number of an undone step is given back):
 *  - an awaited reaction is `{ awaited: true, do }` (1.9 name `awaited`; `awaitAsync` is not read, D12; parity row 56);
 *  - the names that the contract does not give are read as the 1.9 ones: `ReasonCode.stepNotUndone`, `ReasonCode.precedingStepUndone`
 *    (keys provisional, as the others; the values are the 1.9 codes, row 44).
 *
 * CRAFTER ENTRIES THE ENGINE NEEDS (to report; the tests only use the public API of the contract):
 *  - the journal of a committed root transaction kept on demand, and a function that undoes a kept step whole (plan,
 *    "Ce que le coeur prevoit pour la couche optimiste", point 2; `spec/API.md` section 9);
 *  - the batch of a held step not forwarded to `container.subscribe` until released, and the batch number given back on undo
 *    (a way to withhold subscribers' batches: today only `alwaysEmit` builds a batch without a subscriber).
 */
import { createContainer as crafterContainer, list, model, num, str } from '@warfog/crafter'
import { build, createContainer, deferred, ReasonCode, settle } from './queue-rig'

export { build, createContainer, crafterContainer, deferred, ReasonCode, settle }

export const Adventurer = model('Adventurer', { hp: num, inventory: list(str) })
export const adventurerInput = { hp: 10, inventory: [] as string[] }

/** One write to the database: the test decides when it ends, and how. */
export interface Write { done(): void; fail(error: unknown): void }

/** The awaited reaction that writes each step: not run at creation. */
export const persist = (writes: Write[], extra: Record<string, unknown> = {}): any => ({
  debugName: 'persist',
  awaited: true,
  runOnInit: false,
  do: () => new Promise<void>((done, fail) => { writes.push({ done, fail }) }),
  ...extra,
})

/** `outcome` of a step that accepted a mutation of this type (what a reaction reads to know which step it follows). */
export const accepted = (type: string) => ({ outcome }: any): boolean =>
  outcome !== undefined && outcome.accepted.some((a: any) => a.mutation.type === type)

/**
 * The adventurer: `setHP`, `addItem`, the control states IS_ALIVE, IS_DEAD and JUST_DIED (which needs the past). The reactions
 * `before` are declared before the awaited write, the reactions `after` after it.
 */
export function adventurer(writes: Write[], reactions: { before?: any[]; after?: any[] } = {}): any {
  let f: any = createContainer(Adventurer)
    .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
    .addAcceptor('addItem', { mutator: (m: any, item: string) => { m.inventory.push(item) } })
    .addControlState('IS_ALIVE', ({ data }: any) => data.hp > 0)
    .addControlState('IS_DEAD', ({ data }: any) => data.hp <= 0)
    .addControlState('JUST_DIED', ({ data, previousControlStates }: any) => data.hp <= 0 && !previousControlStates.includes('IS_DEAD'))
    .addActions({
      setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
      addItem: (item: string) => [{ type: 'addItem', payload: item }],
    })
  for (const r of reactions.before ?? []) f = f.addStepReaction(r)
  f = f.addStepReaction(persist(writes))
  for (const r of reactions.after ?? []) f = f.addStepReaction(r)
  return f
}

/** The adventurer, created with a journal; `options` go to `create` (`onError`, ...). */
export function start(writes: Write[], reactions: { before?: any[]; after?: any[] } = {}, options: any = {}, input: any = adventurerInput) {
  return build(adventurer(writes, reactions), { ...input, inventory: [...input.inventory] }, options)
}

/** The state of the model as plain data. */
export const stateOf = (f: any): { hp: number; inventory: string[] } => ({ hp: f.model.hp, inventory: [...f.model.inventory] })

/** The batches that a subscriber of the container receives. */
export function subscriber(f: any): { batches: any[]; ids(): number[] } {
  const batches: any[] = []
  f.container.subscribe((b: any) => { batches.push(b) })
  return { batches, ids: () => batches.map(b => b.id) }
}

/** The error a promise rejects with, or undefined when it resolves. */
export async function rejected(promise: Promise<unknown>): Promise<any> {
  try { await promise } catch (e) { return e }
  return undefined
}
