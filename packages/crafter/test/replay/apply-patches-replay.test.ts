/**
 * Random replay of `applyPatches` (spec/API.md, choice 72, test 15; lot C72). The cases of the generator are run
 * unchanged; the primary container of the executor is given one more listener, which keeps every batch with its inverse
 * and the hydration state after it. Then, at random points of the run, a twin made from the hydration of that point goes
 * back k steps (one call per step, the newest first, in one transaction, cut where AP8 asks) and forward again by the
 * patches (the oldest first). Oracles: at each stop the twin's hydration state equals the state the source had at that step; its batch
 * number never goes down, and goes up when the state changed. The run fails when no stop went back over a removal.
 * Written before the code: red until the member exists.
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { fingerprint } from './tools/applier'
import { runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { Rng } from './tools/rng'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 100)
const STEPS = num('CRAFTER_STEPS', 40)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

interface Run {
  type: any
  /** `hydrations[i]` is the hydration after `batches[i - 1]`; `hydrations[0]` the one of the creation */
  hydrations: any[]
  batches: any[]
}

/** An api whose primary container (origin 'p') records its batches and its hydrations. */
function apiFor(run: Run): any {
  return {
    ...crafter,
    createContainer: (type: any, options: any) => {
      const target: any = (crafter as any).createContainer(type, options)
      if (options === undefined || options.origin !== 'p') return target
      run.type = type
      run.hydrations = [copy(target.getHydration())]
      run.batches = []
      target.subscribe((b: any) => {
        run.batches.push(copy(b))
        run.hydrations.push(copy(target.getHydration()))
      })
      return target
    },
  }
}

describe('random replay of applyPatches', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`15 [AP1, AP3, AP5, AP8] ${seeds.length} seed(s) of ${STEPS} steps: a twin goes back k steps by the inverses and forward again by the patches, and reads the states of the source`, () => {
    let stops = 0
    let overRemoval = 0
    for (const seed of seeds) {
      const run: Run = { type: null, hydrations: [], batches: [] }
      const failure = runCase(genCase(seed, STEPS, { reorder: true }), apiFor(run))
      if (failure !== null) throw new Error(`the run of seed ${seed} fails by itself: ${failure}`)
      const states = run.hydrations.map(h => fingerprint(h.state))
      const last = run.batches.length
      if (last === 0) continue
      const rng = new Rng(seed)
      for (let stop = 0; stop < 6; stop++) {
        const at = rng.range(1, last)
        const k = rng.range(1, Math.min(at, 8))
        const where = `seed ${seed} (CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS}), at step ${at}, ${k} step(s)`
        const twin: any = (crafter as any).createContainer(run.type, { hydration: copy(run.hydrations[at]), origin: 't' })
        const taken = run.batches.slice(at - k, at)
        let number: number = twin.batchId

        const walk = (lists: any[][], expected: string, way: string): void => {
          const before = fingerprint(twin.getHydration().state)
          try {
            // AP8: a call that throws BAD_PATCH when it is not the first of its transaction ends that transaction, which
            // commits, and its list is given again as the first call of a new one; a first call that throws fails the run
            let next = 0
            while (next < lists.length) {
              const first = next
              twin.transaction(() => {
                for (; next < lists.length; next++) {
                  try {
                    twin.applyPatches(copy(lists[next]))
                  } catch (e: any) {
                    if (next > first && e && e.code === 'BAD_PATCH') return
                    throw e
                  }
                }
              })
            }
          } catch (e: any) {
            throw new Error(`${where}, ${way}: ${e && e.message}\n${JSON.stringify(lists)}`)
          }
          const got = fingerprint(twin.getHydration().state)
          if (got !== expected) throw new Error(`${where}, ${way}: the state is not the one of the source\nexpected: ${expected}\ngot:      ${got}`)
          if (twin.batchId < number || (got !== before && twin.batchId === number)) {
            throw new Error(`${where}, ${way}: the batch number went from ${number} to ${twin.batchId}`)
          }
          number = twin.batchId
        }

        walk(taken.map(b => b.inverse).reverse(), states[at - k], 'back')
        walk(taken.map(b => b.patches), states[at], 'forward')
        stops++
        if (taken.some(b => b.patches.some((p: any) => p.op === 'remove'))) overRemoval++
      }
    }
    // not vacuous: stops were made, and some went back over a removal
    expect(stops).toBeGreaterThan(0)
    expect(overRemoval).toBeGreaterThan(0)
  })
})
