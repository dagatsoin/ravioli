/**
 * Type tests of `custom` by `subscribe` (spec/API.md section 5, third decision of Daniel, 2026-12-17).
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 * `hydrate(state)` and `subscribe(listener) => unsubscribe` are both required; `onChange` is not part of the contract.
 */
import { custom, InputOf, model, SnapshotOf, str } from '../../src'
import { Equal, Expect } from './helpers'

class Good {
  n = 0
  hydrate(state: { n: number }): void { this.n = state.n }
  subscribe(listener: (state: { n: number }) => void): () => void {
    void listener
    return () => {}
  }
}

// control: a class with both methods is a valid custom class, the state is inferred from `hydrate`
export const okGood = custom('Good', Good)
const M = model('M', { g: okGood })
export type GoodInput = InputOf<typeof M>['g']
export type GoodSnapshot = SnapshotOf<typeof M>['g']
export type CustomTyping = [
  Expect<Equal<GoodInput, { $custom: 'Good'; state: { n: number } }>>,
  Expect<Equal<GoodSnapshot, { $custom: 'Good'; state: { n: number } }>>,
]

/** `subscribe` missing. */
class NoSubscribe {
  hydrate(_state: { n: number }): void {}
}
// @ts-expect-error `subscribe` is required
export const badNoSubscribe = custom('NoSubscribe', NoSubscribe)

/** `hydrate` missing. */
class NoHydrate {
  subscribe(_listener: (state: { n: number }) => void): () => void { return () => {} }
}
// @ts-expect-error `hydrate` is required
export const badNoHydrate = custom('NoHydrate', NoHydrate)

/** The old contract: an assignable `onChange` and `hydrate`, no `subscribe`. */
class Legacy {
  onChange: ((state: { n: number }) => void) | undefined = undefined
  hydrate(_state: { n: number }): void {}
}
// @ts-expect-error `onChange` no longer replaces `subscribe`
export const badLegacy = custom('Legacy', Legacy)

/** `subscribe` that does not return an unsubscribe function. */
class VoidSubscribe {
  hydrate(_state: { n: number }): void {}
  subscribe(_listener: (state: { n: number }) => void): void {}
}
// @ts-expect-error `subscribe` must return the unsubscribe function
export const badVoidSubscribe = custom('VoidSubscribe', VoidSubscribe)

/** The listener takes a state of another type than `hydrate`. */
class Mismatch {
  hydrate(_state: { n: number }): void {}
  subscribe(_listener: (state: { s: string }) => void): () => void { return () => {} }
}
// @ts-expect-error the state of `subscribe` and of `hydrate` must agree
export const badMismatch = custom('Mismatch', Mismatch)

/** A third-party class has neither method: it goes through a wrapper. */
class ThirdParty {
  amount = '0'
}
// @ts-expect-error a bare third-party class is not a custom class
export const badThirdParty = custom('ThirdParty', ThirdParty)

// control: its wrapper is
class ThirdPartyBox {
  inner = new ThirdParty()
  hydrate(state: { amount: string }): void { this.inner.amount = state.amount }
  subscribe(_listener: (state: { amount: string }) => void): () => void { return () => {} }
}
export const okWrapper = custom('ThirdParty', ThirdPartyBox)

// the Input needs the state, as before
export const okInput: GoodInput = { $custom: 'Good', state: { n: 1 } }
// @ts-expect-error the state is required
export const badInput: GoodInput = { $custom: 'Good' }

void str
