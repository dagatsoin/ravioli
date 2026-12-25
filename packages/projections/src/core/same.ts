/**
 * Content equality (spec/VIEWS.md, EQ1): the core's own copy of `sameContent` of Crafter (the core imports nothing,
 * AR1), pinned against it by test/same.test.ts.
 *
 * Arrays (same length, each element equal) and plain objects (same own enumerable string keys in the same order, each
 * value equal) are walked; any other value is a leaf compared with `Object.is`, `0` and `-0` being the same value.
 * Runs no user code.
 */
export function sameContent(a: unknown, b: unknown): boolean {
  return same(a, b, 0)
}

const isPlainRec = (x: object): boolean => {
  const p = Object.getPrototypeOf(x)
  return p === Object.prototype || p === null
}

/** Depth from which the objects on the path are remembered, to meet a cycle (a revisit counts as different). */
const PATH_DEPTH = 32
/** Objects of `a` on the path being compared, from depth `PATH_DEPTH` (balanced: empty between two calls). */
const path = new Set<object>()

function same(a: any, b: any, depth: number): boolean {
  if (Object.is(a, b) || (a === 0 && b === 0)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (depth < PATH_DEPTH) return sameIn(a, b, depth)
  if (path.has(a)) return false
  path.add(a)
  try {
    return sameIn(a, b, depth)
  } finally {
    path.delete(a)
  }
}

function sameIn(a: any, b: any, depth: number): boolean {
  const d = depth + 1
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!same(a[i], b[i], d)) return false
    return true
  }
  if (Array.isArray(b) || !isPlainRec(a) || !isPlainRec(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  const n = ka.length
  if (n !== kb.length) return false
  for (let i = 0; i < n; i++) if (ka[i] !== kb[i]) return false
  // One descriptor per key and side, and the value is taken from it: no [[Get]] that could run user code. An accessor
  // makes the object a leaf, compared by identity (already known to differ).
  for (let i = 0; i < n; i++) {
    const k = ka[i]
    const da = Object.getOwnPropertyDescriptor(a, k)!
    const db = Object.getOwnPropertyDescriptor(b, k)!
    if (da.get !== undefined || da.set !== undefined || db.get !== undefined || db.set !== undefined) return false
    if (!same(da.value, db.value, d)) return false
  }
  return true
}
