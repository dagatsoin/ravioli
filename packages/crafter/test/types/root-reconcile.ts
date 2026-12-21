/**
 * Type test 23 of choice 68 (lot C68a; RC10): `reconcile(entry: InputOf<M> | SnapshotOf<M>): void` on `Container<M>`; an
 * Input, a user snapshot and `getHydration().state` (typed `any`) compile; a wrong key and no argument do not; it is not a
 * member of `ObservableContainer`. Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control
 * above it. Red until the member exists.
 */
import { Container, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { I, S, User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const input: I
declare const snapshot: S

// the result is void
export const returned: void = c.reconcile(input)
// an Input, a user snapshot, the snapshot of the container itself, a wire form (any)
c.reconcile(input)
c.reconcile(snapshot)
c.reconcile(c.getSnapshot())
c.reconcile(c.getHydration().state)
// a wrong key and a wrong value of a known key do not compile
// @ts-expect-error a key that the model lacks
c.reconcile({ ...input, nope: 1 })
// @ts-expect-error a field of the wrong type
c.reconcile({ ...input, name: 5 })
// @ts-expect-error a required field is missing (neither an Input nor a snapshot)
c.reconcile({ name: 'x' })
// @ts-expect-error the entry is required
c.reconcile()
// @ts-expect-error one entry only
c.reconcile(input, input)
// @ts-expect-error a primitive is not an entry
c.reconcile(5)

export type ReconcileTyping = [
  Expect<Equal<ReturnType<Container<typeof User>['reconcile']>, void>>,
  Expect<Equal<Parameters<Container<typeof User>['reconcile']>[0], I | S>>,
]

// not a member of an observable() container
export const hasReconcile: boolean = 'reconcile' in oc
// @ts-expect-error ObservableContainer has no reconcile
oc.reconcile(input)
