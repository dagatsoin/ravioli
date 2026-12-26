/** Pure helpers of the kernel: leaf values (custom, reference, frozen, opaque), JSON checks, path escaping, LIS. */
import { resolve, RT } from './schema'
import type { ModelNode } from './nodes'
import { CrafterDate, dateToForm } from './date'

/** The text of a number key as a cell key, or null when `k` is not a finite number (`-0` is `0`). */
export const numKeyText = (k: unknown): string | null => (typeof k === 'number' && Number.isFinite(k) ? String(k) : null)

/** Is `s` the canonical text of a finite number (`String(Number(s)) === s`: not '01', '1.0', '-0', '', 'NaN')? */
export const canonNum = (s: string): boolean => {
  const n = Number(s)
  return Number.isFinite(n) && String(n) === s
}

/**
 * The value a primitive field (or item) of type `r` takes from `v`, or `undefined` when `v` is not a valid value of it
 * (a string, a finite number, a boolean; never `undefined` itself). The one place that validates the primitives written
 * to a node, and the one that normalizes them: `-0` is stored as `0` (decision D8, 2026-12-20, choice 60), the one
 * comparison `v === 0 ? 0 : v` of a number write. The writers store the value returned; the readers of a wire form
 * (`apply.ts`, `build.ts`) that only test it get the same answer.
 */
export const primVal = (r: RT, v: any): any =>
  (r.kind === 'str' && typeof v === 'string') ||
  (r.kind === 'num' && typeof v === 'number' && Number.isFinite(v)) ||
  (r.kind === 'bool' && typeof v === 'boolean')
    ? v === 0 ? 0 : v
    : undefined

/** A copy of a pure JSON value with `-0` read as `0` (the user's value is not touched). */
const zeroed = (v: any): any => {
  if (typeof v === 'number') return v === 0 ? 0 : v
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map(zeroed)
  const o: any = Object.getPrototypeOf(v) === null ? Object.create(null) : {}
  for (const k of Object.keys(v)) o[k] = zeroed(v[k])
  return o
}

/**
 * The frozen value held for a pure JSON value `v` that `jsonScan` found valid (`scan` is its answer): `deepFreeze(v)`
 * as it was, except when the scan met a `-0` (stored as `0`): then a normalized copy is frozen and the user's object is
 * left alone. No walk of its own: the one read walk is the scan that validates.
 */
export const freezeScanned = <T>(v: T, scan: 1 | 2): T => deepFreeze(scan === 2 ? zeroed(v) : v)

/**
 * Does an instance given where `occ` stands (null: nothing stands there) replace the occupant? Provisional reading,
 * awaiting Daniel's confirmation (plan, 2026-12-19): by identity, an assigned instance is the node of its place, so it
 * replaces any occupant but itself. The other reading (by content) would also answer no for an instance that holds what
 * the occupant holds. The one predicate behind: `writeSlot` of a model field, `rcNames`, `rcMatch`, `byIdentity`, and
 * the `set` of a list and of a map. It lives here, not in reconcile.ts: nodes.ts and slots.ts must not import the
 * reconciliation (a module cycle with the nodes costs `push` about a microsecond, D7-PUSHPOP.md).
 */
export const replacesOccupant = (occ: ModelNode | null, inst: ModelNode): boolean => occ !== inst

/** Plain data: an object whose prototype is `Object.prototype` or null (an entry of choice 55, or a record). */
export const isRec = (x: any): boolean => {
  if (x === null || typeof x !== 'object') return false
  const p = Object.getPrototypeOf(x)
  return p === Object.prototype || p === null
}

/** Gap between the order labels of consecutive cells when a collection is built or appended to. */
export const GAP = 1024

export const esc = (s: string): string => (s.indexOf('/') < 0 && s.indexOf('~') < 0 ? s : s.replace(/~/g, '~0').replace(/\//g, '~1'))

/**
 * The guard of the `for...in` walks of a `frozen` value: own keys only, without the array `Object.keys` allocates. Called
 * on the prototype (a value may have a null prototype, or an own key `hasOwnProperty`); no `Object.hasOwn` in ES2019.
 */
const hasOwn = Object.prototype.hasOwnProperty

/**
 * Pure JSON only: plain objects, arrays, string, finite number, boolean, null. The one read walk of a `frozen` write:
 * 0 when `v` is not pure JSON, 2 when it is and holds a `-0` somewhere, 1 when it is and holds none.
 */
export function jsonScan(v: any): 0 | 1 | 2 {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return 1
  if (typeof v === 'number') return !Number.isFinite(v) ? 0 : v === 0 && 1 / v < 0 ? 2 : 1
  if (typeof v !== 'object') return 0
  let out: 1 | 2 = 1
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      if (!(i in v)) continue // a hole, as `every` skipped it
      const s = jsonScan(v[i])
      if (s === 0) return 0
      if (s === 2) out = 2
    }
    return out
  }
  const p = Object.getPrototypeOf(v)
  if (p !== Object.prototype && p !== null) return 0
  for (const k in v) {
    if (!hasOwn.call(v, k)) continue
    const s = jsonScan(v[k])
    if (s === 0) return 0
    if (s === 2) out = 2
  }
  return out
}

export const jsonOk = (v: any): boolean => jsonScan(v) !== 0

