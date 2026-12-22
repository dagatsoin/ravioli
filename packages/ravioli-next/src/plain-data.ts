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
 * The fault of the payload of the mutation (`at` starts with 'payload'), or undefined when it is plain data. The caller has seen
 * that `mutation` is a mutation (an object whose `type` is a string); nothing else of it is read (A2-P9).
 */
export function plainFault(mutation: object, payload?: unknown): PlainFault | undefined {
  // A2-P9: only `payload` is read (by the caller, who gives it); the carrier object is not examined (no keys, no prototype).
  const value = arguments.length > 1 ? payload : (mutation as { payload?: unknown }).payload
  if (typeof value !== 'object') {
    if (value === undefined) return undefined // a mutation without payload
    const found = scalarFault(value)
    return found === undefined ? undefined : { at: ['payload'], found }
  }
  if (value === null) return undefined
  // `above` and `trail` are shared by every instance: a payload getter that calls another instance breaks A2-D1/D3.
  // Emptied at the head and in the `finally`, so a throw (a getter, a stack overflow) leaves nothing held.
  above.length = 0
  trail.length = 0
  try {
    const found = walk(value)
    if (found === undefined) return undefined
    const keys = trail
    trail = [] // a new list: the finally empties that one, not the keys handed back
    keys.push('payload')
    return { at: keys.reverse(), found }
  } finally {
    above.length = 0
    trail.length = 0
  }
}
