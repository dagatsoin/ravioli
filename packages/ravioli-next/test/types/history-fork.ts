/**
 * Type tests of time travel, lot 2 (spec/TIME-TRAVEL.md, test F35; TL11, TL20). Every `@ts-expect-error` has a positive control
 * just above it. Red until the members exist.
 */
import { Equal, Expect } from './helpers'
import { createContainer, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })

declare const instance: ReturnType<typeof factory.create>
export const on = factory.create(init, { history: true })

// F35 [TL11, TL20]
export const forked: void = instance.fork()
export type ForkReturnsVoid = Expect<Equal<ReturnType<typeof instance.fork>, void>>
// @ts-expect-error `fork` takes no step
instance.fork(3)

export type ForkFromMayBeUndefined = Expect<Equal<typeof instance.container.forkFrom, number | undefined>>
export const read: number | undefined = instance.container.forkFrom
// @ts-expect-error `forkFrom` is read-only
instance.container.forkFrom = 1

export const epoch: number = instance.container.epoch
// @ts-expect-error `fork` is not in the type of the facade
instance.container.fork(() => undefined, { step: 0 })
