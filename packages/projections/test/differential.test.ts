/**
 * Differential tests of the engine (spec/VIEWS.md section 19, lot L2b4). Random models and random steps come from
 * Crafter's replay tools; random chains with every terminal, several projections per source, a context change in one flush
 * in ten. The checks after each batch (RC6) and after each flush (RC5, the mirror, IN1 to IN3, DL2, OUT1, OUT3, `held`)
 * are in `diff-rig.ts`. The `rechain` draw is L2c's.
 *
 * A failing seed joins the list of the rig with its case. Environment: VIEWS_SEEDS (how many of the list), VIEWS_STEPS
 * (steps per case, 40), VIEWS_SEED (one seed only, to replay a failure).
 */
import * as crafter from '@warfog/crafter'
import { instrument, optionsOf, SEEDS } from './diff-rig'
import { genCase, runCase } from './replay-tools'

const env = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const STEPS = env('VIEWS_STEPS', 40)
const single = process.env.VIEWS_SEED === undefined || process.env.VIEWS_SEED === '' ? null : Number(process.env.VIEWS_SEED)
const seeds = single !== null ? [single] : SEEDS.slice(0, env('VIEWS_SEEDS', SEEDS.length))

describe('the rig itself: Crafter\'s own checks stay green under the instrumented api, no engine attached', () => {
  it.each(seeds.slice(0, 8))('seed %p', seed => {
    const c = genCase(seed, STEPS, optionsOf(seed))
    const { api } = instrument(c, false)
    expect(runCase(c, api)).toBeNull()
  })

  it('the instrumented api is Crafter\'s: same error class, same ids', () => {
    const { api } = instrument(genCase(1, 5), false)
    expect(api.CrafterError).toBe(crafter.CrafterError)
    expect(api.idOf).toBe(crafter.idOf)
  })
})

describe('RC5 RC6 OUT2: held content == recomputation == oracle, the mirror == content, the invariants hold', () => {
  it.each(seeds)('RC5 RC6 seed %p', seed => {
    const c = genCase(seed, STEPS, optionsOf(seed))
    const { api, harnesses } = instrument(c, true)
    const failure = runCase(c, api)
    harnesses.forEach(h => h.finish())
    const failures = harnesses.flatMap(h => h.failures)
    const msg = [
      failure === null ? null : `the replay itself failed: ${failure}`,
      ...failures,
      failures.length > 0 || failure !== null ? `replay with VIEWS_SEED=${seed} VIEWS_STEPS=${STEPS}; options ${JSON.stringify(optionsOf(seed))}` : null,
    ].filter(x => x !== null)
    expect(msg).toEqual([])
    // a seed with no projection compares nothing
    expect(harnesses.some(h => h.views.length > 0)).toBe(true)
  })

  it('the run flushed, and there were projections to check (the rig is not vacuous)', () => {
    let flushes = 0
    let views = 0
    for (const seed of SEEDS.slice(0, 6)) {
      const c = genCase(seed, STEPS, optionsOf(seed))
      const { api, harnesses } = instrument(c, true)
      runCase(c, api)
      harnesses.forEach(h => { h.finish(); flushes += h.flushes; views += h.views.length })
    }
    expect(views).toBeGreaterThan(6)
    expect(flushes).toBeGreaterThan(12)
  })
})
