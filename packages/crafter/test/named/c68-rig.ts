/**
 * Shared helpers of the tests of choice 68 (root-reconcile, free-container, free-keys, free-ids, free-batches). Not a test
 * file. Public API only, through `any`, so that the suites compile before `container.reconcile` and `createFreeContainer`
 * exist: the free container is reached through `free()`.
 *
 * Each case that reads a batch runs in four modes (choice 68, "Tests to write"): `none` (no listener, no alwaysEmit: nothing
 * is built, the number advances), `listener` (one listener), `always` (`alwaysEmit`, no listener: `lastBatch`), `inverse`
 * (a listener and `inverse: true`).
 */
import * as crafter from '../../src'
import { CrafterError } from '../../src'

export type Mode = 'none' | 'listener' | 'always' | 'inverse'
export const MODES: Mode[] = ['none', 'listener', 'always', 'inverse']

export const modeOptions = (mode: Mode): { inverse: boolean; alwaysEmit: boolean } => ({
  inverse: mode === 'inverse',
  alwaysEmit: mode === 'always',
})

/** Subscribes a recorder when the mode has a listener; returns what it received. */
export function listen(c: any, mode: Mode): any[] {
  const got: any[] = []
  if (mode === 'listener' || mode === 'inverse') c.subscribe((b: any) => { got.push(b) })
  return got
}

/** The last batch, as a listener got it or as `lastBatch` keeps it (`undefined` in mode `none`). */
export const lastOf = (c: any, got: any[]): any => (got.length > 0 ? got[got.length - 1] : c.lastBatch)

/** Reads the last batch in every mode: nothing is built in `none`; the patches (and the inverse in `inverse`) otherwise. */
export function expectLast(mode: Mode, c: any, got: any[], patches: any[], inverse?: any[]): void {
  const b = lastOf(c, got)
  if (mode === 'none') {
    expect(b).toBeUndefined()
    return
  }
  expect(b.patches).toEqual(patches)
  if (mode === 'inverse' && inverse !== undefined) expect(b.inverse).toEqual(inverse)
}

/** The last batch, or `undefined` in mode `none` (the caller guards what it reads). */
export const batchOf = (c: any, got: any[]): any => lastOf(c, got)

export const watch = (c: any, read: () => void): { runs: number } => {
  const w = { runs: 0 }
  c.autorun(() => { w.runs++; read() })
  return w
}

export const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

export const wireOf = (c: any): any => copyOf(c.getHydration().state)

export function thrownBy(fn: () => unknown): any {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

export function expectCode(fn: () => unknown, code: string): any {
  const e = thrownBy(fn)
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe(code)
  return e
}

/** The ops of a batch. */
export const opsOf = (batch: any): string[] => batch.patches.map((p: any) => p.op)

/** The free container API, read through `any`: it does not exist before lot C68b. */
export const free = (): any => {
  const f = (crafter as any).createFreeContainer
  if (typeof f !== 'function') throw new Error('createFreeContainer is not exported (lot C68b)')
  return f
}
/** `createFreeContainer(options)`: the owner. */
export const makeFree = (options?: any): any => free()(options)
