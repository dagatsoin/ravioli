/**
 * Random replay of a held step, the release half (spec/API.md section 3, "A held step", HS1, HS4 to HS6, HS9, HS10;
 * choice 67, lot C67a). The cases of the generator are run unchanged, except that the executor's primary container is
 * given a `transaction` that calls `hold` for every root transaction and releases the step at once when one is
 * held (the replay tool is not touched: the primary is wrapped, nested transactions go straight through). Oracles:
 *  - every existing oracle of `runCase` holds (batches replay on a replica, inverses undo, refused steps leave no
 *    trace, wake-ups): HS10 against what the executor already knows of `transaction`;
 *  - the batches that the primary delivered, as text, are those of the same case run with plain `transaction`
 *    (ids, patches, inverse, order) (HS10);
 *  - no listener is called between the commit of a held step and its release (HS6);
 *  - the run fails when no step was held (the oracle would be vacuous).
 * The undo half is lot C67b and is not here.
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

interface Run {
  /** the batches delivered to the first listener of the primary, as text */
  batches: string[]
  held: number
  leaks: number
}

/** An api whose primary container (origin 'p') holds every root transaction when `useHold`, and records what it delivers. */
function apiFor(useHold: boolean, run: Run): any {
  return {
    ...crafter,
    createContainer: (type: any, options: any) => {
      const target: any = (crafter as any).createContainer(type, options)
      if (options === undefined || options.origin !== 'p') return target
      let depth = 0
      let holding = false
      let delivering = false
      let first = true // only the first listener of the primary is recorded
      const proxy: any = new Proxy(target, {
        get(t: any, key: PropertyKey) {
          if (key === 'transaction') {
            return (fn: any, opts?: any) => {
              if (!useHold || depth > 0) return t.transaction(fn, opts)
              if (t.held !== undefined) t.held.release() // a step queued by an observer, held after the wrapper left
              depth++
              holding = true
              let result: any
              try {
                result = t.hold(fn, opts)
              } finally {
                depth--
              }
              const handle = t.held
              if (handle !== undefined) {
                run.held++
                if (handle.id !== t.batchId) throw new Error('held.id is not batchId')
                delivering = true
                holding = false
                try { handle.release() } finally { delivering = false }
                if (t.held !== undefined) throw new Error('held after release')
              }
              holding = false
              return result
            }
          }
          if (key === 'subscribe') {
            return (listener: any) => {
              const record = first
              first = false
              return t.subscribe((b: any) => {
                if (holding && !delivering) run.leaks++
                if (record) run.batches.push(JSON.stringify(b))
                listener(b)
              })
            }
          }
          const v = Reflect.get(t, key, t)
          return typeof v === 'function' ? v.bind(t) : v
        },
      })
      return proxy
    },
  }
}

const fresh = (): Run => ({ batches: [], held: 0, leaks: 0 })

describe('random replay of hold and release', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  for (const transactions of [false, true]) {
    it(`${seeds.length} seed(s) of ${STEPS} steps${transactions ? ' with nested transactions' : ''}: every root transaction held then released changes nothing`, () => {
      const stats = newStats()
      let held = 0
      for (const seed of seeds) {
        const c = genCase(seed, STEPS, { transactions })
        const plain = fresh()
        const heldRun = fresh()
        const base = runCase(c, apiFor(false, plain))
        const failure = runCase(c, apiFor(true, heldRun), stats)
        held += heldRun.held
        if (base !== null) throw new Error(`the plain run of seed ${seed} fails by itself: ${base}`)
        const verdict = failure !== null
          ? failure
          : heldRun.leaks > 0
            ? `${heldRun.leaks} listener call(s) between the commit of a held step and its release (HS6)`
            : JSON.stringify(heldRun.batches) !== JSON.stringify(plain.batches)
              ? 'the batches delivered differ from those of the run with plain transaction (HS10)'
              : null
        if (verdict !== null) {
          const small = shrinkCase(c, x => runCase(x, apiFor(true, fresh())) !== null)
          const smallFailure = runCase(small, apiFor(true, fresh()))
          throw new Error(
            [
              `HOLD REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
              `first failure: ${verdict}`,
              `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
              `shrunk case: ${JSON.stringify(small)}`,
            ].join('\n'),
          )
        }
      }
      // the run is not vacuous: steps were held (a core without `hold` cannot get here: it fails above)
      expect(held).toBeGreaterThan(0)
    })
  }
})
