/**
 * Type tests of `restore` and `reset` (T62; RS1 of spec/RAVIOLI-NEXT.md, lot R5). Every `@ts-expect-error` has a positive control
 * just above it. Red until lot R5 is coded: an instance has neither member today.
 */
import { Equal, Expect } from './helpers'
import { createContainer, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })
  .addControlState('RICH', ({ data }) => data.gold > 100)
  .addControlState('BROKE', ({ data }) => data.gold <= 0)
declare const instance: ReturnType<typeof factory.create>

// restore takes { data, controlStates, previousControlStates?, outcome? }
export const minimal = instance.restore({ data: init, controlStates: ['RICH'] })
export const full = instance.restore({
  data: init,
  controlStates: ['RICH'],
  previousControlStates: ['BROKE'],
  outcome: instance.lastProposal,
})
// @ts-expect-error `data` is required
export const noData = instance.restore({ controlStates: ['RICH'] })
// @ts-expect-error `controlStates` is required
export const noControlStates = instance.restore({ data: init })
// @ts-expect-error `NOPE` is no control state
export const unknownState = instance.restore({ data: init, controlStates: ['NOPE'] })
// @ts-expect-error `data` is an entry of the model
export const badData = instance.restore({ data: { gold: 'x', capacity: 1, inventory: [] }, controlStates: [] })

// reset takes an input of the model
export const reseted = instance.reset(init)
// @ts-expect-error a number is no inventory
export const resetBad = instance.reset({ gold: 1, capacity: 1, inventory: 3 })

// both return void
export type RestoreReturnsVoid = Expect<Equal<ReturnType<typeof instance.restore>, void>>
export type ResetReturnsVoid = Expect<Equal<ReturnType<typeof instance.reset>, void>>

// `epoch` is a number that can not be assigned (RS5)
export type EpochIsNumber = Expect<Equal<typeof instance.epoch, number>>
// @ts-expect-error `epoch` is read-only
instance.epoch = 1

// `rollback` is not a name of 2.0
// @ts-expect-error `rollback` is not a member of an instance
export const rolledBack = instance.rollback
