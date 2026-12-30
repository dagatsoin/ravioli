/**
 * PLUGIN, NOT THE CORE. The rig of the tests of lot 4 that K1 does not keep in the core (spec/K1-OPEN-HISTORY.md, j)): what
 * `test/history-rig.ts` had of lot 4 and lost. Nothing in this folder is run by jest (no `.test.ts` file): the members these
 * tests read (`predicts`, `pending`, `provisional`, `confirm`, `history.confirmed`, `history.compareTo`) are the plugin's,
 * whose contract is to decide them.
 */
import { copy, still } from '../history-rig'
import { boardBase, boardInput, build, onModel } from '../r5-rig'
import type { Run } from '../r5-rig'

/** A board that predicts (TL30). */
export function pred(options: any = {}, base: any = boardBase(), input: any = boardInput()): Run {
  return build(base, input, { history: true, checkProposals: true, predicts: true, ...options })
}

/** A board of the same input that does not predict: the node that plays the authority. */
export function twin(options: any = {}, base: any = boardBase(), input: any = boardInput()): Run {
  return build(base, input, { history: true, checkProposals: true, ...options })
}

/** A JSON copy of `f.pending`. */
export const pendingOf = (f: any): any => copy(f.pending)

/** `still`, and besides `history.confirmed`, `provisional` and `pending` (by identity), and no reader placed on them ran. */
export function quiet(run: Run, call: () => unknown): any {
  const f: any = run.f
  const read = (): any => ({ confirmed: f.history?.confirmed, provisional: f.provisional })
  const before = read()
  const pending = f.pending
  const reader = onModel(f, () => { void f.history?.confirmed; void f.provisional; void f.pending })
  const error = still(run, call)
  expect(read()).toEqual(before)
  expect(f.pending === pending).toBe(true)
  expect(reader.runs()).toBe(1)
  reader.stop()
  return error
}
