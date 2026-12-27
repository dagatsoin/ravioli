/**
 * Type tests of time travel, lot 1 (spec/TIME-TRAVEL.md, test H46; TL1, TL8, TL10b, TL11). Every `@ts-expect-error` has a positive
 * control just above it. Red until the members exist.
 */
import { Equal, Expect } from './helpers'
import { createContainer, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })

export const on = factory.create(init, { history: true })
export const sized = factory.create(init, { history: 8 })
// @ts-expect-error a string is no history setting
export const badSetting = factory.create(init, { history: '10' })

declare const instance: ReturnType<typeof factory.create>
type History = NonNullable<typeof instance.history>

export type HistoryMayBeUndefined = Expect<Equal<undefined extends typeof instance.history ? true : false, true>>
export type SizeIsNumber = Expect<Equal<History['size'], number>>
export type LengthIsNumber = Expect<Equal<History['length'], number>>
export type OldestIsNumber = Expect<Equal<History['oldest'], number>>
export type TipIsNumber = Expect<Equal<History['tip'], number>>
export type LastStepBatchMayBeUndefined = Expect<Equal<History['lastStepBatch'], number | undefined>>

declare const history: History
export const read: number = history.size + history.length + history.oldest + history.tip
// @ts-expect-error `size` is read-only
history.size = 1
// @ts-expect-error `length` is read-only
history.length = 1
// @ts-expect-error `oldest` is read-only
history.oldest = 1
// @ts-expect-error `tip` is read-only
history.tip = 1
// @ts-expect-error `lastStepBatch` is read-only
history.lastStepBatch = 1

export type DetachedIsBoolean = Expect<Equal<typeof instance.detached, boolean>>

export const back: void = instance.rewindTo(1)
export const head: void = instance.fastForward()
export const forth: void = instance.fastForward(2)
// @ts-expect-error `rewindTo` needs a step
instance.rewindTo()
export type RewindReturnsVoid = Expect<Equal<ReturnType<typeof instance.rewindTo>, void>>
export type FastForwardReturnsVoid = Expect<Equal<ReturnType<typeof instance.fastForward>, void>>

// @ts-expect-error `applyPatches` is not in the type of the facade
instance.container.applyPatches([])
