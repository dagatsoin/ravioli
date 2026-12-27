/**
 * The views of an instance (spec/VIEWS.md, lot V1b, minimum version VW15): the chains a transformation returns at keys of
 * the root of its result. Their set is that of the creation; each chain of the run flushes them and lands their rows with
 * the rest of the result in one write of the representation (VW9, VW10). The projections are imported by their two entries
 * only, and every error is made by their maker (choice 104).
 */
import { Container, CrafterError, FreeOwner, isNode, pathOf } from '@warfog/crafter'
import { attachContainer, attachRepresentation, isChain, viewError } from '@warfog/projections/owner'
import type { ContainerFeed, Output, PlaceSink, ViewChain } from '@warfog/projections/owner'

/** A chain found at a key of the root of a result, its source judged (VW8). */
export interface Judged {
  readonly key: string
  readonly chain: ViewChain
  readonly path: string
  /** the paths of the joined collections, in the order of the joins; absent for a chain with no join */
  readonly linked?: readonly string[]
}

type Projection = ReturnType<ContainerFeed['define']>

/** A view of the instance, fixed at its creation: what it is (its place, its source, its shape) and what keeps it. */
interface View {
  readonly key: string
  readonly path: string
  readonly linked?: readonly string[]
  readonly chain: ViewChain
  readonly sink: PlaceSink
  readonly projection: Projection
}

/** What the queued write of a landing that waits throws: Crafter undoes it and hands it to the owner's `onError` (DV25). */
export const LAND: object = Object.freeze({ landingWaits: true })
const throwLand = (): never => { throw LAND }

export const segment = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1')
const unsegment = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~')

const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * VW1: the chains at the keys of the root; `undefined` when there is none. One test per key (VW13).
 * Runs at every step of an instance with no view, and allocates nothing there: no `Object.keys`, which makes an array.
 */
export function rootChains(result: unknown): Array<[string, ViewChain]> | undefined {
  if (!isPlain(result)) return undefined
  let found: Array<[string, ViewChain]> | undefined
  for (const key in result) {
    // the own keys only, as `Object.keys` gives them
    if (!Object.prototype.hasOwnProperty.call(result, key)) continue
    const value = result[key]
    if (isChain(value)) (found ?? (found = [])).push([key, value])
  }
  return found
}

/** The pointer of the first chain met at or below `value`, or `undefined`. */
function chainAt(value: unknown, at: string, seen: Set<object>): string | undefined {
  if (isChain(value)) return at
  if (value === null || typeof value !== 'object' || seen.has(value)) return undefined
  seen.add(value)
  let entries: Iterable<[unknown, unknown]>
  if (Array.isArray(value)) entries = value.entries()
  else if (value instanceof Map || value instanceof Set) entries = value.entries()
  else if (isPlain(value)) entries = Object.entries(value)
  else return undefined
  for (const [key, below] of Array.from(entries)) {
    const found = chainAt(below, `${at}/${segment(String(key))}`, seen)
    if (found !== undefined) return found
  }
  return undefined
}

/**
 * VW1: the refusal of a chain below the root of `result`, or `undefined` when there is none. Asked only when the landing
 * refused the result: a result that lands is never walked.
 */
export function belowRoot(result: unknown): CrafterError | undefined {
  if (!isPlain(result)) return undefined
  const seen = new Set<object>()
  for (const key of Object.keys(result)) {
    const value = result[key]
    if (isChain(value)) continue
    const at = chainAt(value, `/${segment(key)}`, seen)
    if (at !== undefined) return viewError({ kind: 'place', at })
  }
  return undefined
}

/** The result without the chains of its root: what the representation's container is made from (VW9). */
export function withoutChains(result: unknown, judged: ReadonlyArray<Judged>): Record<string, unknown> {
  const out = { ...(result as Record<string, unknown>) }
  for (const { key } of judged) delete out[key]
  return out
}

/**
 * The path of a source, when it is a list or a `Map` of models that stands in the model of this instance (VW8);
 * `undefined` for anything else. A path alone names no instance: the node found there must be the source itself.
 * The collection of a join is a `list` alone (JN16).
 */
function sourcePath(root: unknown, source: unknown, listOnly = false): string | undefined {
  if (!isNode(source)) return undefined
  let path: string | undefined
  try { path = pathOf(source) } catch { return undefined } // a collection that is dead
  if (path === undefined || path === '') return undefined
  let node: any = root
  for (const s of path.slice(1).split('/')) {
    if (node === null || typeof node !== 'object') return undefined
    const key = unsegment(s)
    if (typeof node.getById === 'function') node = node.getById(key)
    else if (typeof node.get === 'function') node = node.get(key) ?? node.get(Number(key))
    else node = node[key]
  }
  if (node !== source) return undefined
  const c = source as any
  let first: unknown
  if (typeof c.getById === 'function') first = c.at(0)
  else if (!listOnly && typeof c.get === 'function') first = c.values().next().value
  else return undefined // a `Set`, or a model instance
  // the items of an empty collection can not be told apart: a later run judges them again
  if (first === undefined) return path
  if (!isNode(first)) return undefined
  return pathOf(first)?.startsWith(path + '/') === true ? path : undefined
}

/** VW9, step 2: the sources of all the chains, before anything is matched, defined or disposed. */
export function judge(root: unknown, chains: ReadonlyArray<[string, ViewChain]>): Judged[] {
  return chains.map(([key, chain]) => {
    const path = sourcePath(root, chain.source)
    if (path === undefined) throw viewError({ kind: 'source', place: key, source: chain.source })
    if (chain.links === undefined) return { key, chain, path }
    const linked = chain.links.map(({ name, source }) => {
      const at = sourcePath(root, source, true)
      if (at === undefined) throw viewError({ kind: 'source', place: key, source, join: name })
      return at
    })
    return { key, chain, path, linked }
  })
}

