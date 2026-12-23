/**
 * Type tests of the `owned` option (spec/API.md, choice 74, OW1). Checked by `tsc --noEmit -p test/types`. Every
 * `@ts-expect-error` has a positive control just above it.
 *
 * `owned` is an optional `boolean` of the options of `createContainer`; it is not an option of `createFreeContainer` nor of
 * `createObservableContainer`; `Container` has no member `owned`.
 */
import { Container, ContainerOptions, createContainer, createFreeContainer, createObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>

// controls: the option is accepted, true or false or absent
export const ownedTrue = createContainer(User, { owned: true })
export const ownedFalse = createContainer(User, { owned: false, inverse: true })
export const ownedAbsent = createContainer(User, {})

export type OwnedTyping = [
  Expect<Equal<ContainerOptions<typeof User>['owned'], boolean | undefined>>,
  Expect<Equal<{} extends Pick<ContainerOptions<typeof User>, 'owned'> ? true : false, true>>,
]

// @ts-expect-error owned is a boolean
createContainer(User, { owned: 'yes' })
// @ts-expect-error owned is a boolean
createContainer(User, { owned: 1 })

// controls: the options of the two other kinds of container
export const free = createFreeContainer({ origin: 'f' })
export const observable = createObservableContainer({ origin: 'o' })

// @ts-expect-error owned is not an option of createFreeContainer (a free container is written by its owner already)
createFreeContainer({ owned: true })
// @ts-expect-error owned is not an option of createObservableContainer
createObservableContainer({ owned: true })

// control: a member of the container reads
export const batchId: number = c.batchId
// @ts-expect-error Container has no member `owned`
export const noOwned = c.owned
