/**
 * Type test of `activity` on `FreeContainer` (spec/API.md section 3, "Where the container is"; asked by DV25 of the views
 * contract): the type of `Container['activity']`, read-only. Checked by `tsc --noEmit -p test/types`. Every
 * `@ts-expect-error` has a positive control just above it. Red until the member exists.
 */
import { Container, createFreeContainer, FreeContainer } from '../../src'
import { Equal, Expect } from './helpers'

declare const f: FreeContainer<{ a: number }>

export const current: Container<any>['activity'] = f.activity
export const isRest: boolean = f.activity === 'rest'
// @ts-expect-error a literal outside the four does not compare
export const idle: boolean = f.activity === 'idle'
// @ts-expect-error activity is read-only
f.activity = 'rest'

export const fromOwner: Container<any>['activity'] = createFreeContainer<{ a: number }>().container.activity

export type FreeActivityTyping = [
  Expect<Equal<FreeContainer<{ a: number }>['activity'], Container<any>['activity']>>,
]
