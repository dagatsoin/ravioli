/**
 * The rig of the tests of time travel, lot 1 (spec/TIME-TRAVEL.md, "Lot 1: the tests to write"). It builds on `r5-rig.ts` and adds
 * nothing to the engine. No test compares a batch, a path of a patch or the state of a hydration of an instance whose history is on
 * with a literal (TL3): states are compared by `getSnapshot`, and a hydration with another hydration only.
 */
import { Board, boardBase, boardInput, build, crafterContainer, getSnapshot, thrown } from './r5-rig'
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

// ---- lot 2 ----------------------------------------------------------------------------------------------------------------
/**
 * A Crafter container made from a copy of the hydration of `f`, with the origin `'m'`, fed by every batch of `f.container`
 * (a copy too). `errors` is what `applyBatch` threw, `batches` what it was given. The one place that lot 3 changes (the schema
 * becomes `factory.historySchema`). Cast to `any`: `forkFrom` is not in Crafter's types yet.
 */
export function mirrorOf(f: any, schema: any = Board): { mirror: any; errors: any[]; batches: any[] } {
  const mirror: any = (crafterContainer as any)(schema, { hydration: copy(f.container.getHydration()), origin: 'm' })
  const errors: any[] = []
  const batches: any[] = []
  f.container.subscribe((b: any) => {
    batches.push(b)
    try { mirror.applyBatch(copy(b)) } catch (e) { errors.push(e) }
  })
  return { mirror, errors, batches }
}

/** A JSON copy: what travels on a wire. */
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** The mirror has applied everything and stands on the state and the pair of `f`. */
export function same(f: any, m: { mirror: any; errors: any[] }): void {
  expect(m.errors).toEqual([])
  expect(m.mirror.getSnapshot()).toEqual(f.container.getSnapshot())
  expect([m.mirror.epoch, m.mirror.batchId, m.mirror.forkFrom]).toEqual([f.container.epoch, f.container.batchId, f.container.forkFrom])
}

/** The pair of a container: `[epoch, batchId]`. */
export const pair = (c: any): [number, number] => [c.epoch, c.batchId]

/** `unmoved`, and besides the container's epoch and `forkFrom`, the journal and the very `lastProposal`. */
export function still(run: Run, call: () => unknown): any {
  const f: any = run.f
  const read = (): any => ({ epoch: f.container.epoch, forkFrom: f.container.forkFrom, lines: run.journal.length })
  const before = read()
  const last = f.lastProposal
  const error = unmoved(f, call)
  expect(read()).toEqual(before)
  expect(f.lastProposal === last).toBe(true)
  return error
}
