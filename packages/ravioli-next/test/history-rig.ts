/**
 * The rig of the tests of time travel, lot 1 (spec/TIME-TRAVEL.md, "Lot 1: the tests to write"). It builds on `r5-rig.ts` and adds
 * nothing to the engine. No test compares a batch, a path of a patch or the state of a hydration of an instance whose history is on
 * with a literal (TL3): states are compared by `getSnapshot`, and a hydration with another hydration only.
 */
import { boardBase, boardInput, build, getSnapshot, thrown } from './r5-rig'
import type { Run } from './r5-rig'

/** A board with `history` set at `create`. */
export function hist(history: unknown, base: any = boardBase(), input: any = boardInput(), options: any = {}): Run {
  return build(base, input, { history, ...options })
}

/** `n` steps `setCount(1)` to `setCount(n)`; the snapshots before the first and after each one. */
export async function counts(f: any, n: number): Promise<any[]> {
  const snapshots: any[] = [getSnapshot(f.model)]
  for (let i = 1; i <= n; i++) {
    await f.actions.setCount(i)
    snapshots.push(getSnapshot(f.model))
  }
  return snapshots
}

/** The code of the error a call throws, or undefined. */
export const code = (call: () => unknown): string | undefined => thrown(call)?.code

export const sorted = (names: ReadonlyArray<string>): string[] => [...names].sort()

/** Runs `call`, expects that neither the model nor any number of the instance moved, and returns what the call threw. */
export function unmoved(f: any, call: () => unknown): any {
  const read = (): any => ({
    snapshot: getSnapshot(f.model), stepId: f.stepId, epoch: f.epoch, batchId: f.container.batchId,
    length: f.history.length, oldest: f.history.oldest, tip: f.history.tip, detached: f.detached,
  })
  const before = read()
  const error = thrown(call)
  expect(read()).toEqual(before)
  return error
}
