/**
 * The refusal of a transaction (spec/API.md section 4, "Transactions and nesting", T3 to T6): a value, never an exception.
 * `refuse(reason)` only makes the value; a transaction is refused when its function returns it.
 */

export interface Refusal<T = unknown> {
  readonly reason: T
}

/** The mark of a refusal, shared by every copy of the package (T3). */
const MARK = Symbol.for('crafter.refusal')

class RefusalImpl<T> implements Refusal<T> {
  // no parameter property: the build of the package turns one into an `Object.defineProperty` (236 ns a refusal, 24 with a plain assignment)
  declare readonly reason: T
  constructor(reason: T) {
    ;(this as { reason: T }).reason = reason
  }
}
Object.defineProperty(RefusalImpl.prototype, MARK, { value: true })

/** A refusal with `reason` as it is (`undefined` when none), a new object at each call. It opens nothing, undoes nothing, throws nothing. */
export function refuse(): Refusal<undefined>
export function refuse<T>(reason: T): Refusal<T>
export function refuse(reason?: unknown): Refusal<unknown> {
  return new RefusalImpl(reason)
}

/** True for an object made by `refuse`, false for anything else. */
export function isRefusal(value: unknown): value is Refusal<unknown> {
  if (typeof value !== 'object' || value === null) return false
  try {
    return (value as any)[MARK] === true
  } catch {
    return false
  }
}
