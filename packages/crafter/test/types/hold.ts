/**
 * Type tests of `container.hold(fn, options?)`, `container.held` and `HeldStep` (spec/API.md section 3, "A held step";
 * choice 67, lot C67a). Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just
 * above it. Red until the members exist.
 */
import { Container, HeldStep, ObservableContainer, refuse, Refusal, TransactionOptions } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const flag: boolean

// hold<R>(fn, options?): R, as transaction
export const plain: number = c.hold(() => 5)
export const withRoot: string = c.hold(root => root.name)
export const keyed: number = c.hold(() => 1, { key: 'k' })
export const numberKeyed: number = c.hold(() => 1, { key: 1 })
export const emptyOptions: number = c.hold(() => 1, {})
export const maybe: number | Refusal<string> = c.hold(() => {
  if (flag) return refuse('no')
  return 5 as number
})
// @ts-expect-error the options are those of transaction: no other key
c.hold(() => 1, { other: true })
// @ts-expect-error the function is required
c.hold()
// @ts-expect-error a key is a string or a number
c.hold(() => 1, { key: true })

// held: HeldStep | undefined, read-only
export const current: HeldStep | undefined = c.held
// @ts-expect-error held is read-only
c.held = undefined

// HeldStep: exactly id, undoable, release, undo
declare const step: HeldStep
export const id: number = step.id
export const undoable: boolean = step.undoable
export const released: void = step.release()
export const undone: boolean = step.undo()
// @ts-expect-error id is read-only
step.id = 1
// @ts-expect-error undoable is read-only
step.undoable = true
// @ts-expect-error release takes no argument
step.release(1)
// @ts-expect-error undo takes no argument
step.undo(true)
// @ts-expect-error there is no other member
step.rollback()

export type HoldTyping = [
  Expect<Equal<keyof HeldStep, 'id' | 'undoable' | 'release' | 'undo'>>,
  Expect<Equal<HeldStep['id'], number>>,
  Expect<Equal<HeldStep['undoable'], boolean>>,
  Expect<Equal<HeldStep['release'], () => void>>,
  Expect<Equal<HeldStep['undo'], () => boolean>>,
  Expect<Equal<Container<typeof User>['held'], HeldStep | undefined>>,
  Expect<Equal<Parameters<Container<typeof User>['hold']>[1], TransactionOptions | undefined>>,
]

// not on an observable() container
export const hasHold: boolean = 'hold' in oc
export const hasHeld: boolean = 'held' in oc
// @ts-expect-error ObservableContainer has no hold
oc.hold(() => 1)
// @ts-expect-error ObservableContainer has no held
oc.held
