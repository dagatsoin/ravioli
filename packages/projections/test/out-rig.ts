/**
 * The rig of the tests of the sink and the output (spec/VIEWS.md, part "Output", lot L3b): a real free container of
 * Crafter behind a counting owner, states and patches of the engine written by hand (OUT1, OUT2), and the ids of SK9
 * written here, apart from the adapter's.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { Batch, ReadonlyBatch } from '@warfog/crafter'
import { attachRepresentation, ProjectionOutputError } from '../src/adapters/representation'
import type { Output } from '../src/adapters/representation'
import { wireAt } from '../src/core'

/** A segment of RFC 6901. */
export const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')
/** SK9: the id of the row of `key` at `place`. */
export const rid = (place: string, key: string): string => place + '/' + esc(key)
/** SK1: the path of that row in a batch of the representation. */
export const rowPath = (place: string, key: string): string => place + '/' + esc(rid(place, key))

// ---- what the engine hands a sink (OUT1, OUT2) ----------------------------------------------------------------------

export const st = (...entries: Array<[string, unknown]>): { $list: Array<{ $id: string; value: unknown }> } =>
  ({ $list: entries.map(([$id, value]) => ({ $id, value })) })
export const add = (key: string, value: unknown, after: string | null): any => ({ op: 'add', path: '/' + esc(key), value, after })
export const rm = (key: string): any => ({ op: 'remove', path: '/' + esc(key) })
export const rep = (key: string, value: unknown): any => ({ op: 'replace', path: '/' + esc(key), value })
export const mv = (key: string, after: string | null): any => ({ op: 'move', from: '/' + esc(key), path: '/' + esc(key), after })
export const order = (...keys: string[]): any => ({ op: 'reorder', path: '', order: keys })
export const num = (value: number): any => ({ op: 'replace', path: '', value })

// ---- the owner -------------------------------------------------------------------------------------------------------

export interface Rig {
  /** the real owner of the representation: writes made here are behind the back of the output */
  owner: any
  c: any
  output: Output
  /** every batch the listeners of the container received */
  batches: ReadonlyBatch[]
  /** the calls the output made on its owner */
  counts: { hydrations: number; applyBatch: number; reconcile: number }
}

export function wrap(owner: any, options?: { origin?: string }): Rig {
  const c = owner.container
  const counts = { hydrations: 0, applyBatch: 0, reconcile: 0 }
  const surface: any = {
    container: {
      get batchId() { return c.batchId },
      get epoch() { return c.epoch },
      get root() { return c.root },
      getHydration() { counts.hydrations++; return c.getHydration() },
      untracked: (fn: () => unknown) => c.untracked(fn),
    },
    applyBatch(batch: Batch) { counts.applyBatch++; owner.applyBatch(batch) },
    reconcile(entry: any) { counts.reconcile++; owner.reconcile(entry) },
  }
  const output = attachRepresentation(surface, options)
  const batches: ReadonlyBatch[] = []
  c.subscribe((b: ReadonlyBatch) => { batches.push(b) })
  return { owner, c, output, batches, counts }
}

export const setup = (input: any = {}, options?: { origin?: string }): Rig =>
  wrap(createFreeContainer<any>({ input, origin: 'repr' }), options)

// ---- reading the representation --------------------------------------------------------------------------------------

const segments = (place: string): string[] => place.slice(1).split('/').map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'))

/** The node (or leaf) at a place, as a reader of the container reads it. */
export const nodeAt = (r: Rig, place: string): any => segments(place).reduce((n: any, k) => n[k], r.c.root)
/** The snapshot at a place. */
export const snapAt = (r: Rig, place: string): any => segments(place).reduce((n: any, k) => n[k], r.c.getSnapshot())
export const rowNode = (r: Rig, place: string, key: string): any => nodeAt(r, place).getById(rid(place, key))
/** The ids of the items of the list at a place, in order. */
export const idsAt = (r: Rig, place: string): string[] =>
  (wireAt(r.c.getHydration().state, place) as any).$list.map((e: any) => e.$id)
export const ids = (place: string, ...keys: string[]): string[] => keys.map(k => rid(place, k))

/** A replica fed by `subscribe` from now on; `check` compares the two hydrations (RC25). */
export function replicaOf(r: Rig): { check(): void } {
  const replica = createFreeContainer<any>({ hydration: r.c.getHydration() })
  r.c.subscribe((b: ReadonlyBatch) => { replica.applyBatch(b) })
  return { check: () => expect(replica.container.getHydration()).toEqual(r.c.getHydration()) }
}

/** An autorun of the container, counted. */
export function watch(r: Rig, fn: () => unknown): { readonly runs: number; readonly last: unknown } {
  let runs = 0
  let last: unknown
  r.c.autorun(() => { runs++; last = fn() })
  return { get runs() { return runs }, get last() { return last } }
}

// ---- errors ----------------------------------------------------------------------------------------------------------

/** What `run` throws, itself; `undefined` when it throws nothing. */
export const thrownBy = (run: () => unknown): any => {
  try {
    run()
  } catch (e) {
    return e
  }
  return undefined
}

/** What `run` throws, which must be a `ProjectionOutputError`. */
export const outputError = (run: () => unknown): ProjectionOutputError => {
  const e = thrownBy(run)
  expect(e).toBeInstanceOf(ProjectionOutputError)
  return e as ProjectionOutputError
}
