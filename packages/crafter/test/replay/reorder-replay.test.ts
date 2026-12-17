/**
 * Random replay with `reverse()` and `sort(compare)` switched on (generator option `reorder`, off in replay.test.ts).
 * Same checks as the main replay (batches replay, inverses undo, refused steps leave no trace, autoruns obey), plus the
 * postconditions of the two new operations (same instances in the expected order, stable sort).
 * Batches may carry `reorder` patches (choice 52): the strict applier of `tools/applier.ts` replays them, the replica
 * applies them with `applyBatch`, and the executor checks that they are well formed and counts them (a run of 100 seeds
 * or more must have seen some). Red where the core does not emit or apply `reorder`.
 *
 * Environment (same names as replay.test.ts):
 *   CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { caseSize, shrinkCase } from './tools/shrink'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 200)
const STEPS = num('CRAFTER_STEPS', 50)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

describe('random replay with reverse and sort', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it('the generator draws both operations when the option is on, and never when it is off', () => {
    const kinds = (reorder: boolean): Set<string> => {
      const found = new Set<string>()
      const visit = (ops: any[]): void => ops.forEach(o => { found.add(o.k); if (o.ops) visit(o.ops) })
      for (let seed = 1; seed <= 30; seed++) genCase(seed, 50, { reorder }).steps.forEach(s => visit(s.ops))
      return found
    }
    const on = kinds(true)
    expect(on.has('listReverse')).toBe(true)
    expect(on.has('listSort')).toBe(true)
    const off = kinds(false)
    expect(off.has('listReverse')).toBe(false)
    expect(off.has('listSort')).toBe(false)
  })

  it(`${seeds.length} seed(s) of ${STEPS} steps with reorders: batches replay, inverses undo, refused steps leave no trace, autoruns obey`, () => {
    const stats = newStats()
    for (const seed of seeds) {
      const c = genCase(seed, STEPS, { reorder: true })
      const failure = runCase(c, crafter, stats)
      if (failure !== null) {
        const small = shrinkCase(c, x => runCase(x, crafter) !== null)
        const smallFailure = runCase(small, crafter)
        throw new Error(
          [
            `REORDER REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
            `first failure: ${failure}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    // the run must have exercised the `reorder` operation (choice 52): a long list reversed or sorted is one reorder
    // (a handful of seeds is exempt)
    if (SINGLE === null && seeds.length >= 100) {
      expect({ what: 'reorder patches seen in the batches', count: stats.reorders > 0 }).toEqual({ what: 'reorder patches seen in the batches', count: true })
    }
  })
})
