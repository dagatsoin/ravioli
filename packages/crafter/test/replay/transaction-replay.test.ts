/**
 * Random replay of the nesting rule (generator option `transactions`, off in replay.test.ts; spec/API.md section 4,
 * "Transactions and nesting"; choice 58). Nested transactions that end by `keep`, `refuse`, `throw` or `doom`, whose error the
 * enclosing function catches or not, to depth 3; computed values read inside them. Checks (see tools/exec.ts): the state read
 * inside the root after each nested call equals the reference taken at its open; a root transaction is refused if and only if its
 * function threw, an error was left uncaught by a nested transaction, the root itself is doomed, or its net result breaks a
 * commit check; the oracle T10 (the same case without the abandoned nested operations gives the same state, batch, inverse, ids
 * and wake-ups). The generator tests are green at once; the run is red until `transaction` exists.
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

describe('the generator option transactions', () => {
  it('draws nested transactions with every end, caught or not, to depth 3, and never without the option', () => {
    const on = new Set<string>()
    const ends = new Set<string>()
    const catches = new Set<boolean>()
    let deepest = 0
    for (let seed = 1; seed <= 40; seed++) {
      const c = genCase(seed, 50, { transactions: true })
      expect(c.transactions).toBe(true)
      c.steps.forEach(s => walk(s.ops, (o, depth) => {
        on.add(o.k)
        if (o.k === 'nestedTx') {
          ends.add(o.end as string)
          catches.add(o.catches as boolean)
          deepest = Math.max(deepest, depth + 1)
        }
      }))
    }
    expect(on.has('nestedTx')).toBe(true)
    expect(on.has('badWrite')).toBe(true)
    expect([...ends].sort()).toEqual(['doom', 'keep', 'refuse', 'throw'])
    expect([...catches].sort()).toEqual([false, true])
    expect(deepest).toBe(3)
    const off = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) genCase(seed, 50).steps.forEach(s => walk(s.ops, o => off.add(o.k)))
    expect(off.has('nestedTx')).toBe(false)
    expect(off.has('badWrite')).toBe(false)
  })

  it('leaves the stream of a seed alone when the option is off', () => {
    for (const seed of [1, 7, 99, 1234]) {
      expect(genCase(seed, 40, { transactions: false })).toEqual(genCase(seed, 40))
      expect(genCase(seed, 40, { reorder: true, transactions: false })).toEqual(genCase(seed, 40, { reorder: true }))
      expect(genCase(seed, 40).transactions).toBeUndefined()
    }
  })
})

describe('random replay with nested transactions', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`${seeds.length} seed(s) of ${STEPS} steps with nested transactions: abandons restore the state, refusals are exact, the oracle T10 holds`, () => {
    const stats = newStats()
    for (const seed of seeds) {
      const c = genCase(seed, STEPS, { transactions: true })
      const failure = runCase(c, crafter, stats)
      if (failure !== null) {
        const small = shrinkCase(c, x => runCase(x, crafter) !== null)
        const smallFailure = runCase(small, crafter)
        throw new Error(
          [
            `TRANSACTION REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
            `first failure: ${failure}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    // a long run must have abandoned nested transactions of every kind, kept some, and refused root transactions
    if (SINGLE === null && seeds.length >= 100) {
      const seen = { refuse: stats.abandoned.refuse > 0, throw: stats.abandoned.throw > 0, doomed: stats.abandoned.doomed > 0, kept: stats.kept > 0, refusedRoots: Object.keys(stats.refused).length > 0 }
      expect(seen).toEqual({ refuse: true, throw: true, doomed: true, kept: true, refusedRoots: true })
    }
  })
})
