/**
 * The public names of the projections, in one place (spec/VIEWS.md, NM1): the entry function, the words of a chain, the
 * ids of the rows, the error codes and their sentences. No other file of `src` spells one.
 *
 * A view (VW3) is a frozen object that is a `Chain` of section 3, and carries beside it `source`, `context` and `shape`.
 */
import { CrafterError } from '@warfog/crafter'
import type { List } from '@warfog/crafter'
import { isOfModel } from './adapters/container'
import { rowId as pointerRowId, rowKey as pointerRowKey } from './adapters/representation'
import type { Chain, Stage, Terminal } from './core'
import { put } from './core/item'
import type { Item } from './item-types'

export type { CopyRef, Item, PlainCopy } from './item-types'

// ---- errors ---------------------------------------------------------------------------------------------------------

const ProjectionCode = Object.freeze({
  badChain: 'PROJECTION_BAD_CHAIN',
  badContext: 'PROJECTION_BAD_CONTEXT',
})

/** VW15: what each message ends with, word for word. */
const notFunction = (word: string): string => `\`${word}\` takes a function: give the function itself, not its result.`
const Sentence = Object.freeze({
  where: notFunction('where'),
  map: notFunction('map'),
  orderByKey: '`orderBy` takes the name of a field of the row, or a function of the row: give one of the two.',
  direction: "The direction of `orderBy` is 'asc' or 'desc': give one of the two, or none for 'asc'.",
  sum: '`sum` is not in this version: compute the total in the transformation and return it as a plain value.',
  groupBy: '`groupBy` is not in this version: compute the groups in the transformation and return them as a plain array.',
  context: '`with` takes a plain object whose values are plain data: give the fields you need, not the object itself.',
})

/** The one maker of an error a developer sees: `CrafterError` types its codes as Crafter's own, these are others. */
function projectionError(code: string, given: string, sentence: string): CrafterError {
  return new CrafterError(code as never, `${given} ${sentence}`)
}

const kindOf = (value: unknown): string => {
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') return 'a text'
  if (typeof value !== 'object') return 'a ' + typeof value
  if (isOfModel(value as object)) return 'an object of the model'
  if (value instanceof Date) return 'a Date'
  if (value instanceof Map) return 'a Map'
  if (value instanceof Set) return 'a Set'
  const proto = Object.getPrototypeOf(value)
  if (proto === Array.prototype) return 'an array'
  return proto === Object.prototype || proto === null ? 'an object' : 'an instance of a class'
}

// ---- the value of `with` (VW2) --------------------------------------------------------------------------------------

/** `at` is the JSON Pointer of the key at fault in the value of `with`; '' is that value. */
const refuseContext = (given: string, at: string): never => {
  const what = at === '' ? given : `a value that holds ${given} at \`${at}\``
  throw projectionError(ProjectionCode.badContext, `\`with\` was given ${what}.`, Sentence.context)
}

/** A frozen copy of plain data, without the keys given as `undefined`; anything else is refused. */
function plainData(value: unknown, above: Set<object>, at: string): unknown {
  if (value === null) return value
  switch (typeof value) {
    case 'string':
    case 'number':
    case 'boolean':
      return value
    case 'object':
      break
    default:
      return refuseContext(kindOf(value), at)
  }
  const o = value as Record<string, unknown>
  if (above.has(o)) return refuseContext('an object that holds itself', at)
  const proto = Object.getPrototypeOf(o)
  // a model instance or collection has a prototype of its own; an instance of a subclass of Array is a class instance too
  const plain = Array.isArray(o) ? proto === Array.prototype : proto === Object.prototype || proto === null
  if (!plain) return refuseContext(kindOf(o), at)
  above.add(o)
  let copy: unknown
  if (Array.isArray(o)) copy = Array.from(o, (x, i) => plainData(x, above, pointerRowId(at, String(i))))
  else {
    const out: Record<string, unknown> = Object.create(proto)
    for (const k of Object.keys(o)) {
      const x = o[k]
      if (x !== undefined) put(out, k, plainData(x, above, pointerRowId(at, k)))
    }
    copy = out
  }
  above.delete(o)
  return Object.freeze(copy)
}

function contextOf(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return refuseContext(kindOf(value), '')
  return plainData(value, new Set(), '')
}

// ---- the chain (VW2, VW3) -------------------------------------------------------------------------------------------

export type Direction = 'asc' | 'desc'
type SortValue = number | string
type FieldName<Row> = [Row] extends [object] ? keyof Row & string : never

/** A chain ended by an order: nothing follows it (DV5). */
export interface ViewSorted<Row> {}
/** A chain ended by a count: nothing follows it (DV5). */
export interface ViewCount {}