export class Views {
  private readonly views = new Map<string, View>()
  private readonly feed: ContainerFeed
  private readonly output: Output
  /** The result of the last flush that has not landed yet (DV25). */
  private waiting: Record<string, unknown> | undefined
  /** A write of the owner is queued: it lands what waits once the wake phase of the representation is over. */
  private queued = false

  constructor(
    private readonly model: Container<any>,
    private readonly owner: FreeOwner<any>,
    judged: ReadonlyArray<Judged>,
    /** DS3: the date of a flush */
    private readonly date: () => unknown,
  ) {
    this.output = attachRepresentation(owner)
    const feed = attachContainer(model)
    this.feed = feed
    model.subscribe(batch => feed.feed(batch))
    for (const { key, chain, path, linked } of judged) {
      const sink = this.output.sink(`/${segment(key)}`)
      const projection = feed.define(chain.source as object, chain, sink, chain.context, key)
      this.views.set(key, { key, path, linked, chain, sink, projection })
    }
  }

  /** V8, DV23: the first build of every view and its landing. What fails is thrown: `create` throws. */
  create(result: unknown): void {
    const errors: unknown[] = []
    this.flush(errors)
    this.hold(result as Record<string, unknown>)
    this.land(errors)
    if (errors.length > 0) throw errors[0]
  }

  /**
   * VW9: the chains of a run are judged and matched, the context of each view is given, the views are flushed, and the
   * result lands with their rows. What fails is thrown, or pushed to `errors` when the landing is made all the same.
   * `bound`: the transformation that ran is bound to a control state.
   */
  show(result: unknown, bound: boolean, errors: unknown[]): void {
    // VW15: the representation given back lacks every view, and the container would take it as nothing to write
    if (result === this.owner.container.root) throw viewError({ kind: 'changed', place: this.views.keys().next().value! })
    // a result that is not a plain object is invalid: the container says so, as it does with no view
    if (!isPlain(result)) return this.owner.reconcile(result)
    const chains = rootChains(result)
    const judged = chains === undefined ? [] : judge(this.model.root, chains)
    this.match(judged, bound)
    for (const { key, chain } of judged) this.views.get(key)!.projection.setContext(chain.context)
    this.flush(errors)
    this.hold(result)
    this.land(errors)
  }

  /** VW15: the set of the creation, at the same keys, with the same sources and shapes. */
  private match(judged: ReadonlyArray<Judged>, bound: boolean): void {
    const changed = (place: string): never => { throw viewError({ kind: 'changed', place }) }
    if (bound && judged.length > 0) changed(judged[0].key)
    for (const { key, path, linked, chain } of judged) {
      const view = this.views.get(key)
      if (view === undefined || view.path !== path || view.chain.shape !== chain.shape) changed(key)
      // one shape, so as many joins on both sides: their collections are left to compare (JN8)
      else if (linked !== undefined && linked.some((at, i) => at !== view.linked![i])) changed(key)
    }
    if (judged.length === this.views.size) return
    const given = new Set(judged.map(j => j.key))
    changed(Array.from(this.views.keys()).find(key => !given.has(key))!)
  }

  /** VW11: a view that faults is a failure of the run, and nothing of it lands; an internal error is always told (DV31). */
  private flush(errors: unknown[]): void {
    const { faults } = this.feed.flush(this.date())
    const internal = faults.find(f => f.internal)
    if (internal !== undefined) errors.push(viewError({ kind: 'internal', error: internal.error }))
    const fault = faults.find(f => !f.internal)
    if (fault === undefined) return
    this.waiting = undefined // what waited would land rows of this run
    const view = Array.from(this.views.values()).find(v => v.projection === fault.projection)!
    throw viewError({ kind: 'fault', place: view.key, chain: view.chain, fault })
  }

  /** A copy of the result, read now: every function of the app has run before the landing starts (DV20). */
  private hold(result: Record<string, unknown>): void {
    const values: Record<string, unknown> = {}
    for (const key of Object.keys(result)) values[key] = this.views.has(key) ? undefined : result[key]
    this.waiting = values
  }

  /** The queued write ran: the representation does not wake any more. */
  landQueued(errors: unknown[]): void {
    this.queued = false
    this.land(errors)
  }

  /** DV25: a landing is asked for only while the representation's container does not wake. */
  private land(errors: unknown[]): void {
    const values = this.waiting
    if (values === undefined) return
    if (this.owner.container.activity === 'waking') {
      if (this.queued) return
      this.queued = true
      this.owner.writeStep([], throwLand)
      return
    }
    this.waiting = undefined
    this.commit(values, errors)
  }

  /** VW10, DV21, DV26: one write of the representation, the rows and the rest of the result. */
  private commit(values: Record<string, unknown>, errors: unknown[]): void {
    const entry = (): unknown => {
      for (const view of Array.from(this.views.values())) values[view.key] = view.sink.carried()
      return values
    }
    try {
      this.output.commitWith(entry)
    } catch (error) {
      const lost = error as { name?: unknown; kind?: unknown } | null | undefined
      if (lost?.name !== 'ProjectionOutputError') throw belowRoot(values) ?? error
      // never the developer's (DV31): the output forgot what it had written, the views are built again from the model
      if (lost.kind !== 'commit') {
        this.feed.reset()
        throw viewError({ kind: 'internal', error })
      }
      // a patch did not apply (DV26): the part of the transformation alone, then the views again from the model
      errors.push(viewError({ kind: 'internal', error }))
      this.output.commitWith(entry)
      this.feed.reset()
      this.flush(errors)
      this.output.commitWith(entry)
    }
  }
}
