/**
 * The oracle of the sums pinned on a table worked by hand (spec/VIEWS.md section 19, OP-S1). It tests the oracle, not
 * the engine: it is green from its own commit.
 */
import { exactSum } from './exact-sum'
import { Rng } from './replay-tools'

const is = (terms: number[], expected: number): void => {
  expect([terms, Object.is(exactSum(terms), expected), exactSum(terms)]).toEqual([terms, true, expected])
}

describe('the BigInt oracle of the sums (OP-S1)', () => {
  it('OP-S1 the table of the contract: 0.1 + 0.2, integers past 2^53, a small value beside large ones, no term, -0', () => {
    is([0.1, 0.2], 0.30000000000000004)
    is([Math.pow(2, 53), 1, 1], 9007199254740994)
    is([1e16, 0.01, -1e16], 0.01)
    is([], 0)
    is([-0], 0)
    is([-0, -0], 0)
    is([1e32, 1e16, 0.01, -1e32, -1e16], 0.01)
  })

  it('OP-S1 rounding is to the nearest double, ties to even', () => {
    is([Math.pow(2, 53), 1], Math.pow(2, 53))
    is([Math.pow(2, 53), 3], Math.pow(2, 53) + 4)
    is([-Math.pow(2, 53), -1], -Math.pow(2, 53))
    is([Math.pow(2, 53), 1, Number.MIN_VALUE], Math.pow(2, 53) + 2)
    is([Math.pow(2, 54) - 2, 1], Math.pow(2, 54))
  })

  it('OP-S1 the ends of the range: subnormals, the first normal numbers, an overflow', () => {
    is([Number.MIN_VALUE], Number.MIN_VALUE)
    is([Number.MIN_VALUE, Number.MIN_VALUE], 2 * Number.MIN_VALUE)
    is([-Number.MIN_VALUE, Number.MIN_VALUE], 0)
    is([Math.pow(2, -1022)], Math.pow(2, -1022))
    is([Number.MAX_VALUE], Number.MAX_VALUE)
    is([Number.MAX_VALUE, -Number.MAX_VALUE, 1], 1)
    is([1.7e308, 1.7e308], Infinity)
    is([-1.7e308, -1.7e308], -Infinity)
    is([1.7e308, 1.7e308, -1.7e308], 1.7e308)
  })

  it('OP-S1 one double alone is itself, and integers add as integers, whatever the order', () => {
    const rng = new Rng(7)
    for (let i = 0; i < 200; i++) {
      const x = (rng.int(2000001) - 1000000) * Math.pow(10, rng.int(30) - 15)
      is([x], x === 0 ? 0 : x)
      const ints = Array.from({ length: 20 }, () => rng.int(1000000) - 500000)
      const plain = ints.reduce((a, b) => a + b, 0)
      is(ints, plain)
      is(ints.slice().reverse(), plain)
    }
  })

  it('OP-S2 a term that is not finite is refused by the oracle', () => {
    for (const bad of [NaN, Infinity, -Infinity, undefined as any, '5' as any]) expect(() => exactSum([1, bad])).toThrow(RangeError)
  })
})
