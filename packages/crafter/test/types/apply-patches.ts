/**
 * 14 [AP6] Type test of `container.applyPatches` (spec/API.md, choice 72; lot C72):
 * `applyPatches(patches: readonly Patch[]): void` is a member of `Container`, not of `ObservableContainer`,
 * `FreeContainer` nor `FreeOwner`. Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive
 * control above it. Red until the member exists.
 */
import { Batch, Container, FreeContainer, FreeOwner, ObservableContainer, Patch, ReadonlyPatch } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const free: FreeContainer<{ a: number }>
declare const owner: FreeOwner<{ a: number }>
declare const patches: readonly Patch[]
declare const mutable: Patch[]
declare const batch: Batch

export const written: void = c.applyPatches(patches)
export const fromMutable: void = c.applyPatches(mutable)
export const forward: void = c.applyPatches(batch.patches)
// @ts-expect-error the list is required
c.applyPatches()
// @ts-expect-error a batch is not a list of patches
c.applyPatches(batch)
// @ts-expect-error there is no second argument
c.applyPatches(patches, {})

export type ApplyPatchesTyping = [
  Expect<Equal<Container<typeof User>['applyPatches'], (patches: ReadonlyArray<ReadonlyPatch>) => void>>,
]

// not on the containers without schema
export const onObservable: boolean = 'applyPatches' in oc
export const onFree: boolean = 'applyPatches' in free
export const onOwner: boolean = 'applyPatches' in owner
// @ts-expect-error ObservableContainer has no applyPatches
oc.applyPatches(patches)
// @ts-expect-error FreeContainer has no applyPatches
free.applyPatches(patches)
// @ts-expect-error FreeOwner has no applyPatches
owner.applyPatches(patches)
