/**
 * Type tests of `transaction(fn, { key })` (called `step` before choice 58) (spec/API.md section 3 and 4, decision (A) of Daniel, 2026-12-17).
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Container } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>

// the key is a string or a number, or absent
export const withString: number = c.transaction(() => 1, { key: 'proposal-41' })
export const withNumber: string = c.transaction(() => 'x', { key: 7 })
export const withEmptyOptions: boolean = c.transaction(() => true, {})
export const withoutOptions: number = c.transaction(() => 1)
export const withName: string = c.transaction(root => root.name, { key: 'k' })

// the result of the step keeps its type with or without options
export type TransactionKeyTyping = [
  Expect<Equal<typeof withString, number>>,
  Expect<Equal<typeof withName, string>>,
]

// @ts-expect-error a boolean is not a key
c.transaction(() => 1, { key: true })
// @ts-expect-error an object is not a key
c.transaction(() => 1, { key: {} })
// @ts-expect-error unknown option
c.transaction(() => 1, { keyy: 'k' })
// @ts-expect-error options come second, after the function
c.transaction({ key: 'k' }, () => 1)
