/**
 * The public names of the projections, in one place (spec/VIEWS.md, NM1): the entry function, the words of a chain, the
 * ids of the rows, the error codes and their sentences. No other file of `src` spells one.
 *
 * A view (VW3) is a frozen object that is a chain as the container adapter takes it (AD1: a join names its collection),
 * and carries beside it `source`, `context` and `shape`.
 */
import { CrafterError } from '@warfog/crafter'
import type { List } from '@warfog/crafter'
import { isOfModel } from './adapters/container'
import type { CollectionChain, CollectionLink } from './adapters/container'
import { ProjectionOutputError, rowId as pointerRowId, rowKey as pointerRowKey } from './adapters/representation'
import type { Fault, Stage, Terminal } from './core'
import { put } from './core/item'
import type { CopyRef, Item } from './item-types'

export type { CopyRef, Item, PlainCopy } from './item-types'

// ---- errors ---------------------------------------------------------------------------------------------------------

const ProjectionCode = Object.freeze({
  badChain: 'PROJECTION_BAD_CHAIN',
  badContext: 'PROJECTION_BAD_CONTEXT',
  badPlace: 'PROJECTION_BAD_PLACE',
  badSource: 'PROJECTION_BAD_SOURCE',
  badJoinKey: 'PROJECTION_BAD_JOIN_KEY',
  viewsChanged: 'PROJECTION_VIEWS_CHANGED',
  functionThrew: 'PROJECTION_FUNCTION_THREW',
  badRow: 'PROJECTION_BAD_ROW',
  badSortKey: 'PROJECTION_BAD_SORT_KEY',
  rowNotWritable: 'PROJECTION_ROW_NOT_WRITABLE',
  internal: 'PROJECTION_INTERNAL',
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
  place:
    'A view stands at a key of the root of the representation in this version: move it there, or write this list as a plain array.',
  source: 'A view reads a list or a Map of models of this instance: give that collection, or write this list as a plain array.',
  joinName:
    "`join` takes first the name of the joined object, an identifier such as 'prefab': the functions that follow read the object under that name.",
  joinTwice: 'Each `join` of a view has its own name: rename one of the two.',
  joinWithKey: 'A `join` and a key of `with` cannot have the same name: rename one of the two.',
  joinNotFunction:
    '`join` takes a function as its third argument, which gives the reference or the id of the object to find: give the function itself, not its result.',
  joinNotBy:
    '`join` takes a function as its fourth argument, which gives the text by which an object of the collection is found: give the function itself, or leave it out to find by id.',
  joinBy:
    'The fourth argument of a `join` returns a text for each object of the collection, or null for an object that is never found: return one of these.',
  joinSource: 'A `join` reads a list of models of this instance in this version: give that list, or write this list as a plain array.',
  joinKey:
    'The function of a `join` returns a reference of its item, the id of the object to find as a text, or null when there is nothing to find: return one of these.',
  changed: 'The views of an instance are fixed at its creation in this version: write this list as a plain array.',
  functionThrew:
    'A function of a view must not throw: make it handle every value it is given, and if it wrote into its item or into the value of `with`, return a new value instead (both are frozen).',
  badRow: '`map` returns a row for each item, never null or undefined: return a row, or leave the item out with a `where` before the `map`.',
  badSortKey: '`orderBy` sorts by a text or a number other than NaN: make the field or the function give one for every row.',
  rowNotWritable:
    'A row of a view holds text, finite numbers, booleans, null, dates, plain objects and lists of one kind: return only those from `map`, or add a `map` that does.',
  internal: 'This is not an error of your code: the views were built again; send this message to the maintainers.',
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
  if (isOfModel(value as object)) {
    // a `Map` and a `Set` of the model are no instances of `Map` and `Set`: told by their methods
    const { add, get, has } = value as { add?: unknown; get?: unknown; has?: unknown }
    if (typeof has === 'function' && typeof get === 'function') return 'a Map of the model'
    if (typeof has === 'function' && typeof add === 'function') return 'a Set of the model'
    return 'an object of the model'
  }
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

declare const SHOWN: unique symbol
/**
 * Types only (VW12): what a chain shows in the representation, its rows or a number. No object has this key at run time;
 * the owner of an instance maps a result through it.
 */
export interface ViewMark<Row, End extends 'rows' | 'number'> {
  readonly [SHOWN]: { readonly row: Row; readonly end: End }
}

/** A chain ended by an order: nothing follows it (DV5). */
export interface ViewSorted<Row> extends ViewMark<Row, 'rows'> {}
/** A chain ended by a count: nothing follows it (DV5). */
export interface ViewCount extends ViewMark<never, 'number'> {}

/** The words a chain takes before its end. */
export interface ViewList<Row, Context> extends ViewMark<Row, 'rows'> {
  where(fn: (row: Row, context: Context) => unknown): ViewList<Row, Context>
  map<R>(fn: (row: Row, context: Context) => R): ViewList<R, Context>
  orderBy(key: FieldName<Row> | ((row: Row) => SortValue), dir?: Direction): ViewSorted<Row>
  count(): ViewCount
}

/** TypeScript 4.9 has no `NoInfer`: keeps a position from taking part in the inference of `T`. */
type Uninferred<T> = [T][T extends any ? 0 : never]

/**
 * A chain that still takes a `join` (JN1): `view`, after `with`, after `join`. `Value` is what a `key` receives beside
 * its item, the value of `with`; `Context` is what `where` and `map` receive, the joined objects included (JN3).
 */
export interface ViewJoinable<Row, Value, Context> extends ViewList<Row, Context> {
  join<Name extends string, Target>(
    // a name typed `string` would make every member of the record a joined object (JN-T4)
    name: Name & (string extends Name ? never : unknown),
    collection: List<Target>,
    key: (row: Row, value: Value) => CopyRef<Uninferred<Target>> | string | null | undefined,
    // JK9: the text by which an object of the collection is found; absent, by its id
    by?: (target: Item<Target>) => string | null | undefined,
  ): ViewJoinable<
    Row,
    Value,
    (Context extends undefined ? unknown : Context) & { readonly [K in Name]: Item<Target> | undefined }
  >
}

/** `with` is first and once (VW2). */
export interface ViewStart<Row> extends ViewJoinable<Row, undefined, undefined> {
  with<Value extends object>(value: Value): ViewJoinable<Row, Readonly<Value>, Readonly<Value>>
}

/** What a view is at run time: internal names, read by the owner of an instance through `isChain` (VW3). */
export interface ViewChain extends CollectionChain {
  readonly source: unknown
  readonly context: unknown
  readonly shape: string
}

const chains = new WeakSet<object>()

/**
 * spec/VIEWS-ENTRY.md, VE7: every chain carries it, own and not enumerable. An owner that has not loaded the projections
 * (the main entry of ravioli-next) knows a chain by it, and spells the same key.
 */
const CHAIN_MARK = Symbol.for('@warfog/projections/chain')

export function isChain(value: unknown): value is ViewChain {
  return typeof value === 'object' && value !== null && chains.has(value)
}

/** The joins of a chain, in order; a chain with none has no list. */
type Links = readonly CollectionLink[] | undefined

/**
 * VW3: the words of the chain as data, written with the engine's kinds; `field` is 0 for a function, null for none. A
 * join is there by its name (JN8), in a list of its own when it has a `by` (JK8), neither by its functions nor by its
 * collection.
 */
function shapeOf(
  context: unknown,
  head: readonly Stage[],
  terminal: Terminal,
  field: string | 0 | null,
  links: Links,
): string {
  const words: unknown[] = [
    context !== undefined,
    head.map(stage => stage.kind),
    terminal.kind,
    field,
    terminal.kind === 'list' ? terminal.dir ?? null : null,
  ]
  if (links !== undefined) words.push(links.map(link => (link.by === undefined ? link.name : [link.name])))
  return JSON.stringify(words)
}

function make(
  source: unknown,
  context: unknown,
  head: readonly Stage[],
  links: Links,
  terminal: Terminal,
  field: string | 0 | null,
  words: object | undefined,
): any {
  const data: Record<string, unknown> = {
    head: Object.freeze(head.slice()),
    terminal: Object.freeze(terminal),
    source,
    context,
    shape: shapeOf(context, head, terminal, field, links),
    ...words,
  }
  if (links !== undefined) data.links = links
  Object.defineProperty(data, CHAIN_MARK, { value: true })
  const chain = Object.freeze(data)
  chains.add(chain)
  return chain
}

const end = (
  source: unknown,
  context: unknown,
  head: readonly Stage[],
  links: Links,
  terminal: Terminal,
  field: string | 0 | null = null,
): any => make(source, context, head, links, terminal, field, undefined)

const IDENTIFIER = /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u

/**
 * JN2, JN9: one function for every chain that takes a `join`, read from the chain it is called on. The collection is
 * judged by who runs the chain (VW8).
 */
function joinWord(this: ViewChain, name: unknown, collection: unknown, key: unknown, by?: unknown): any {
  const refuse = (given: string, sentence: string): never => {
    throw projectionError(ProjectionCode.badChain, `\`join\` was given ${given}.`, sentence)
  }
  if (typeof name !== 'string' || name === '__proto__' || !IDENTIFIER.test(name)) {
    const given = typeof name === 'string' ? `'${name}'` : kindOf(name)
    return refuse(`${given} as its name`, Sentence.joinName)
  }
  const { source, context, head, links } = this
  if (links !== undefined && links.some(link => link.name === name)) {
    return refuse(`the name \`${name}\` a second time`, Sentence.joinTwice)
  }
  if (context !== undefined && Object.prototype.hasOwnProperty.call(context, name)) {
    return refuse(`the name \`${name}\`, which is a key of \`with\``, Sentence.joinWithKey)
  }
  if (typeof key !== 'function') return refuse(`${kindOf(key)} as its third argument`, Sentence.joinNotFunction)
  if (by !== undefined && typeof by !== 'function') return refuse(`${kindOf(by)} as its fourth argument`, Sentence.joinNotBy)
  // any value: one that is no collection fails the run, not this call
  const three = { name, source: collection as object, key: key as CollectionLink['key'] }
  // JK8: with no `by`, the link of three members, with no `by` at all
  const link = Object.freeze(by === undefined ? three : { ...three, by: by as CollectionLink['by'] })
  return openChain(source, context, head, Object.freeze(links === undefined ? [link] : [...links, link]))
}

/** A chain that has no end yet: the list in source order. */
function openChain(source: unknown, context: unknown, head: readonly Stage[], links?: Links, first?: object): any {
  const stage = (word: 'where' | 'map', kind: Stage['kind'], fn: unknown): any => {
    if (typeof fn !== 'function') {
      throw projectionError(ProjectionCode.badChain, `\`${word}\` was given ${kindOf(fn)}.`, Sentence[word])
    }
    // frozen: the chains made from one base share its stages (VW1)
    return openChain(source, context, [...head, Object.freeze({ kind, fn: fn as Stage['fn'] })], links)
  }
  const later = (word: 'sum' | 'groupBy'): never => {
    throw projectionError(ProjectionCode.badChain, `\`${word}\` was called.`, Sentence[word])
  }
  const words: Record<string, unknown> = {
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
      return end(source, context, head, links, terminal, typeof key === 'string' ? key : 0)
    },
    count: () => end(source, context, head, links, { kind: 'count' }),
    sum: () => later('sum'),
    groupBy: () => later('groupBy'),
  }
  // JN1: a join stands before the first `where` or `map`
  if (head.length === 0) words.join = joinWord
  return make(source, context, head, links, { kind: 'list' }, null, words)
}

/** VW1: an inert value; the source is judged by who runs the chain (VW8). */
export function view<T extends object>(collection: List<T> | Map<any, T>): ViewStart<Item<T>> {
  return openChain(collection, undefined, [], undefined, {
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

// ---- the errors of a view in an instance (VW11, VW15) ---------------------------------------------------------------

/**
 * What the owner of an instance found, in neutral kinds: the codes and the sentences stay here (choice 104). `place` is
 * the key of the view at the root of the representation; `at` is the pointer of a chain that is below the root.
 */
export type ViewRefusal =
  | { readonly kind: 'place'; readonly at: string }
  /** `join` is the name of the join whose collection was refused; absent for the source of the view */
  | { readonly kind: 'source'; readonly place: string; readonly source: unknown; readonly join?: string }
  | { readonly kind: 'changed'; readonly place: string }
  | { readonly kind: 'fault'; readonly place: string; readonly chain: ViewChain; readonly fault: Fault }
  | { readonly kind: 'internal'; readonly error: unknown }

const messageOf = (error: unknown): string => {
  try {
    const message = (error as { message?: unknown } | null | undefined)?.message
    return typeof message === 'string' && message !== '' ? message : String(error)
  } catch {
    return 'an error that can not be read'
  }
}

/**
 * The word at fault with its position among the words of the chain (RP4): every `join` counts, `with` does not. The end
 * of a list is its order.
 */
function wordAt(chain: ViewChain, { stage, link }: Fault): string {
  if (stage === 'link') return `join[${link}]`
  const joins = chain.links === undefined ? 0 : chain.links.length
  if (typeof stage !== 'number') return `orderBy[${joins + chain.head.length}]`
  return `${chain.head[stage].kind === 'keep' ? 'where' : 'map'}[${joins + stage}]`
}

/** The field name of an `orderBy`, when a name was given: the fourth word of the shape (VW3). */
const sortField = (chain: ViewChain): string => {
  const field: unknown = JSON.parse(chain.shape)[3]
  return typeof field === 'string' ? ` by the field \`${field}\`` : ''
}

function faultError(place: string, chain: ViewChain, fault: Fault): CrafterError {
  const { kind, error } = fault
  const view = `The view at \`${place}\``
  // a fault of a `by` names no item of the view but the record it was given (JK7)
  const item =
    fault.target !== undefined
      ? `, for the object \`${fault.target}\``
      : fault.key === null ? '' : `, for the item \`${fault.key}\``
  if (kind === 'bad-link-by') {
    const given = kindOf((error as { given?: unknown }).given)
    const what = `${view}: \`${wordAt(chain, fault)}\` gave ${given}${item}.`
    return projectionError(ProjectionCode.badJoinKey, what, Sentence.joinBy)
  }
  if (kind === 'threw') {
    const made = projectionError(
      ProjectionCode.functionThrew,
      `${view}: \`${wordAt(chain, fault)}\` threw${item}: ${messageOf(error)}.`,
      Sentence.functionThrew,
    )
    Object.defineProperty(made, 'cause', { value: error, writable: true, configurable: true })
    return made
  }
  if (kind === 'bad-row') {
    const what = `${view}: \`${wordAt(chain, fault)}\` returned null or undefined${item}.`
    return projectionError(ProjectionCode.badRow, what, Sentence.badRow)
  }
  if (kind === 'bad-sort-key') {
    const what = `${view}: \`${wordAt(chain, fault)}\`${sortField(chain)} gave neither a text nor a number${item}.`
    return projectionError(ProjectionCode.badSortKey, what, Sentence.badSortKey)
  }
  if (kind === 'bad-link-key') {
    const what = `${view}: \`${wordAt(chain, fault)}\` gave what is neither a reference, a text, null nor undefined${item}.`
    return projectionError(ProjectionCode.badJoinKey, what, Sentence.joinKey)
  }
  if (error instanceof ProjectionOutputError && error.kind === 'unwritable') {
    const where = error.at === null || error.at === '' ? 'in the row itself' : `at \`${error.at}\``
    const row = error.key === null ? '' : ` of the item \`${error.key}\``
    const what = `${view}: the row${row} can not be written (${error.reason}) ${where}.`
    return projectionError(ProjectionCode.rowNotWritable, what, Sentence.rowNotWritable)
  }
  return internalError(error)
}

const internalError = (error: unknown): CrafterError => {
  const kind = (error as { kind?: unknown } | null | undefined)?.kind
  const what = `Internal error of the views${typeof kind === 'string' ? ` (${kind})` : ''}: ${messageOf(error)}.`
  return projectionError(ProjectionCode.internal, what, Sentence.internal)
}

export function viewError(refusal: ViewRefusal): CrafterError {
  switch (refusal.kind) {
    case 'place':
      return projectionError(ProjectionCode.badPlace, `A chain stands at \`${refusal.at}\`.`, Sentence.place)
    case 'source': {
      const { place, source, join } = refusal
      const as = join === undefined ? 'its source' : `the collection of its join \`${join}\``
      const what = `The view at \`${place}\` was given ${kindOf(source)} as ${as}.`
      return projectionError(ProjectionCode.badSource, what, join === undefined ? Sentence.source : Sentence.joinSource)
    }
    case 'changed': {
      const what = `The views of this run are not those of the creation, at \`${refusal.place}\`.`
      return projectionError(ProjectionCode.viewsChanged, what, Sentence.changed)
    }
    case 'fault':
      return faultError(refusal.place, refusal.chain, refusal.fault)
    default:
      return internalError(refusal.error)
  }
}
