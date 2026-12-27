/**
 * The same rig, the engine on a replica fed by `applyBatch`, compared with an engine on the source (spec/VIEWS.md section
 * 19, lot L2b4): the same projections with the same chains and the same schedule of flushes, so the same contents after
 * each flush.
 */
import { instrument, optionsOf, SEEDS } from './diff-rig'
import { genCase, runCase } from './replay-tools'

const single = process.env.VIEWS_SEED === undefined || process.env.VIEWS_SEED === '' ? null : Number(process.env.VIEWS_SEED)
const seeds = single !== null ? [single] : SEEDS.slice(0, 30)

describe('AD1 AD2: an engine on a replica gives the contents of an engine on the source', () => {
  it.each(seeds)('seed %p', seed => {
    const c = genCase(seed, 40, optionsOf(seed))
    const { api, harnesses } = instrument(c, true)
    const failure = runCase(c, api)
    harnesses.forEach(h => h.finish())
    expect(failure).toBeNull()
    expect(harnesses.flatMap(h => h.failures)).toEqual([])
    // the harnesses come in pairs (primary, replica), one pair per run of the case
    expect(harnesses.length % 2).toBe(0)
    for (let i = 0; i < harnesses.length; i += 2) {
      const p = harnesses[i]
      const r = harnesses[i + 1]
      expect([p.role, r.role]).toEqual(['primary', 'replica'])
      expect(r.views.length).toBe(p.views.length)
      expect(r.log.length).toBe(p.log.length)
      expect(r.log).toEqual(p.log)
    }
  })
})
