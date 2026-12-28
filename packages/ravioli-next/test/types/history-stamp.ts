/**
 * Type tests of time travel, lot 3 (spec/TIME-TRAVEL.md, tests S32 and S33; TL24 to TL26). Every `@ts-expect-error` has a positive
 * control just above it. Red until the members exist.
 */
import { createContainer as crafterContainer } from '@warfog/crafter'
import type { Instance, SnapshotOf } from '@warfog/crafter'
import type { Stamp } from '../../src'
import { Equal, Expect, Mutual } from './helpers'
import { createContainer, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })

// ---- S32 [TL26] `factory.historySchema`, and the type `Stamp` --------------------------------------------------------------
const mirror = crafterContainer(factory.historySchema, { input: { model: init } })
export type ModelIsTheInstance = Expect<Mutual<typeof mirror.root.model, Instance<typeof Player>>>
export const stamp: Stamp = mirror.root.stamp

// `Stamp` is a type alias: a value of it is assignable to an index signature, which an interface is not
export const asRecord: Record<string, unknown> = stamp

declare const shape: {
  step: number
  origin: string | null
  n: number | null
  from: 'action' | 'reaction' | 'fork' | null
  on: { epoch: number; step: number } | null
}
export const fromShape: Stamp = shape

export const read: number = mirror.root.stamp.step
// @ts-expect-error the stamp of a mirror is read-only
mirror.root.stamp.step = 1
declare const typed: Stamp
export const readTyped: number = typed.step
// @ts-expect-error `Stamp` is read-only
typed.step = 1

// ---- S33 [TL25, TL24] [Daniel-3] the facade is the model's, `history` has no `stamp` [Daniel-4], `unchanged` stays --------
declare const instance: ReturnType<typeof factory.create>
export type FacadeRootIsTheModel = Expect<Mutual<typeof instance.container.root, Instance<typeof Player>>>
export type FacadeSnapshotIsTheModels = Expect<Equal<ReturnType<typeof instance.container.getSnapshot>, SnapshotOf<typeof Player>>>

type History = NonNullable<typeof instance.history>
export type HistoryHasNoStamp = Expect<Equal<'stamp' extends keyof History ? true : false, false>>
type Status = NonNullable<typeof instance.lastProposal>['status']
export type UnchangedStays = Expect<Equal<'unchanged' extends Status ? true : false, true>>
