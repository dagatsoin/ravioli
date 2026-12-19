/**
 * Type tests of `date` and `CrafterDate` (spec/API.md choice 56, section 2 and section 5 "Date"). Red until `src`
 * exports them. Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { CrafterDate, CustomObject, date, InputOf, Instance, model, nullable, reference, set, SnapshotOf, str } from '../../src'
import { Equal, Expect } from './helpers'

const Ev = model('Ev', { name: str, due: date, end: nullable(date) })

type Marker = { $custom: 'Date'; state: number }

// ---- the three forms ---------------------------------------------------------------------------------------------
export type DateTyping = [
  Expect<Equal<Instance<typeof Ev>['due'], CrafterDate>>,
  Expect<Equal<Instance<typeof Ev>['end'], CrafterDate | null>>,
  Expect<Equal<SnapshotOf<typeof Ev>['due'], Marker>>,
  Expect<Equal<SnapshotOf<typeof Ev>['end'], Marker | null>>,
  Expect<Equal<InputOf<typeof Ev>['due'], Date | CrafterDate | Marker>>,
]

// ---- the input takes a Date, a CrafterDate and the marker ----------------------------------------------------------
export const inDate: InputOf<typeof Ev> = { name: 'e', due: new Date(0) } // control
export const inCrafterDate: InputOf<typeof Ev> = { name: 'e', due: new CrafterDate(0) }
export const inMarker: InputOf<typeof Ev> = { name: 'e', due: { $custom: 'Date', state: 0 } }
export const inNullable: InputOf<typeof Ev> = { name: 'e', due: new Date(0), end: new Date(1) }
export const inNull: InputOf<typeof Ev> = { name: 'e', due: new Date(0), end: null }
// @ts-expect-error the key of a date field that is not nullable is required
export const inMissing: InputOf<typeof Ev> = { name: 'e' }
// @ts-expect-error a string is not a date
export const inString: InputOf<typeof Ev> = { name: 'e', due: '2026-01-01' }
// @ts-expect-error a number is not a date
export const inNumber: InputOf<typeof Ev> = { name: 'e', due: 0 }
// @ts-expect-error the state of the marker is the time, a number
export const inBadMarker: InputOf<typeof Ev> = { name: 'e', due: { $custom: 'Date', state: '0' } }

// ---- CrafterDate is a CustomObject<number> ----------------------------------------------------------------------------
export const asCustom: CustomObject<number> = new CrafterDate(0)
export const fromNothing = new CrafterDate() // control
export const fromNumber = new CrafterDate(0)
export const fromDate = new CrafterDate(new Date(0))
export const fromCrafterDate = new CrafterDate(fromNumber)
// @ts-expect-error a string is not a time
export const fromString = new CrafterDate('x')

// ---- a date is not a primitive and not an identified type ------------------------------------------------------------------
export const okSet = set(str) // control
// @ts-expect-error a set holds primitives, a date is not one
export const badSet = set(date)

const Person = model('Person', { name: str })
export const okRef = reference(Person) // control
// @ts-expect-error a reference targets a model, a date is not one
export const badRef = reference(date)

// ---- no setter ---------------------------------------------------------------------------------------------------------
declare const d: CrafterDate
export const time: number = d.getTime() // control
// @ts-expect-error a CrafterDate has no setTime
d.setTime(0)
