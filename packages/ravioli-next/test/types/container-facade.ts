/**
 * Type test of the read facade (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", A2-F1 to A2-F4). Checked by `tsc --noEmit -p test/types`.
 * Every `@ts-expect-error` has a positive control just above it. Red until the lot is coded: today `instance.container` is the
 * Crafter `Container<M>`, which has the five writers, and `ReadContainer` is not exported.
 *
 * `transaction`, `hold`, `held`, `applyBatch` and `reconcile` are not in the type of `instance.container`; `ReadContainer` is exported
 * by Ravioli; a Crafter `Container<M>` is a `ReadContainer<M>` and not the reverse; `representationContainer` is `ReadContainer<M>`
 * without a transformation.
 */
import type { Container } from '@warfog/crafter'
import { Equal, Expect } from './helpers'
import { createContainer, Player } from '../rig'
import type { CreateOptions, ReadContainer } from '../../src' // type-only: the names the package index exports (A2-F)

const shop = createContainer(Player).addActions({ raw: (...items: any[]) => items })
declare const instance: ReturnType<typeof shop.create>

// the reads and the observers stay (A2-F2), with the members of A2-F3
export const root = instance.container.root
export const batchId: number = instance.container.batchId
export const epoch: number = instance.container.epoch
export const last = instance.container.lastBatch
export const activity: 'rest' | 'computed' | 'waking' | 'transaction' = instance.container.activity
export const snapshot = instance.container.getSnapshot()
export const hydration = instance.container.getHydration()
export const stop: () => void = instance.container.subscribe(batch => { void batch.id })
export const stopRun: () => void = instance.container.autorun(() => undefined)
export const computed = instance.container.computed(() => 1).get()
export const untracked: number = instance.container.untracked(() => 1)
export const tracker = instance.container.tracker(() => undefined).track(() => 2)
export const net: boolean = instance.container.hasNetChange()
export const atom = instance.container.createAtom('a').name
export const forkFrom: number | undefined = instance.container.forkFrom // time travel, lot 2 (TL20)

// the writers are not in the type (A2-F4)
// @ts-expect-error `transaction` is not a member of the facade
export const noTransaction = instance.container.transaction
// @ts-expect-error `hold` is not a member of the facade
export const noHold = instance.container.hold
// @ts-expect-error `held` is not a member of the facade
export const noHeld = instance.container.held
// @ts-expect-error `applyBatch` is not a member of the facade
export const noApplyBatch = instance.container.applyBatch
// @ts-expect-error `reconcile` is not a member of the facade
export const noReconcile = instance.container.reconcile
// @ts-expect-error `applyPatches` is not a member of the facade
export const noApplyPatches = instance.container.applyPatches
// @ts-expect-error `fork` is not a member of the facade
export const noFork = instance.container.fork

// a read-only member stays read-only
// @ts-expect-error `epoch` is read-only
instance.container.epoch = 1

// `ReadContainer` is exported; a Crafter container is one, and not the reverse
declare const crafter: Container<typeof Player>
export const aCrafterContainerReads: ReadContainer<typeof Player> = crafter
declare const reading: ReadContainer<typeof Player>
// @ts-expect-error a read container is not a Crafter container: it lacks `transaction`
export const notTheReverse: Container<typeof Player> = reading

// what instance.container is, and what representationContainer is without a transformation
export type ContainerIsAReadContainer = Expect<Equal<typeof instance.container, ReadContainer<typeof Player>>>
export type RepresentationContainerIsAReadContainer = Expect<Equal<typeof instance.representationContainer, ReadContainer<typeof Player>>>
// a function that only reads takes a `ReadContainer`: both containers go in
export const sizeOf = (c: ReadContainer<typeof Player>): number => c.getSnapshot().inventory.length
export const fromInstance = sizeOf(instance.container)
export const fromCrafter = sizeOf(crafter)

// `owned` is not a member of `CreateOptions` (CO1): Ravioli always creates its container owned
export const withOptions = shop.create({ gold: 0, capacity: 1, inventory: [] }, { origin: 'a', onError: () => undefined })
// @ts-expect-error `owned` is not an option of `create`: the container of an instance is always owned
export const notOwnedOption = shop.create({ gold: 0, capacity: 1, inventory: [] }, { owned: false })
export type NoOwnedInCreateOptions = Expect<Equal<'owned' extends keyof CreateOptions ? true : false, false>>
