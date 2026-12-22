/**
 * The check of A2-P5 and A2-P6 (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2"): a mutation is plain data that goes through JSON unchanged.
 * It reads and writes nothing: no freeze, no copy of what it walks. A primitive costs one `typeof`; an object costs one walk, with
 * an array of the keys down to the value (no allocation but its growth) and the list of the objects being walked, for a cycle.
 */

export interface PlainFault { at: Array<string | number>; found: string }

const OBJECT_PROTO = Object.prototype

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
      return Number.isFinite(v) ? undefined : String(v)
    case 'undefined': return 'undefined'
    case 'function': return 'function'
    case 'symbol': return 'symbol'
    default: return 'bigint' // the only type left but `object`, which the callers have dealt with
  }
}

/** The word for `v` when it is not plain data (undefined when it is); `path` holds the keys down to `v`, `above` the objects being walked. */
function fault(v: unknown, path: Array<string | number>, above: object[]): string | undefined {
  if (typeof v !== 'object') return scalarFault(v)
  if (v === null) return undefined
  const o = v as object
  if (above.indexOf(o) >= 0) return 'cycle'
  above.push(o)
  let found: string | undefined
  if (Array.isArray(o)) {
    if (Object.getPrototypeOf(o) !== Array.prototype) found = nameOf(o)
    else {
      const names = Object.getOwnPropertyNames(o)
      // a plain array owns its indices (all of them, a hole being refused below) and `length`: any other name is an own key
      if (names.length > o.length + 1) {
        for (const k of names) {
          if (k !== 'length' && !(String(Number(k) >>> 0) === k && Number(k) < o.length)) { found = `array with own key "${k}"`; break }
        }
      }
      for (let i = 0; i < o.length && found === undefined; i++) {
        path.push(i)
        found = i in o ? fault(o[i], path, above) : 'hole'
        if (found === undefined) path.pop()
      }
    }
  } else {
    const proto = Object.getPrototypeOf(o)
    if (proto !== OBJECT_PROTO && proto !== null) found = nameOf(o)
    else {
      const keys = Object.keys(o)
      for (let i = 0; i < keys.length && found === undefined; i++) {
        const value = (o as Record<string, unknown>)[keys[i]]
        if (value === undefined) continue // a member whose value is undefined is read as absent
        path.push(keys[i])
        found = fault(value, path, above)
        if (found === undefined) path.pop()
      }
    }
  }
  above.pop()
  return found
}

/**
 * The first member of the mutation (`payload` or any other than `type`) that is not plain data, or undefined. The caller has seen
 * that `mutation` is a mutation (an object whose `type` is a string).
 */
export function plainFault(mutation: object): PlainFault | undefined {
  const m = mutation as Record<string, unknown>
  const top = Object.getPrototypeOf(mutation)
  if (top !== OBJECT_PROTO && top !== null) return { at: [], found: nameOf(mutation) }
  for (const key in m) {
    if (key === 'type' || !Object.prototype.hasOwnProperty.call(m, key)) continue
    const value = m[key]
    if (value === undefined) continue
    if (typeof value !== 'object') {
      // a primitive is judged here, with no array made
      const found = scalarFault(value)
      if (found !== undefined) return { at: [key], found }
      continue
    }
    if (value === null) continue
    const path: Array<string | number> = [key]
    const found = fault(value, path, [mutation])
    if (found !== undefined) return { at: path, found }
  }
  return undefined
}