export function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === 'object') {
    // walked even when frozen already: the caller may have frozen the top only. Reaches what `jsonScan` reads, nothing
    // more (an array by index, a plain object by its own enumerable keys): no cycle stop is needed for that reason
    if (!Object.isFrozen(v)) Object.freeze(v)
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) deepFreeze(v[i])
    else
      for (const k in v as any) {
        if (!hasOwn.call(v, k)) continue
        deepFreeze((v as any)[k])
      }
  }
  return v
}

/** The JSON text of a state, or null when it has none (undefined, a cycle, a BigInt, a throwing toJSON). */
export function jsonText(v: any): string | null {
  try {
    const t = JSON.stringify(v)
    return typeof t === 'string' ? t : null
  } catch {
    return null
  }
}

/**
 * Slot content of a `custom` field: the live object and the last known state (immutable record). Crafter owns the known
 * state as its JSON text (`js`); the deep-frozen value that is published is built from it once, on first read.
 */
export class CRec {
  /** The function `subscribe` returned while Crafter is subscribed to `obj` through this record, else null. */
  unsub: (() => void) | null = null
  private fz: any = null
  private built = false
  constructor(readonly obj: any, readonly js: string) {}
  /** The known state, deep-frozen, shared by every reader (snapshot, hydration, patches, inverse). */
  get state(): any {
    if (!this.built) {
      this.fz = deepFreeze(JSON.parse(this.js))
      this.built = true
    }
    return this.fz
  }
  /** A new, unfrozen copy of the known state, made for one call of `hydrate`. */
  copy(): any {
    return JSON.parse(this.js)
  }
}

/** Slot content of a `reference` field: the id, and the target instance (null only while a received batch is applied). */
export class RRec {
  constructor(readonly id: string, public target: ModelNode | null) {}
}

/** A reference accepts `null` when it is `nullify` (or wrapped in `nullable`). */
export function refNullable(r: RT): boolean {
  r = resolve(r)
  return r.kind === 'nullable' || r.options?.onDelete === 'nullify'
}

/** The type of a leaf field with `nullable` removed. */
export function leafType(r: RT): RT {
  r = resolve(r)
  return r.kind === 'nullable' ? resolve(r.inner) : r
}

/** Net equality of two values of a leaf field (frozen with `compare: 'content'` compares the JSON). */
export function sameLeaf(r: RT, a: any, b: any): boolean {
  if (Object.is(a, b)) return true
  const l = leafType(r)
  // the records of a reference, a custom object and a date are objects: a primitive goes straight to the frozen test
  if (typeof a === 'object' && a !== null) {
    if (l.kind === 'reference') return a instanceof RRec && b instanceof RRec && a.id === b.id
    if (l.kind === 'custom') return a instanceof CRec && b instanceof CRec && a.js === b.js
    if (l.kind === 'date') return a instanceof CrafterDate && b instanceof CrafterDate && a.getTime() === b.getTime()
  }
  return l.kind === 'frozen' && l.options?.compare === 'content' && JSON.stringify(a) === JSON.stringify(b)
}

/** The wire form (and user snapshot) of a leaf value. */
export function leafWire(r: RT, v: any): any {
  const l = leafType(r)
  if (l.kind === 'opaque') return v === null ? null : { $opaque: l.name }
  // the records of a reference, a custom object and a date are objects: null and the primitives are their own wire form
  if (v === null || typeof v !== 'object') return v
  if (l.kind === 'reference') return { $ref: v.id }
  if (l.kind === 'custom') return { $custom: l.name, state: v.state }
  if (l.kind === 'date') return dateToForm(v)
  return v
}

/** Indexes (in `a`, distinct values in 0..a.length-1) of an increasing subsequence of maximal total weight. */
export function wlis(a: number[], w: number[]): Set<number> {
  const n = a.length
  const best: number[] = new Array(n + 1).fill(0)
  const at: number[] = new Array(n + 1).fill(-1)
  const prev: number[] = new Array(n).fill(-1)
  const total: number[] = new Array(n).fill(0)
  for (let i = 0; i < n; i++) {
    // best chain ending on a rank below a[i]
    let bw = 0
    let bi = -1
    for (let x = a[i]; x > 0; x -= x & -x) {
      if (best[x] > bw) {
        bw = best[x]
        bi = at[x]
      }
    }
    total[i] = bw + w[i]
    prev[i] = bi
    for (let x = a[i] + 1; x <= n; x += x & -x) {
      if (total[i] > best[x]) {
        best[x] = total[i]
        at[x] = i
      }
    }
  }
  let k = -1
  let top = 0
  for (let i = 0; i < n; i++) {
    if (total[i] > top) {
      top = total[i]
      k = i
    }
  }
  const out = new Set<number>()
  while (k >= 0) {
    out.add(k)
    k = prev[k]
  }
  return out
}

/** Indexes (in `a`) of a longest increasing subsequence. */
export function lis(a: number[]): Set<number> {
  const tails: number[] = []
  const prev: number[] = new Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (a[tails[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tails[lo - 1]
    tails[lo] = i
  }
  const out = new Set<number>()
  let k = tails.length ? tails[tails.length - 1] : -1
  while (k >= 0) {
    out.add(k)
    k = prev[k]
  }
  return out
}
