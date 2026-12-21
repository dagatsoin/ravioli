/**
 * Random replay against the core (red until the core exists).
 *
 * Environment:
 *   CRAFTER_SEEDS       number of seeds (default 200)
 *   CRAFTER_STEPS       steps per seed (default 50)
 *   CRAFTER_SEED_START  first seed (default 1)
 *   CRAFTER_SEED        run this single seed only (to replay a failure)
 *
 * On a failure the seed is printed together with the case reduced to the shortest failing one.
 */
import * as crafter from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { caseSize, shrinkCase } from './tools/shrink'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

/** Minimal share of accepted steps (and of steps that emit a batch) over a large run. The generator refuses ~10% of its
 * steps on purpose (throwAfter) and some more through dangling references and vacated required fields. */
const MIN_ACCEPTED_SHARE = 0.3
const MIN_BATCH_SHARE = 0.15

const SEEDS = num('CRAFTER_SEEDS', 200)
const STEPS = num('CRAFTER_STEPS', 50)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

describe('random replay', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`${seeds.length} seed(s) of ${STEPS} steps: batches replay, inverses undo, refused steps leave no trace, autoruns obey`, () => {
    const stats = newStats()
    for (const seed of seeds) {
      const c = genCase(seed, STEPS)
      const failure = runCase(c, crafter, stats)
      if (failure !== null) {
        const small = shrinkCase(c, x => runCase(x, crafter) !== null)
        const smallFailure = runCase(small, crafter)
        throw new Error(
          [
            `REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
            `first failure: ${failure}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    // A core that refuses (nearly) everything would pass the refusal checks on the steps it is right about:
    // the replay must also have accepted a real share of its steps, with real batches behind them.
    // (Only meaningful on a large run: a single seed or a handful of seeds is exempt.)
    if (stats.steps >= 2000) {
      const detail = JSON.stringify(stats)
      expect({ share: 'accepted', ok: stats.accepted / stats.steps >= MIN_ACCEPTED_SHARE, detail }).toEqual({ share: 'accepted', ok: true, detail })
      expect({ share: 'batches', ok: stats.batches / stats.steps >= MIN_BATCH_SHARE, detail }).toEqual({ share: 'batches', ok: true, detail })
    }
  })
})
