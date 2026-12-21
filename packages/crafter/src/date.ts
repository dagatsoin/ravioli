/**
 * `CrafterDate`: the immutable date of the `date` type (spec/API.md choice 56; section 5, "Date"). It is the first
 * `custom` type built into Crafter, and the only one that never changes once it has a time: a field holding one gets a
 * new object when its time changes (nothing is subscribed, `hydrate` is never called on a held date).
 */
import { CrafterError } from './schema'
import type { CustomObject } from './types'

/** The time kept for a number the way `Date` keeps it (whole milliseconds, `-0` is `0`, at most 8.64e15), else NaN. */
const clip = (n: number): number => new Date(n).getTime() + 0

const nativeGetTime = Date.prototype.getTime

/** A real native `Date`: an instance of `Date` that holds a time slot (a toStringTag, a look-alike or `Object.create(Date.prototype)` is none). */
const isNativeDate = (x: unknown): x is Date => {
  try {
    if (!(x instanceof Date)) return false
    nativeGetTime.call(x)
    return true
  } catch {
    return false
  }
}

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
  const t = typeof x === 'number' ? clip(x) : x instanceof CrafterDate ? x.getTime() : isNativeDate(x) ? nativeGetTime.call(x) : NaN
  if (t !== t) throw new CrafterError('INVALID_VALUE', 'a date needs a time: a finite number of milliseconds, a Date or a CrafterDate that has one')
  return t
}

/** The time of a `CrafterDate` or of a real native `Date` (read without running any method of the caller's object), else NaN; allocates nothing. */
export function timeOfEntry(x: unknown): number {
  try {
    return x instanceof CrafterDate ? x.getTime() : nativeGetTime.call(x)
  } catch {
    return NaN
  }
}

/** The `CrafterDate` of a value written to a date field (a native `Date` is copied), or null when it is none. */
export function dateOf(x: unknown): CrafterDate | null {
  if (x instanceof CrafterDate) return x.getTime() === x.getTime() ? x : null
  if (isNativeDate(x)) {
    const t = nativeGetTime.call(x)
    return t === t ? new CrafterDate(t) : null
  }
  return null
}

/**
 * The form of a date in a snapshot, a hydration, a patch and an entry: `{ $custom: DATE_FORM, state: <milliseconds> }`.
 * Provisional reading, awaiting Daniel's confirmation (plan, 2026-12-19): the date is written like any custom object
 * (a marker and a state). The form lives in this constant and in the pair `dateToForm` / `dateFromForm`, and nowhere
 * else: the writer (`leafWire`) and every reader of the marker go through them.
 */
export const DATE_FORM = 'Date'

/** The form of a date that has a time (what `leafWire` publishes). */
export function dateToForm(d: CrafterDate): { $custom: typeof DATE_FORM; state: number } {
  // Free-container exception under G1: the `d instanceof CrafterDate` guard exists because, when the kind of a key of a free
  // object changed from a list (or an object) to a date, the inverse emission reads the NEW layout's kind on the OLD value,
  // so it can meet a non-date here. That `replace` is dropped by `emitOpen`, its value is read by no one.
  return { $custom: DATE_FORM, state: d instanceof CrafterDate ? d.getTime() : NaN }
}

/** The `CrafterDate` of the form `{ $custom: DATE_FORM, state }`, or null when it is not that form with a time. */
export function dateFromForm(x: any): CrafterDate | null {
  if (x === null || typeof x !== 'object' || x.$custom !== DATE_FORM || typeof x.state !== 'number') return null
  const t = clip(x.state)
  return t === t && t === x.state ? new CrafterDate(t) : null
}
