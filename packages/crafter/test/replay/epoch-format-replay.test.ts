/**
 * Random replay in an epoch above 0 (spec/API.md section 6, choice 73, lot 2.0.0-alpha.2; A2-B2, A2-B3, A2-B6, A2-B8; test
 * of the replay list). The cases of the generator are run unchanged, except that the executor's primary container (origin
 * 'p') is made at epoch 5, from the hydration of the container that `createContainer` made from the input (its replica is
 * made by the executor from the hydration of the primary: it is at epoch 5 too, so every batch it applies is judged on the
 * pair). Oracles:
 *  - every existing oracle of `runCase` holds (batches replay on a replica, inverses undo, refused steps leave no trace,
 *    wake-ups): the replica applies each batch of epoch 5 on the pair;
 *  - the batches of the primary, as text, are those of the same case run in epoch 0 once `epoch` is taken out: the states
 *    and the ids of the same scenarios are those of epoch 0;
 *  - every batch of the run in epoch 5 carries `epoch: 5`, a number; none of the run in epoch 0 has the key;
 *  - the primary and its replica end at epoch 5 and never moved from it;
 *  - the run fails when no batch was built (the oracle would be vacuous).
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

const EPOCH = 5

interface Run {
  /** the batches the primary delivered, as text, with their epoch as it was delivered */
  batches: string[]
  /** the epoch member of each batch (undefined when the key is absent) */
  epochs: unknown[]
  hasKey: boolean[]
  /** problems found by the wrapper itself */
  problems: string[]
  containers: any[]
}

const fresh = (): Run => ({ batches: [], epochs: [], hasKey: [], problems: [], containers: [] })

/** An api whose primary container (origin 'p') is made at `epoch` (undefined: left in epoch 0) and records what it delivers. */
function apiFor(epoch: number | undefined, run: Run): any {
  return {
    ...crafter,
    createContainer: (type: any, options: any) => {
      let target: any = (crafter as any).createContainer(type, options)
      if (options !== undefined && options.origin === 'p' && options.input !== undefined) {
        // both runs (epoch 0 and epoch N) are rebuilt from the JSON copy of the hydration, so that they differ only by epoch
        const h = JSON.parse(JSON.stringify(target.getHydration()))
        const { input, ...rest } = options
        void input
        target = (crafter as any).createContainer(type, { ...rest, hydration: epoch === undefined ? h : { ...h, epoch } })
        target.subscribe((b: any) => {
          run.batches.push(JSON.stringify(b))
          run.epochs.push(b.epoch)
          run.hasKey.push('epoch' in b)
        })
      }
      run.containers.push({ target, origin: options === undefined ? undefined : options.origin })
      return target
    },
  }
}

/**
 * The text of a batch without its epoch member, and with the default keys of epoch 5 read as those of epoch 0: from lot 2
 * the key of a root transaction above epoch 0 is `<epoch>.<number>` (choice 71, EP19), so the ids differ from the first
 * node minted.
 */
const withoutEpoch = (text: string): string =>
  JSON.stringify((({ epoch, ...rest }: any) => rest)(JSON.parse(text))).replace(new RegExp(`p:${EPOCH}\\.(\\d+):`, 'g'), 'p:$1:')

describe('random replay in an epoch above 0', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  for (const transactions of [false, true]) {
    it(`${seeds.length} seed(s) of ${STEPS} steps${transactions ? ' with nested transactions' : ''}: a source made at epoch ${EPOCH} and its replica give the states of epoch 0, and every batch carries epoch ${EPOCH}`, () => {
      const stats = newStats()
      let built = 0
      for (const seed of seeds) {
        const c = genCase(seed, STEPS, { transactions })
        const plain = fresh()
        const above = fresh()
        const base = runCase(c, apiFor(undefined, plain))
        const failure = runCase(c, apiFor(EPOCH, above), stats)
        if (base !== null) throw new Error(`the run in epoch 0 of seed ${seed} fails by itself: ${base}`)
        built += above.batches.length
        const containers = above.containers.filter(x => x.origin === 'p' || x.origin === 'r')
        const verdict = failure !== null
          ? failure
          : above.epochs.some(e => e !== EPOCH)
            ? `a batch of the run in epoch ${EPOCH} does not carry epoch ${EPOCH} (A2-B3): ${JSON.stringify(above.epochs.filter(e => e !== EPOCH).slice(0, 3))}`
            : plain.hasKey.some(Boolean)
              ? 'a batch built in epoch 0 has an epoch key (A2-B3)'
              : above.batches.map(withoutEpoch).join('\n') !== plain.batches.join('\n')
                ? 'the batches of the run in epoch 5, without their epoch, differ from those of the run in epoch 0 (A2-B2, A2-B9)'
                : containers.some(x => x.target.epoch !== EPOCH)
                  ? `a container of the run in epoch ${EPOCH} ended at another epoch: ${JSON.stringify(containers.map(x => [x.origin, x.target.epoch]))}`
                  : null
        if (verdict !== null) {
          const failsAbove = (x: any): boolean => {
            const a = fresh()
            const b = fresh()
            if (runCase(x, apiFor(undefined, a)) !== null) return false
            const f = runCase(x, apiFor(EPOCH, b))
            return f !== null || b.epochs.some(e => e !== EPOCH) || b.batches.map(withoutEpoch).join('\n') !== a.batches.join('\n')
          }
          const small = shrinkCase(c, failsAbove)
          throw new Error(
            [
              `EPOCH REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
              `first failure: ${verdict}`,
              `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s)`,
              `shrunk case: ${JSON.stringify(small)}`,
            ].join('\n'),
          )
        }
      }
      // the run is not vacuous: batches were built in epoch 5
      expect(built).toBeGreaterThan(0)
    })
  }
})
