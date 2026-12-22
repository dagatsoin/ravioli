/**
 * The check of A2-P5, A2-P6 and A2-P8 (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2"): a mutation is plain data that goes through JSON
 * unchanged. It reads and writes nothing: no freeze, no copy of what it walks.
 *
 * Cost: a primitive is one `typeof` (no allocation); an array is one read of its prototype and one `i in arr` per index (its keys are
 * never listed); an object is one `for...in` pass with an own-property guard (no array of keys made). The path of a fault is not kept
 * while walking: the keys are put in `trail` on the way back out of the recursion, so a mutation that is fine builds no path at all.
 * The objects being walked sit in one list, for a cycle, searched by a plain loop.
 */

export interface PlainFault { at: Array<string | number>; found: string }

const OBJECT_PROTO = Object.prototype
const ARRAY_PROTO = Array.prototype
const hasOwn = Object.prototype.hasOwnProperty
const getProto = Object.getPrototypeOf
const isArray = Array.isArray

/** The keys from the culprit up to the mutation (reversed when the fault is returned); the objects being walked. Used synchronously. */
let trail: Array<string | number> = []
let above: object[] = []

/** What an object that is not plain is called: the name of its class. */
function nameOf(v: object): string {
  const ctor = (v as { constructor?: unknown }).constructor
  const name = typeof ctor === 'function' ? ctor.name : ''
  return name === '' ? 'object' : name
}

/** The word for a value that is not an object, when it is not plain data (undefined when it is): one `typeof`, no allocation. */
function scalarFault(v: unknown): string | undefined {
  switch (typeof v) {
    case 'string':
    case 'boolean':
      return undefined
    case 'number':
      return v - v === 0 ? undefined : String(v) // NaN and the infinities: v - v is NaN
    case 'undefined': return 'undefined'
    case 'function': return 'function'
    case 'symbol': return 'symbol'
    default: return 'bigint' // the only type left but `object`, which the callers have dealt with
  }
}

/** The word for the object `o` (not null) when it is not plain data (undefined when it is); on a fault `trail` holds the keys below `o`. */
function walk(o: object): string | undefined {
  const depth = above.length
  for (let i = 0; i < depth; i++) if (above[i] === o) return 'cycle'
  if (isArray(o)) {
    if (getProto(o) !== ARRAY_PROTO) return nameOf(o)
    above.push(o)
    const list = o as unknown[]
    const n = list.length
    for (let i = 0; i < n; i++) {
      if (!(i in list)) { trail.push(i); above.pop(); return 'hole' }
      const v = list[i]
      const t = typeof v
      if (t === 'string' || t === 'boolean') continue
      let found: string | undefined
      if (t === 'object') {
        if (v === null) continue
        found = walk(v as object)
      } else found = scalarFault(v)
      if (found !== undefined) { trail.push(i); above.pop(); return found }
    }
    above.pop()
    return undefined
  }
  const proto = getProto(o)
  if (proto !== OBJECT_PROTO && proto !== null) return nameOf(o)
  above.push(o)
  for (const k in o) {
    if (!hasOwn.call(o, k)) continue
    const v = (o as Record<string, unknown>)[k]
    const t = typeof v
    if (t === 'string' || t === 'boolean') continue
    let found: string | undefined
    if (t === 'object') {
      if (v === null) continue
      found = walk(v as object)
    } else if (t === 'undefined') continue // a member whose value is undefined is read as absent
    else found = scalarFault(v)
    if (found !== undefined) { trail.push(k); above.pop(); return found }
  }
  above.pop()
  return undefined
}

/**
 * The first member of the mutation (`payload` or any other than `type`) that is not plain data, or undefined. The caller has seen
 * that `mutation` is a mutation (an object whose `type` is a string).
 */
export function plainFault(mutation: object): PlainFault | undefined {
  const top = getProto(mutation)
  if (top !== OBJECT_PROTO && top !== null) return { at: [], found: nameOf(mutation) }
  const m = mutation as Record<string, unknown>
  // `above` and `trail` are shared by every instance: a payload getter that calls another instance breaks A2-D1/D3.
  // Emptied at the head and in the `finally`, so a throw (a getter, a stack overflow) leaves nothing held.
  above.length = 0
  trail.length = 0
  try {
    for (const key in m) {
      if (key === 'type' || !hasOwn.call(m, key)) continue
      const value = m[key]
      const t = typeof value
      if (t === 'string' || t === 'boolean' || t === 'undefined') continue
      let found: string | undefined
      if (t === 'object') {
        if (value === null) continue
        above[0] = mutation
        found = walk(value as object)
        if (found !== undefined) {
          const keys = trail
          trail = [] // a new list: the finally empties that one, not the keys handed back
          keys.push(key)
          return { at: keys.reverse(), found }
        }
      } else {
        found = scalarFault(value)
        if (found !== undefined) return { at: [key], found }
      }
    }
    return undefined
  } finally {
    above.length = 0
    trail.length = 0
  }
}
