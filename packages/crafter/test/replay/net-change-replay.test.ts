/**
 * Random replay of `hasNetChange()` (generator option `netChange`, off in the other replay tests; spec/API.md section 3, "Net
 * change of the open transaction", NC1 to NC5; choice 66 as amended on 2026-12-20, lot C66a). Every root transaction reads
 * `hasNetChange()` at random points (nested ones included) and as its last act; when the commit succeeds the last read is `true`
 * exactly when `batchId` moved (both ways), and the same seeds without any read give the same states, ids, batches and wake-ups.
 * `refBorn` reaches the case of the amendment: a `nullify` reference given a node created in the transaction and left out of the
 * tree, which the commit nulls. The run fails when that case is never reached (the postcondition would be vacuous).
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase, Op } from './tools/ops'
import { caseSize, shrinkCase } from './tools/shrink'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 200)
const STEPS = num('CRAFTER_STEPS', 50)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

const walk = (ops: Op[], visit: (o: Op, depth: number) => void, depth = 0): void =>
  ops.forEach(o => { visit(o, depth); if (o.ops) walk(o.ops, visit, depth + 1) })

describe('the generator option netChange', () => {
  it('draws reads at random points, nested ones included, and nullify references given a node born in the step; never without the option', () => {
    const kinds = new Set<string>()
    let nestedReads = 0
    for (let seed = 1; seed <= 40; seed++) {
      const c = genCase(seed, 50, { netChange: true, transactions: true })
      expect(c.netChange).toBe(true)
      c.steps.forEach(s => walk(s.ops, (o, depth) => {
        kinds.add(o.k)
        if (o.k === 'readNet' && depth > 0) nestedReads++
      }))
    }
    expect(kinds.has('readNet')).toBe(true)
    expect(kinds.has('refBorn')).toBe(true)
    expect(nestedReads).toBeGreaterThan(0)
    const off = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) genCase(seed, 50).steps.forEach(s => walk(s.ops, o => off.add(o.k)))
    expect(off.has('readNet')).toBe(false)
    expect(off.has('refBorn')).toBe(false)
  })

  it('leaves the stream of a seed alone when the option is off', () => {
    for (const seed of [1, 7, 99, 1234]) {
      expect(genCase(seed, 40, { netChange: false })).toEqual(genCase(seed, 40))
      expect(genCase(seed, 40, { transactions: true, netChange: false })).toEqual(genCase(seed, 40, { transactions: true }))
      expect(genCase(seed, 40).netChange).toBeUndefined()
    }
  })
})

describe('random replay of hasNetChange', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  for (const transactions of [false, true]) {
    it(`${seeds.length} seed(s) of ${STEPS} steps${transactions ? ' with nested transactions' : ''}: the last read is true exactly when the commit is a step, the reads change nothing`, () => {
      const stats = newStats()
      for (const seed of seeds) {
        const c = genCase(seed, STEPS, { netChange: true, transactions })
        const failure = runCase(c, crafter, stats)
        if (failure !== null) {
          const small = shrinkCase(c, x => runCase(x, crafter) !== null)
          const smallFailure = runCase(small, crafter)
          throw new Error(
            [
              `NET CHANGE REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
              `first failure: ${failure}`,
              `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
              `shrunk case: ${JSON.stringify(small)}`,
            ].join('\n'),
          )
        }
      }
      // the postcondition is not vacuous: both answers were read at the end of committed roots, and the case of the amendment
      // (a last read false while a nullify reference of a node in the tree points out of the tree) was reached
      if (SINGLE === null && seeds.length >= 100) {
        expect(stats.lastReads.true).toBeGreaterThan(0)
        expect(stats.lastReads.false).toBeGreaterThan(0)
        expect(stats.bornRefs).toBeGreaterThan(0)
        expect(stats.nullifyOutOfTree).toBeGreaterThan(0)
      }
    })
  }
})
