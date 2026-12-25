/**
 * Type tests of `container.stepChanges()` and `isNode(v)` (docs/design/R7-STEP-CHANGES.md, section 1; test 16 of section 3).
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Container, FreeContainer, FreeOwner, isNode, List, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const free: FreeContainer<{ a: number }>
declare const owner: FreeOwner<{ a: number }>

// design ambiguity: section 1 names the three interfaces but does not say Crafter exports them; their shape is held here
interface Slot { node: object; key: string; before: unknown }
interface ListEntry { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
interface Changes { transactionId: number; slots: Slot[]; lists: ListEntry[] }

// R7 design §3 test 16
export type StepChangesTyping = [
  Expect<Equal<ReturnType<Container<typeof User>['stepChanges']>, Changes | undefined>>,
  Expect<Equal<Parameters<Container<typeof User>['stepChanges']>, []>>,
  Expect<Equal<typeof isNode, (v: unknown) => boolean>>,
]

export const reading: Changes | undefined = c.stepChanges()
// @ts-expect-error it takes no argument
c.stepChanges(true)

export const handled: number | undefined = c.stepChanges()?.transactionId
// @ts-expect-error with no transaction open there is no reading: `undefined` must be handled
export const unhandled: number = c.stepChanges().transactionId

export const node: boolean = isNode(1)

// S1: not on an observable or a free container
export const members: boolean[] = ['stepChanges' in oc, 'stepChanges' in free, 'stepChanges' in owner]
// @ts-expect-error ObservableContainer has no stepChanges
oc.stepChanges()
// @ts-expect-error FreeContainer has no stepChanges
free.stepChanges()
// @ts-expect-error FreeOwner has no stepChanges
owner.stepChanges()
