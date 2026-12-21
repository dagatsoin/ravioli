/**
 * Type tests of `container.hasNetChange()` (spec/API.md section 3, "Net change of the open transaction, and atoms";
 * choice 66, lot C66a). Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just
 * above it. Not in this lot: the member on `ObservableContainer`.
 */
import { Container, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer

export type HasNetChangeTyping = [
  Expect<Equal<ReturnType<Container<typeof User>['hasNetChange']>, boolean>>,
  Expect<Equal<Parameters<Container<typeof User>['hasNetChange']>, []>>,
]

export const answer: boolean = c.hasNetChange()
export const inside: boolean = c.transaction(() => c.hasNetChange())
// @ts-expect-error it takes no argument
c.hasNetChange(true)
// @ts-expect-error the answer is a boolean, not a string
export const asString: string = c.hasNetChange()

// not on an observable() container in this lot
export const hasMember: boolean = 'hasNetChange' in oc
// @ts-expect-error ObservableContainer has no hasNetChange
oc.hasNetChange()