/** The words a chain takes before its end. */
export interface ViewList<Row, Context> {
  where(fn: (row: Row, context: Context) => unknown): ViewList<Row, Context>
  map<R>(fn: (row: Row, context: Context) => R): ViewList<R, Context>
  orderBy(key: FieldName<Row> | ((row: Row) => SortValue), dir?: Direction): ViewSorted<Row>
  count(): ViewCount
}

/** `with` is first and once (VW2). */
export interface ViewStart<Row> extends ViewList<Row, undefined> {
  with<Value extends object>(value: Value): ViewList<Row, Readonly<Value>>
}

/** What a view is at run time: internal names, read by the owner of an instance through `isChain` (VW3). */
export interface ViewChain extends Chain {
  readonly source: unknown
  readonly context: unknown
  readonly shape: string
}

const chains = new WeakSet<object>()

export function isChain(value: unknown): value is ViewChain {
  return typeof value === 'object' && value !== null && chains.has(value)
}

/** VW3: the words of the chain as data, written with the engine's kinds; `field` is 0 for a function, null for none. */
const shapeOf = (context: unknown, head: readonly Stage[], terminal: Terminal, field: string | 0 | null): string =>
  JSON.stringify([
    context !== undefined,
    head.map(stage => stage.kind),
    terminal.kind,
    field,
    terminal.kind === 'list' ? terminal.dir ?? null : null,
  ])

function make(
  source: unknown,
  context: unknown,
  head: readonly Stage[],
  terminal: Terminal,
  field: string | 0 | null,
  words: object,
): any {
  const chain = Object.freeze({
    head: Object.freeze(head.slice()),
    terminal: Object.freeze(terminal),
    source,
    context,
    shape: shapeOf(context, head, terminal, field),
    ...words,
  })
  chains.add(chain)
  return chain
}

const end = (source: unknown, context: unknown, head: readonly Stage[], terminal: Terminal, field: string | 0 | null = null): any =>
  make(source, context, head, terminal, field, {})

/** A chain that has no end yet: the list in source order. */
function openChain(source: unknown, context: unknown, head: readonly Stage[], first: object = {}): any {
  const stage = (word: 'where' | 'map', kind: Stage['kind'], fn: unknown): any => {
    if (typeof fn !== 'function') {
      throw projectionError(ProjectionCode.badChain, `\`${word}\` was given ${kindOf(fn)}.`, Sentence[word])
    }
    // frozen: the chains made from one base share its stages (VW1)
    return openChain(source, context, [...head, Object.freeze({ kind, fn: fn as Stage['fn'] })])
  }
  const later = (word: 'sum' | 'groupBy'): never => {
    throw projectionError(ProjectionCode.badChain, `\`${word}\` was called.`, Sentence[word])
  }
  return make(source, context, head, { kind: 'list' }, null, {
    ...first,
    where: (fn: unknown) => stage('where', 'keep', fn),
    map: (fn: unknown) => stage('map', 'shape', fn),
    orderBy(key: unknown, dir?: unknown) {
      if (typeof key !== 'function' && typeof key !== 'string') {
        throw projectionError(ProjectionCode.badChain, `\`orderBy\` was given ${kindOf(key)}.`, Sentence.orderByKey)
      }
      if (dir !== undefined && dir !== 'asc' && dir !== 'desc') {
        const given = typeof dir === 'string' ? `'${dir}'` : kindOf(dir)
        throw projectionError(ProjectionCode.badChain, `\`orderBy\` was given ${given} as its direction.`, Sentence.direction)
      }
      const sortKey =
        typeof key === 'function' ? (key as (row: unknown) => SortValue) : (row: any): SortValue => row[key]
      const terminal: Terminal = { kind: 'list', sortKey, dir: dir === 'desc' ? -1 : 1 }
      return end(source, context, head, terminal, typeof key === 'string' ? key : 0)
    },
    count: () => end(source, context, head, { kind: 'count' }),
    sum: () => later('sum'),
    groupBy: () => later('groupBy'),
  })
}

/** VW1: an inert value; the source is judged by who runs the chain (VW8). */
export function view<T extends object>(collection: List<T> | Map<any, T>): ViewStart<Item<T>> {
  return openChain(collection, undefined, [], {
    with: (value: unknown) => openChain(collection, contextOf(value), []),
  })
}

// ---- the ids of the rows (DV16, SK9) --------------------------------------------------------------------------------

/** The pointer of a key of the root: its name as one escaped segment. */
const placePointer = (place: string): string => pointerRowId('', place)

export function rowId(place: string, id: string): string {
  return pointerRowId(placePointer(place), id)
}

export function rowKey(place: string, id: string): string | undefined {
  return pointerRowKey(placePointer(place), id)
}
