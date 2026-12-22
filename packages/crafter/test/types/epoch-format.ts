/**
 * Type test of the epoch (spec/API.md section 6, choice 73, lot 2.0.0-alpha.2; A2-B1, A2-B3, A2-B5, A2-B8): `epoch` is a
 * read-only `number` on the three containers (a container, an observable container, a free container); `Batch['epoch']`
 * and `Hydration['epoch']` are `number | undefined`; a batch literal without `epoch` is a `Batch`. Checked by
 * `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it. Red until the member exists.
 */
import { Batch, Container, FreeContainer, Hydration, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const o: ObservableContainer
declare const f: FreeContainer<{ a: number }>

// the read, on the three containers
export const onContainer: number = c.epoch
export const onObservable: number = o.epoch
export const onFree: number = f.epoch
export const sameAsBatchId: number = c.epoch + c.batchId

// read-only on each of them
// @ts-expect-error epoch is read-only on a container
c.epoch = 1
// @ts-expect-error epoch is read-only on an observable container
o.epoch = 1
// @ts-expect-error epoch is read-only on a free container
f.epoch = 1

// a string does not take its place
// @ts-expect-error epoch is a number, not a string
export const asText: string = c.epoch

// a batch and a hydration carry an optional epoch
export const withEpoch: Batch = { id: 8, epoch: 3, origin: 'o', patches: [] }
export const withoutEpoch: Batch = { id: 8, origin: 'o', patches: [] }
export const withInverse: Batch = { id: 8, epoch: 0, origin: 'o', patches: [], inverse: [] }
// @ts-expect-error the epoch of a batch is a number
export const textual: Batch = { id: 8, epoch: '3', origin: 'o', patches: [] }

export const hydrationWith: Hydration = { batch: 8, epoch: 3, state: {} }
export const hydrationWithout: Hydration = { batch: 8, state: {} }
// @ts-expect-error the epoch of a hydration is a number
export const hydrationText: Hydration = { batch: 8, epoch: '3', state: {} }

export type EpochTyping = [
  Expect<Equal<Container<typeof User>['epoch'], number>>,
  Expect<Equal<ObservableContainer['epoch'], number>>,
  Expect<Equal<FreeContainer<{ a: number }>['epoch'], number>>,
  Expect<Equal<Batch['epoch'], number | undefined>>,
  Expect<Equal<Hydration['epoch'], number | undefined>>,
]
