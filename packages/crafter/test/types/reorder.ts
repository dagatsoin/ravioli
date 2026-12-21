/**
 * Type tests of `reverse()` and `sort(compare)` (spec/API.md section 5, lot T2). Checked by `tsc --noEmit`.
 * Every `@ts-expect-error` has a positive control of the same shape just above it, so that the file cannot go
 * green because the core module is missing.
 */
import { List } from '../../src'
import { Equal, Expect } from './helpers'
import { A, U } from './schema'

declare const u: U
declare const strings: List<string>
declare const nums: List<number>
declare const addrs: List<A>

// ---- signatures --------------------------------------------------------------------------------------
export type ReorderSignatures = [
  Expect<Equal<ReturnType<List<string>['reverse']>, void>>,
  Expect<Equal<ReturnType<List<A>['reverse']>, void>>,
  Expect<Equal<Parameters<List<string>['reverse']>, []>>,
  Expect<Equal<ReturnType<List<string>['sort']>, void>>,
  Expect<Equal<ReturnType<List<A>['sort']>, void>>,
  Expect<Equal<Parameters<List<string>['sort']>, [compare: (a: string, b: string) => number]>>,
  Expect<Equal<Parameters<List<number>['sort']>, [compare: (a: number, b: number) => number]>>,
  Expect<Equal<Parameters<List<A>['sort']>, [compare: (a: A, b: A) => number]>>,
]

// ---- on the lists of a model ---------------------------------------------------------------------------
u.tags.reverse() // control
u.addrs.reverse() // control
strings.reverse() // control
export const reverseReturnsVoid: void = u.tags.reverse() // control

u.tags.sort((a, b) => a.localeCompare(b)) // control
u.addrs.sort((a, b) => a.street.localeCompare(b.street)) // control
nums.sort((a, b) => a - b) // control

// the comparator parameters are the element type
addrs.sort((a, b) => (a.zip ?? '').length - (b.zip ?? '').length) // control
// @ts-expect-error `a` is a string in a list of strings, not a number
strings.sort((a, b) => a - b)
// @ts-expect-error `street` does not exist on a string
strings.sort((a, b) => a.street.length - b.street.length)
// @ts-expect-error `street` does not exist on a number
nums.sort((a, b) => a.street.length - b.street.length)

// ---- the comparator is mandatory ------------------------------------------------------------------------
// @ts-expect-error sort() without a comparator (no default ordering)
u.tags.sort()
// @ts-expect-error sort() without a comparator, list of models
u.addrs.sort()
// @ts-expect-error `undefined` is not a comparator
strings.sort(undefined)
// @ts-expect-error a comparator returns a number, not a boolean
strings.sort((a, b) => a < b)
// @ts-expect-error a comparator returns a number, not a string
strings.sort((a, b) => a)
// @ts-expect-error reverse() takes no argument
u.tags.reverse(true)

// ---- absent on Map and Set (native collections) ----------------------------------------------------------
u.scores.get('k') // control: a Map member
u.flags.has('k') // control: a Set member
// @ts-expect-error a Map has no reverse
u.scores.reverse()
// @ts-expect-error a Map has no sort
u.scores.sort((a: number, b: number) => a - b)
// @ts-expect-error a map of models has no reverse
u.byName.reverse()
// @ts-expect-error a map of models has no sort
u.byName.sort((a: A, b: A) => 0)
// @ts-expect-error a Set has no reverse
u.flags.reverse()
// @ts-expect-error a Set has no sort
u.flags.sort((a: string, b: string) => 0)
// @ts-expect-error a Set of numbers has no reverse
u.levels.reverse()
// @ts-expect-error a Set of numbers has no sort
u.levels.sort((a: number, b: number) => a - b)
