/**
 * Shared rig of the observable-*.test.ts files. Not a test file (no `.test.ts`).
 *
 * ASSUMED PUBLIC API (not written yet; to align with SPLIT-LOTS.md lots O3 / O4 when the code lands):
 *   observable, action, autorun, reaction, computed, untracked, keys     the names settled by Daniel (Q1, Q3, Q6)
 *   sharedContainer()                  the one container shared by every observable() (a Container, so it has
 *                                      subscribe / applyBatch / getSnapshot / getHydration / batchId)
 *   resetShared(options?)              throws the shared container away and makes a fresh one (SPLIT-LOTS.md O3: "tests
 *                                      must be able to reset it"); options: { origin?, inverse? }
 *   createObservableContainer(options) an independent container of the same kind (a replica source or target):
 *                                      options { origin?, hydration?, inverse? }
 * Everything else (idOf, getSnapshot, CrafterError) is the existing public API.
 *
 * Contract of spec/API.md section 5, "Observable objects without schema" (choice 57), which settles the above:
 *   - `rig.batches` also receives the batch of each creation: `observable()` outside an update is a step of its own,
 *     one `add` under the root, one batch and one batch number. So with `c` creations outside an update before an
 *     assertion, a length of `rig.batches` grows by `c`, `rig.batches[i]` becomes `rig.batches[i + c]` and a
 *     `batchId` grows by `c`.
 *   - `resetShared(options)` returns the new container; it takes `origin`, `hydration`, `inverse`, `alwaysEmit`,
 *     `onError` (the options of section 3 without `input`).
 *   - `createObservableContainer(options)` takes the same options and returns an `ObservableContainer`.
 */
import { createObservableContainer, resetShared, sharedContainer } from '../../src'

export interface SharedRig {
  c: any
  batches: any[]
}

/** A fresh shared container (origin "p", inverse patches on), with a subscriber that records every batch. */
export function freshShared(options: { origin?: string; inverse?: boolean } = {}): SharedRig {
  resetShared({ origin: 'p', inverse: true, ...options })
  const c: any = sharedContainer()
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, batches }
}

/** A replica of the shared container: an independent container hydrated from its current state. */
export function replicaOfShared(source: any, origin = 'r'): any {
  return createObservableContainer({ hydration: JSON.parse(JSON.stringify(source.getHydration())), origin })
}

export const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** The patch of a batch whose path ends with this key, or undefined. */
export const patchAtKey = (batch: any, key: string, op?: string): any =>
  batch.patches.find((p: any) => typeof p.path === 'string' && p.path.endsWith('/' + key) && (op === undefined || p.op === op))
