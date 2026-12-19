/**
 * Random replay with the operation "assign an entry" switched on (generator option `reconcile`, off in replay.test.ts;
 * spec/API.md section 5, "Assigning an entry"; choice 55). Same checks as the main replay (batches replay, inverses undo,
 * refused steps leave no trace, autoruns obey, a replica fed with the batches keeps the identities), plus the
 * postconditions of the new operation, checked inside the step (`tools/entries.ts`):
 *  - the user content of the place is the content the entry stands for;
 *  - every node that the rule keeps (or moves in) is the same instance, a node named by an unknown `$id` carries it;
 *  - a set reads in the order of the entry, a record keeps the kept keys in place and appends the new ones, `$map` and
 *    `$list` carry their order;
 *  - an entry that is exactly the content of its place changes nothing: same state, same instances, no batch.
 * The entry is drawn from the snapshot or the wire form of the place, with random edits (a leaf changed, an element
 * dropped, added, reordered, a `$id` kept or stripped, an instance given in place of an entry). Red until the core
 * reconciles an assignment.
 *
 * Environment (same names as replay.test.ts):
 *   CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { stats as entryStats } from './tools/entries'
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

describe('random replay with assigned entries', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`${seeds.length} seed(s) of ${STEPS} steps with entries: batches replay, inverses undo, refused steps leave no trace, kept nodes stay, an unedited entry changes nothing`, () => {
    const stats = newStats()
    for (const seed of seeds) {
      const c = genCase(seed, STEPS, { reconcile: true })
      const failure = runCase(c, crafter, stats)
      if (failure !== null) {
        const small = shrinkCase(c, x => runCase(x, crafter) !== null)
        const smallFailure = runCase(small, crafter)
        throw new Error(
          [
            `RECONCILE REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
            `first failure: ${failure}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    // the run must have assigned entries, some of them exactly the content of their place (a handful of seeds is exempt)
    if (SINGLE === null && seeds.length >= 100) {
      const detail = JSON.stringify(stats)
      expect({ what: 'entries assigned', ok: stats.entries > 0, detail }).toEqual({ what: 'entries assigned', ok: true, detail })
      expect({ what: 'unedited entries assigned', ok: stats.uneditedEntries > 0, detail }).toEqual({ what: 'unedited entries assigned', ok: true, detail })
      // an entry that names the occupant of a place it reads without `$id` (the 200 default seeds only meet it because
      // the generator draws it on purpose; spec/API.md choice 55, precision): the counter is kept by `tools/entries.ts`
      const displaced = entryStats.displacedEntries
      expect({ what: 'displaced entries assigned', ok: displaced > 0, displaced }).toEqual({ what: 'displaced entries assigned', ok: true, displaced })
    }
  })
})
