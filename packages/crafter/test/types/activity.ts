/**
 * Type test of `container.activity` (spec/API.md section 3, "Where the container is"; choice 70, lot C67c): the member
 * is the union of the four literals and is read-only. Checked by `tsc --noEmit -p test/types`. Every
 * `@ts-expect-error` has a positive control just above it. Red until the member exists.
 */
import { Container } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>

export const current: 'rest' | 'computed' | 'waking' | 'transaction' = c.activity
export const wide: string = c.activity
export const isRest: boolean = c.activity === 'rest'
// @ts-expect-error a literal outside the four does not compare
export const idle: boolean = c.activity === 'idle'
// @ts-expect-error activity is read-only
c.activity = 'rest'

export type ActivityTyping = [
  Expect<Equal<Container<typeof User>['activity'], 'rest' | 'computed' | 'waking' | 'transaction'>>,
]
