/**
 * `CrafterDate`: the immutable date of the `date` type (spec/API.md choice 56; section 5, "Date"). It is the first
 * `custom` type built into Crafter, and the only one that never changes once it has a time: a field holding one gets a
 * new object when its time changes (nothing is subscribed, `hydrate` is never called on a held date).
 */
import { CrafterError } from './schema'
import type { CustomObject } from './types'

/** The time kept for a number the way `Date` keeps it (whole milliseconds, `-0` is `0`, at most 8.64e15), else NaN. */
const clip = (n: number): number => new Date(n).getTime() + 0

const isNativeDate = (x: unknown): x is Date => Object.prototype.toString.call(x) === '[object Date]'

export class CrafterDate implements CustomObject<number> {
  #t: number

  /** A number, a `Date` or a `CrafterDate` (a copy of its time); no argument: no time yet, it waits for `hydrate`. */
  constructor(time?: number | Date | CrafterDate) {
    this.#t = arguments.length === 0 ? NaN : timeOf(time)
    Object.freeze(this)
  }

  /** Milliseconds since the epoch (NaN while the date has no time). */
  getTime(): number {
    return this.#t
  }

  valueOf(): number {
    return this.#t
  }

  toISOString(): string {
    return new Date(this.#t).toISOString()
  }

  toJSON(): string | null {
    return new Date(this.#t).toJSON()
  }

  /** A new native `Date` at each call: changing it changes nothing here. */
  toDate(): Date {
    return new Date(this.#t)
  }

  /** Gives its time to a date that has none, once. */
  hydrate(state: number): void {
    if (this.#t === this.#t) throw new CrafterError('INVALID_VALUE', 'a CrafterDate that has a time never changes')
    this.#t = timeOf(state)
  }

  /** A date never signals. */
  subscribe(_listener: (state: number) => void): () => void {
    return () => {}
  }
}

/** The time of a number, a native `Date` or a `CrafterDate`; `INVALID_VALUE` for anything else or for no time. */
function timeOf(x: unknown): number {
  const t = typeof x === 'number' ? clip(x) : x instanceof CrafterDate ? x.getTime() : isNativeDate(x) ? x.getTime() : NaN
  if (t !== t) throw new CrafterError('INVALID_VALUE', 'a date needs a time: a finite number of milliseconds, a Date or a CrafterDate that has one')
  return t
}

/** The `CrafterDate` of a value written to a date field (a native `Date` is copied), or null when it is none. */
export function dateOf(x: unknown): CrafterDate | null {
  if (x instanceof CrafterDate) return x.getTime() === x.getTime() ? x : null
  if (isNativeDate(x)) {
    const t = x.getTime()
    return t === t ? new CrafterDate(t) : null
  }
  return null
}

/** The `CrafterDate` of the marker `{ $custom: 'Date', state }`, or null when it is not a marker with a time. */
export function dateOfMarker(x: any): CrafterDate | null {
  if (x === null || typeof x !== 'object' || x.$custom !== 'Date' || typeof x.state !== 'number') return null
  const t = clip(x.state)
  return t === t && t === x.state ? new CrafterDate(t) : null
}
