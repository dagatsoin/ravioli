/**
 * The rig of the tests of time travel, lot 1 (spec/TIME-TRAVEL.md, "Lot 1: the tests to write"). It builds on `r5-rig.ts` and adds
 * nothing to the engine. No test compares a batch, a path of a patch or the state of a hydration of an instance whose history is on
 * with a literal (TL3): states are compared by `getSnapshot`, and a hydration with another hydration only. Lot 3 (the stamp):
 * the tests of `history-stamp`, `history-mirror` and `history-view-stamp` also pin a stamp by value and the path `/stamp`.
 */
import { batchesOf, Board, boardBase, boardInput, build, crafterContainer, getSnapshot, thrown } from './r5-rig'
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
/** Lot 3: the root model of a board whose history is on (`factory.historySchema`, TL26), read once. */
export const TimedBoard: any = boardBase().historySchema

/**
 * A Crafter container made from a copy of the hydration of `f`, with the origin `'m'`, fed by every batch of `f.container`
 * (a copy too). `errors` is what `applyBatch` threw, `batches` what it was given. Its schema is `TimedBoard` when the history of
 * `f` is on, `Board` when it is off (lot 3, TL26); `timed` says which, for `modelOf`. Cast to `any`: `forkFrom` is not in
 * Crafter's types yet.
 */
export function mirrorOf(
  f: any, schema: any = f.history !== undefined ? TimedBoard : Board,
): { mirror: any; errors: any[]; batches: any[]; timed: boolean } {
  const mirror: any = (crafterContainer as any)(schema, { hydration: copy(f.container.getHydration()), origin: 'm' })
  const errors: any[] = []
  const batches: any[] = []
  f.container.subscribe((b: any) => {
    batches.push(b)
    try { mirror.applyBatch(copy(b)) } catch (e) { errors.push(e) }
  })
  return { mirror, errors, batches, timed: f.history !== undefined }
}

/** The snapshot of the model a mirror holds (lot 3, TL25). */
export const modelOf = (m: { mirror: any; timed: boolean }): any => (m.timed ? m.mirror.getSnapshot().model : m.mirror.getSnapshot())

// ---- lot 3 ------------------------------------------------------------------------------------------------------------------
/** A JSON copy of the stamp in the state of the hydration of `f` (TL3, TL25). */
export const stampOf = (f: any): any => copy(f.container.getHydration().state.stamp)

/** The one `replace` of `/stamp` among a list of patches (TL3); returns its value. */
function onlyReplaceOfStamp(patches: any[]): any {
  const found = patches.filter(p => p.path === '/stamp')
  expect(found).toHaveLength(1)
  expect(found[0].op).toBe('replace')
  return copy(found[0].value)
}

/** The value of the one `/stamp` patch of a batch. */
export const stampIn = (batch: any): any => onlyReplaceOfStamp(batch.patches)
/** The value of the one `/stamp` patch of the inverse of a batch: the stamp of before. */
export const stampBefore = (batch: any): any => onlyReplaceOfStamp(batch.inverse)

/** The batch holds the `/stamp` patch and no other. */
export function onlyStamp(batch: any): any {
  expect(batch.patches).toHaveLength(1)
  return stampIn(batch)
}

/** TL25: a path of the model, `/stamp` and Crafter's limbo apart. */
export const isModelPath = (path: string): boolean => path.startsWith('/model/') || path.startsWith('/$limbo/')

/** A JSON copy: what travels on a wire. */
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** The mirror has applied everything and stands on the state and the pair of `f` (lot 3: a hydration with a hydration). */
export function same(f: any, m: { mirror: any; errors: any[] }): void {
  expect(m.errors).toEqual([])
  expect(m.mirror.getHydration().state).toEqual(f.container.getHydration().state)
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

// ---- K1: the open history (spec/K1-OPEN-HISTORY.md, j)) ----------------------------------------------------------------------
/** A board with an open history. */
export function open(options: any = {}, base: any = boardBase(), input: any = boardInput()): Run {
  return build(base, input, { history: { open: true }, ...options })
}

/** A board of the same input whose history is not open: the node that makes the batches. */
export function twin(options: any = {}, base: any = boardBase(), input: any = boardInput()): Run {
  return build(base, input, { history: true, ...options })
}

/** A board whose history keeps the calls and is not open. */
export function keeps(options: any = {}, base: any = boardBase(), input: any = boardInput()): Run {
  return build(base, input, { history: { calls: true }, ...options })
}

/**
 * An observer of the model of `f`: at each run, `[stepId, history.tip, detached, the snapshot of the model]`. The first entry
 * is the state at the call of `sees`.
 */
export function sees(f: any): { seen: any[][]; stop(): void } {
  const seen: any[][] = []
  const stop = f.container.autorun(() => { seen.push([f.stepId, f.history.tip, f.detached, getSnapshot(f.model)]) })
  return { seen, stop }
}

/** Runs `call` on the instance `t`, expects exactly one batch more, and returns it as the subscriber was given it. */
export async function stepOf(t: any, call: (t: any) => unknown): Promise<any> {
  const kept = batchesOf(t.container)
  await call(t)
  expect(kept).toHaveLength(1)
  return kept[0]
}
