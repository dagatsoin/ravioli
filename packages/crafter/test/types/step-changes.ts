/**
 * Type tests of `container.stepChanges()` and `isNode(v)` (docs/design/R7-STEP-CHANGES.md, section 1; test 16 of section 3).
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import {
  Container, FreeContainer, FreeOwner, isNode, List, ObservableContainer, StepChanges, StepKind, StepList, StepMap, StepSet,
  StepSlot,
} from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const free: FreeContainer<{ a: number }>
declare const owner: FreeOwner<{ a: number }>

// the interfaces of sections 6.1 and 7.1
type Kind = 'str' | 'num' | 'bool' | 'frozen' | 'opaque' | 'custom' | 'reference' | 'model' | 'date' | 'list' | 'map' | 'set'
interface Slot { node: object; key: string; before: unknown; kind: Kind; stateBefore?: unknown }
interface ListEntry { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
interface MapEntry { map: Map<string | number, unknown>; owner: object; key: string; entriesBefore: [string | number, unknown][] }
interface SetEntry { set: Set<unknown>; owner: object; key: string; valuesBefore: unknown[] }
interface Changes { transaction: object; slots: Slot[]; lists: ListEntry[]; maps: MapEntry[]; sets: SetEntry[] }

// R7 design §3 test 16, §6.4, §7.4
export type StepChangesTyping = [
  Expect<Equal<StepSlot, Slot>>,
  Expect<Equal<StepList, ListEntry>>,
  Expect<Equal<StepMap, MapEntry>>,
  Expect<Equal<StepSet, SetEntry>>,
  Expect<Equal<StepChanges, Changes>>,
  Expect<Equal<StepKind, Kind>>,
  Expect<Equal<StepSlot['kind'], StepKind>>,
  Expect<Equal<StepChanges['transaction'], object>>,
  Expect<Equal<ReturnType<Container<typeof User>['stepChanges']>, Changes | undefined>>,
  Expect<Equal<Parameters<Container<typeof User>['stepChanges']>, []>>,
  Expect<Equal<typeof isNode, (v: unknown) => boolean>>,
]

export const reading: Changes | undefined = c.stepChanges()
// @ts-expect-error it takes no argument
c.stepChanges(true)

export const handled: object | undefined = c.stepChanges()?.transaction
// @ts-expect-error `transaction` is no number
export const numbered: number | undefined = c.stepChanges()?.transaction
// @ts-expect-error the reading gives no number: `transactionId` is gone
export const gone: unknown = c.stepChanges()?.transactionId
// @ts-expect-error with no transaction open there is no reading: `undefined` must be handled
export const unhandled: object = c.stepChanges().transaction

export const node: boolean = isNode(1)

// `stateBefore` may be absent, `kind` may not
export const bare: StepSlot = { node: {}, key: 'a', before: 1, kind: 'str' }
// @ts-expect-error a kind is no number
export const numberKind: StepSlot = { node: {}, key: 'a', before: 1, kind: 1 }
// @ts-expect-error nor a word outside the union
export const otherKind: StepSlot = { node: {}, key: 'a', before: 1, kind: 'string' }
// @ts-expect-error a slot has a kind
export const kindless: StepSlot = { node: {}, key: 'a', before: 1 }

declare const mapEntry: StepMap
export const pairs: [string | number, unknown][] = mapEntry.entriesBefore
// @ts-expect-error a map entry has no lines
export const noLines: unknown = mapEntry.linesBefore

// S1: not on an observable or a free container
export const members: boolean[] = ['stepChanges' in oc, 'stepChanges' in free, 'stepChanges' in owner]
// @ts-expect-error ObservableContainer has no stepChanges
oc.stepChanges()
// @ts-expect-error FreeContainer has no stepChanges
free.stepChanges()
// @ts-expect-error FreeOwner has no stepChanges
owner.stepChanges()
