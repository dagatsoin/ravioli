/**
 * Type tests of K1, the open history (spec/K1-OPEN-HISTORY.md, j): P44 of lot 4 written again; G-core-1 and G-K1-read-only for
 * the types). Every `@ts-expect-error` has a positive control just above it. Red until the members exist.
 */
import type { Batch } from '@warfog/crafter'
import type { Stamp } from '../../src'
import { Equal, Expect, Mutual } from './helpers'
import { createContainer, Player } from '../rig'

/** The package exports the type of the history. */
export type { History } from '../../src'
// @ts-expect-error `PendingProposal` is not exported
export type { PendingProposal } from '../../src'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })

// ---- the object form of `history` --------------------------------------------------------------------------------------------
export const opened = factory.create(init, { history: { open: true } })
export const calling = factory.create(init, { history: { calls: true } })
export const sized = factory.create(init, { history: { size: 8 } })
export const empty = factory.create(init, { history: {} })
// @ts-expect-error `open` is a boolean
export const badOpen = factory.create(init, { history: { open: 'yes' } })
export const notCalling = factory.create(init, { history: { calls: false } })
// @ts-expect-error `calls` is a boolean
export const badCalls = factory.create(init, { history: { calls: 1 } })
export const two = factory.create(init, { history: { size: 2 } })
// @ts-expect-error `size` is a number
export const badSize = factory.create(init, { history: { size: '8' } })
export const three = factory.create(init, { history: { size: 3 } })
// @ts-expect-error a key that is none of the three
export const badKey = factory.create(init, { history: { keep: 3 } })

declare const instance: ReturnType<typeof factory.create>
declare const batch: Batch

// ---- localFork ---------------------------------------------------------------------------------------------------------------
export const cut: void = instance.localFork(1)
export const written: void = instance.localFork(1, batch)
export type LocalForkReturnsVoid = Expect<Equal<ReturnType<typeof instance.localFork>, void>>
// @ts-expect-error `localFork` needs a step
instance.localFork()
instance.localFork(2)
// @ts-expect-error the step comes first
instance.localFork(batch)

// ---- history.at and history.trim ---------------------------------------------------------------------------------------------
type History = NonNullable<typeof instance.history>
declare const history: History
type At = ReturnType<History['at']>

export const read: At = history.at(1)
// @ts-expect-error `at` takes a number
history.at('1')
export type StampOfAStep = Expect<Mutual<At['stamp'], Stamp>>
export type CallsMayBeUndefined = Expect<Equal<undefined extends At['calls'] ? true : false, true>>
type Call = NonNullable<At['calls']>[number]
export type NameOfACall = Expect<Equal<Call['name'], string>>
export const args = (call: Call): ReadonlyArray<unknown> => call.args
export const calls = (at: At): ReadonlyArray<Call> | undefined => at.calls
// nothing is asserted on whether the batch can be written: that waits for Daniel (g)
export type BatchMayBeUndefined = Expect<Equal<undefined extends At['batch'] ? true : false, true>>
export const patches = (at: At): number | undefined => at.batch?.patches.length

export const trimmed: void = history.trim(1)
export type TrimReturnsVoid = Expect<Equal<ReturnType<History['trim']>, void>>
// @ts-expect-error `trim` needs a step
history.trim()

// ---- what the core has not ---------------------------------------------------------------------------------------------------
export const detached: boolean = instance.detached
// @ts-expect-error `confirm` does not exist
export const noConfirm = instance.confirm
export const epoch: number = instance.epoch
// @ts-expect-error `pending` does not exist
export const noPending = instance.pending
export const stepId: number = instance.stepId
// @ts-expect-error `provisional` does not exist
export const noProvisional = instance.provisional
export const tip: number = history.tip
// @ts-expect-error `compareTo` does not exist
export const noCompare = history.compareTo

/** G-core-1: none of these names is a member of the instance, of `history`, or a key of `CreateOptions`. */
type Forbidden =
  | 'predicts' | 'confirm' | 'confirmed' | 'provisional' | 'pending' | 'PendingProposal' | 'compareTo' | 'DUPLICATE_ACTION'
  | 'snapshot' | 'correct' | 'trajectory'
type Options = NonNullable<Parameters<typeof factory.create>[1]>
export type NoneOnTheInstance = Expect<Equal<Extract<keyof typeof instance, Forbidden>, never>>
export type NoneOnTheHistory = Expect<Equal<Extract<keyof History, Forbidden>, never>>
export type NoneAmongTheOptions = Expect<Equal<Extract<keyof Options, Forbidden>, never>>

/** G-K1-read-only: the members of `history`, listed; one more fails here until a test of the read-only past names it. */
export type TheMembersOfTheHistory = Expect<Mutual<
  keyof History, 'size' | 'length' | 'oldest' | 'tip' | 'lastStepBatch' | 'at' | 'trim'
>>
