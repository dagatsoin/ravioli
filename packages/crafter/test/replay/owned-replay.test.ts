/**
 * Random replay on an owned container (spec/API.md, choice 74, OW1, OW2, OW10). The cases of the generator are run unchanged,
 * once as they are and once with every container created with `owned: true` (the replay tool is not touched: the api given to
 * the executor wraps `createContainer`). The generator signals inside steps; a scenario that signals outside one comes back to
 * the arbiter with its seed, and is not repaired in passing. Oracles:
 *  - every oracle of `runCase` holds on the owned run;
 *  - the states and the batches of the owned run, as text, are those of the same case run without the option.
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { caseSize, shrinkCase } from './tools/shrink'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 100)
const STEPS = num('CRAFTER_STEPS', 40)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

interface Run { log: string[] }

/** An api whose containers are all owned when `owned`, and which records the batches and the states of the primary. */
function apiFor(owned: boolean, run: Run): any {
  return {
    ...crafter,
    createContainer: (type: any, options: any) => {
      const given: any = owned ? { ...options, owned: true } : options
      const target: any = (crafter as any).createContainer(type, given)
      if (options !== undefined && options.origin === 'p') {
        target.subscribe((b: any) => { run.log.push(JSON.stringify([b, target.getSnapshot(), target.batchId])) })
      }
      return target
    },
  }
}

describe('random replay on an owned container', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`${seeds.length} seed(s) of ${STEPS} steps: the states and the batches are those of the same scenarios without the option`, () => {
    const stats = newStats()
    let delivered = 0
    for (const seed of seeds) {
      const c = genCase(seed, STEPS, { transactions: true })
      const plain: Run = { log: [] }
      const owned: Run = { log: [] }
      const base = runCase(c, apiFor(false, plain))
      const failure = runCase(c, apiFor(true, owned), stats)
      delivered += owned.log.length
      if (base !== null) throw new Error(`the plain run of seed ${seed} fails by itself: ${base}`)
      const verdict = failure !== null
        ? failure
        : JSON.stringify(owned.log) !== JSON.stringify(plain.log)
          ? 'the states and the batches of the owned run differ from those of the run without the option'
          : null
      if (verdict !== null) {
        const small = shrinkCase(c, x => runCase(x, apiFor(true, { log: [] })) !== null)
        const smallFailure = runCase(small, apiFor(true, { log: [] }))
        throw new Error(
          [
            `OWNED REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
            `first failure: ${verdict}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    // the run is not vacuous: batches were delivered
    expect(delivered).toBeGreaterThan(0)
  })
})
