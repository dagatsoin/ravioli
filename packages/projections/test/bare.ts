/**
 * The rig of a bare core for the tests of lot L2b3 (spec/VIEWS.md section 19): hand-written wires and batches, the
 * recording sink of `rig.ts`, and the few reads the test files share.
 */
import { createEngine, ProjectionInternalError } from '../src/core'
import type { Chain, Engine, EngineOptions, Fault, FlushReport, Patch, Projection } from '../src/core'
import { contentDiff, contentIdentityDiff, recSink, thrown } from './rig'
import type { RecSink } from './rig'

export const unit = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, name: `n-${id}`, score: 1, group: 'g', on: true, ...over })
export const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })
/** a, b, c, with scores 10, 20, 30 and groups x, y, x */
export const abc = (): any => listWire(unit('a', { score: 10, group: 'x' }), unit('b', { score: 20, group: 'y' }), unit('c', { score: 30, group: 'x' }))

export const add = (path: string, value: unknown, after: string | null = null): Patch => ({ op: 'add', path, value, after })
export const remove = (path: string): Patch => ({ op: 'remove', path })
export const replace = (path: string, value: unknown): Patch => ({ op: 'replace', path, value })
export const move = (from: string, path: string, after?: string | null): Patch =>
  after === undefined ? { op: 'move', from, path } : { op: 'move', from, path, after }
export const reorder = (path: string, order: string[]): Patch => ({ op: 'reorder', path, order })
export const feed = (e: Engine, ...patches: Patch[]): void => e.feed({ patches })

export interface Bare { e: Engine; faults: Fault[] }
export function bare(options: EngineOptions = {}): Bare {
  const faults: Fault[] = []
  const e = createEngine({ ...options, onFault: f => { faults.push(f); options.onFault?.(f) } })
  return { e, faults }
}

export interface BareDefined { view: Projection; sink: RecSink }
export function on(e: Engine, path: string, ch: Chain, context?: unknown, name?: string): BareDefined {
  const sink = recSink()
  return { view: e.define(path, ch, sink, context, name), sink }
}

export const reportOf = (rep: FlushReport, v: Projection): any => rep.projections.find(p => p.projection === v)

/** The kind of the `ProjectionInternalError` that `fn` throws; `undefined` when it throws nothing. */
export const kindOf = (fn: () => unknown): string | undefined => {
  const e = thrown(fn)
  return e instanceof ProjectionInternalError ? e.kind : e === undefined ? undefined : `other:${String(e)}`
}

/** The sink holds what the projection holds (rows by identity) and what the recomputation says (RC5). */
export function expectBare(e: Engine, d: BareDefined): void {
  expect(d.sink.errors).toEqual([])
  expect(d.view.state).toBe('live')
  expect(contentIdentityDiff(d.sink.content(), d.view.content())).toBeNull()
  expect(contentDiff(d.view.content(), e.recompute(d.view))).toBeNull()
}
