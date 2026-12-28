/**
 * Time travel, lot 3 (spec/TIME-TRAVEL.md, TL3, TL4, TL26, TL27, TL37, TL38): the stamp, the root model of an instance whose
 * history is on, and the one read Ravioli makes of an id. An instance whose history is off uses nothing of this file.
 */
import { AnyType, DeepReadonly, frozen, model, ModelType, Type } from '@warfog/crafter'

/** Who made the step (TL3): an action, a reaction, or a landing; `null` at creation. */
type From = 'action' | 'reaction' | 'fork' | null

/** What the state of an instance whose history is on says of the step it is on (TL3). */
export type Stamp = {
  readonly step: number
  readonly origin: string | null
  readonly n: number | null
  readonly from: From
  readonly on: { readonly epoch: number; readonly step: number } | null
}

/** The root model Ravioli declares around the user's schema (TL3, TL26). */
export type HistorySchema<M extends AnyType> =
  ModelType<'HistoryRoot', { model: M; stamp: Type<DeepReadonly<Stamp>, Stamp, Stamp, true> }>

const AT_CREATION: Stamp = { step: 0, origin: null, n: null, from: null, on: null }

const roots = new WeakMap<object, unknown>()

/**
 * One root model per user schema (TL26). A schema that is not a model is given back as it is, so that Crafter refuses it
 * with `SCHEMA_ERROR` as with the history off.
 */
export function historyRoot<M extends AnyType>(schema: M): HistorySchema<M> {
  if ((schema as any)?.$identified !== true) return schema as any
  let root = roots.get(schema)
  if (root === undefined) {
    roots.set(schema, root = model('HistoryRoot', { model: schema, stamp: frozen<Stamp>(AT_CREATION) }))
  }
  return root as HistorySchema<M>
}

/** A plain object: what a wire carries, and what Crafter takes as an entry. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** Crafter's escape of the origin and of the key in an id (API.md, "Ids"). */
const escapeId = (text: string): string => text.replace(/[\\:]/g, '\\$&')

/** What follows `<origin>:<origin>#` in the id of a step: the number, a reserved end perhaps (TL38), the rank. */
const AFTER_KEY = /^(\d+)(?:\.[^#:\\]*)?:\d+$/

/**
 * TL4: the highest proposal number that an `$id` of `data` names for `origin`, 0 when none. It reads the plain objects and
 * the arrays only (an instance is already counted).
 */
export function highestNamed(data: unknown, origin: string): number {
  const escaped = escapeId(origin)
  const prefix = `${escaped}:${escaped}#`
  let highest = 0
  // a stack, not a recursion; `seen` guards against a cycle under a key Crafter does not read
  const todo: unknown[] = [data]
  const seen = new Set<unknown>()
  while (todo.length > 0) {
    const value = todo.pop()
    if (seen.has(value) || !(Array.isArray(value) || isPlainObject(value))) continue
    seen.add(value)
    const id = (value as any).$id
    if (typeof id === 'string' && id.startsWith(prefix)) {
      const found = AFTER_KEY.exec(id.slice(prefix.length))
      const n = found === null ? 0 : Number(found[1])
      if (n > highest && Number.isSafeInteger(n)) highest = n
    }
    for (const key of Object.keys(value as object)) {
      const child = (value as any)[key]
      if (child !== null && typeof child === 'object') todo.push(child)
    }
  }
  return highest
}
