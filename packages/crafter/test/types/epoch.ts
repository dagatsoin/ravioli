/**
 * Type test 60 of choice 71 as lot 2 reads it (amended: less `origin`; `epoch` stays optional on `Batch` and
 * `Hydration`): `epoch: number` and `forkFrom: number | undefined` are read-only; `fork<R>(fn, options): R` does not
 * compile without `step`; `Batch` and `Hydration` have the fields of "Signatures"; `fork` and `forkFrom` are not members of
 * `ObservableContainer`, `FreeContainer` nor `FreeOwner` (the read `epoch` stays on the containers: EP18). Checked by
 * `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control above it. Red until the lot exists.
 */
import { Batch, Container, ForkOptions, FreeContainer, FreeOwner, Hydration, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const o: ObservableContainer
declare const f: FreeContainer<{ a: number }>
declare const owner: FreeOwner<{ a: number }>

// the reads
export const epoch: number = c.epoch
export const forkFrom: number | undefined = c.forkFrom
// @ts-expect-error forkFrom is number | undefined, not a number
export const forkFromNumber: number = c.forkFrom
// @ts-expect-error epoch is read-only
c.epoch = 1
// @ts-expect-error forkFrom is read-only
c.forkFrom = 1

// fork returns what its function returns
export const forked: number = c.fork(() => 1, { step: 0 })
export const forkedWithKey: string = c.fork(() => 'x', { step: 3, key: 'k' })
// @ts-expect-error the options are required
c.fork(() => 1)
// @ts-expect-error step is required
c.fork(() => 1, {})
// @ts-expect-error step is a number
c.fork(() => 1, { step: '1' })

export const options: ForkOptions = { step: 1, key: 2 }
// @ts-expect-error no opener (TL23)
export const noOpener: ForkOptions = { step: 1, opener: 'x' }

// the batch and the hydration
export const forkBatch: Batch = { id: 9, epoch: 1, origin: 'o', patches: [], forkFrom: 9, base: { epoch: 0, id: 100 }, hash: 'h' }
export const plainBatch: Batch = { id: 9, origin: 'o', patches: [] }
// @ts-expect-error a base has an epoch and an id
export const halfBase: Batch = { id: 9, epoch: 1, origin: 'o', patches: [], forkFrom: 9, base: { epoch: 0 } }
export const hydration: Hydration = { batch: 9, epoch: 1, forkFrom: 9, state: {} }
export const plainHydration: Hydration = { batch: 9, state: {} }

export type ForkTyping = [
  Expect<Equal<Container<typeof User>['forkFrom'], number | undefined>>,
  Expect<Equal<Batch['forkFrom'], number | undefined>>,
  Expect<Equal<Batch['base'], { epoch: number; id: number } | undefined>>,
  Expect<Equal<Batch['hash'], string | undefined>>,
  Expect<Equal<Batch['epoch'], number | undefined>>,
  Expect<Equal<Hydration['forkFrom'], number | undefined>>,
  Expect<Equal<Hydration['epoch'], number | undefined>>,
]

// the other containers have neither `fork` nor `forkFrom`
export const onObservable: number = o.epoch
export const onFree: number = f.epoch
// @ts-expect-error no fork on an observable container
o.fork
// @ts-expect-error no forkFrom on an observable container
o.forkFrom
// @ts-expect-error no fork on a free container
f.fork
// @ts-expect-error no forkFrom on a free container
f.forkFrom
// @ts-expect-error no fork on a free owner
owner.fork
// @ts-expect-error no forkFrom on a free owner
owner.forkFrom
