/// <reference lib="es2020.bigint" />
/**
 * The oracle of the sums (spec/VIEWS.md section 19, OP-S1): a third computation that shares nothing with the engine nor
 * with `recompute`. Each double is a whole number of 2^-1074; the whole numbers are added as BigInt; the total is rounded
 * back to the nearest double, ties to even. BigInt(...) calls, no literals: the tests compile below ES2020.
 */

const view = new DataView(new ArrayBuffer(8))
const ZERO = BigInt(0)
const ONE = BigInt(1)
const N32 = BigInt(32)
const N52 = BigInt(52)
const MASK32 = BigInt(0xffffffff)

/** `x`, finite, as a number of units of 2^-1074. */
function units(x: number): bigint {
  if (!Number.isFinite(x)) throw new RangeError(`not a finite number: ${String(x)}`)
  view.setFloat64(0, x)
  const hi = view.getUint32(0)
  const lo = view.getUint32(4)
  const exponent = (hi >>> 20) & 0x7ff
  let m = (BigInt(hi & 0xfffff) << N32) + BigInt(lo)
  if (exponent !== 0) m = (m + (ONE << N52)) << BigInt(exponent - 1)
  return hi >>> 31 === 1 ? -m : m
}

/** The double of the bit pattern `bits`. */
function fromBits(bits: bigint): number {
  view.setUint32(0, Number(bits >> N32))
  view.setUint32(4, Number(bits & MASK32))
  return view.getFloat64(0)
}

/** The exact sum of `terms`, rounded once to the nearest double (ties to even); `0` for no term, never `-0`. */
export function exactSum(terms: Iterable<number>): number {
  let total = ZERO
  for (const t of Array.from(terms)) total += units(t)
  if (total === ZERO) return 0
  const negative = total < ZERO
  let abs = negative ? -total : total
  const length = abs.toString(2).length
  let value: number
  if (length <= 53) {
    // subnormal, or the first binade of the normal numbers: the bit pattern is the number of units itself
    value = fromBits(abs)
  } else {
    let shift = length - 53
    let q = abs >> BigInt(shift)
    const rest = abs - (q << BigInt(shift))
    const half = ONE << BigInt(shift - 1)
    if (rest > half || (rest === half && (q & ONE) === ONE)) q += ONE
    if (q === ONE << BigInt(53)) {
      q >>= ONE
      shift++
    }
    const exponent = shift + 1
    value = exponent >= 0x7ff ? Infinity : fromBits((BigInt(exponent) << N52) + (q - (ONE << N52)))
  }
  return negative ? -value : value
}
