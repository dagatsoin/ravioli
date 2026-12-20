/**
 * Type tests of `transaction(fn, options?)`, `refuse` and `isRefusal` (spec/API.md section 4, "Transactions and nesting";
 * choice 58). Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Container, isRefusal, ObservableContainer, refuse, Refusal, update } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const flag: boolean

// the result is what the function returns
export const plain = c.transaction(() => 5)
export const withRoot = c.transaction(root => root.name)

// a branch that returns a refusal widens the result. With two return types TypeScript keeps the literal `5` of the
// other branch (`5 | Refusal<string>`), as for any function with several returns; the test types the branch as a
// number, the signature `transaction<R>(fn): R` is unchanged.
export const maybe = c.transaction(() => {
  if (flag) return refuse('no')
  return 5 as number
})

// `refuse()` and `refuse(reason)`
export const empty = refuse()
export const withCode = refuse({ code: 'X' })
export const codeText: string = withCode.reason.code

// the key of the transaction: a string or a finite number
export const keyed: number = c.transaction(() => 1, { key: 'k' })
export const numberKeyed: number = c.transaction(() => 1, { key: 1 })
export const emptyOptions: number = c.transaction(() => 1, {})

// an update (the former `action`, renamed by Daniel, 2026-12-20) is a transaction
export const refusing = update(() => refuse('x'))
export const nestedOnObservable: number = oc.transaction(() => 5, { key: 'k' })

declare const either: number | Refusal<string>
if (isRefusal(either)) {
  const narrowed: Refusal<string> = either
  type Narrowed = Expect<Equal<typeof either, Refusal<string>>>
  void narrowed
} else {
  const other: number = either
  type Other = Expect<Equal<typeof either, number>>
  void other
}

export type TransactionTyping = [
  Expect<Equal<typeof plain, number>>,
  Expect<Equal<typeof withRoot, string>>,
  Expect<Equal<typeof maybe, number | Refusal<string>>>,
  Expect<Equal<typeof empty, Refusal<undefined>>>,
  Expect<Equal<typeof codeText, string>>,
  Expect<Equal<typeof refusing, () => Refusal<string>>>,
  Expect<Equal<typeof nestedOnObservable, number>>,
]

// @ts-expect-error a boolean is not a key
c.transaction(() => 1, { key: true })
// @ts-expect-error `step` is gone: no alias (D12)
c.step(() => 1)
// @ts-expect-error `isRefusal` takes one value
isRefusal()
// @ts-expect-error the reason of a refusal is read-only
withCode.reason = { code: 'Y' }
// @ts-expect-error unknown option
c.transaction(() => 1, { keyy: 'k' })
