/**
 * The item value of an item wire (spec/VIEWS.md, FN2), derived at the first need and, when it is another object than the
 * wire, kept by the wire it comes from (SR5): a wire that no patch touched, the whole item or a part of it, gives the
 * very same value. A wire that is its own value is not recorded. A wire held by the engine is, once `feed` has returned,
 * frozen and never rewritten (SR4), which is what makes the wire a key.
 */

/** A member of a record, `__proto__` included: a key of a map is any text. */
export function put(out: Record<string, unknown>, key: string, value: unknown): void {
  if (key === '__proto__') Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
  else out[key] = value
}

const values = new WeakMap<object, unknown>()

export function itemValue(wire: unknown): unknown {
  if (wire === null || typeof wire !== 'object') return wire
  let value = values.get(wire)
  if (value === undefined) {
    value = derive(wire as Record<string, any>)
    if (value !== wire) values.set(wire, value)
  }
  return value
}

function derive(wire: Record<string, any>): unknown {
  if (Array.isArray(wire.$list)) return Object.freeze(wire.$list.map((c: any) => itemValue(c.value)))
  if (Array.isArray(wire.$set)) return Object.freeze(wire.$set.slice())
  if (Array.isArray(wire.$map)) {
    const record: Record<string, unknown> = {}
    for (const c of wire.$map) put(record, c.$key, itemValue(c.value))
    return Object.freeze(record)
  }
  // a reference, an opaque, a custom: itself
  if (typeof wire.$id !== 'string') return wire
  const keys = Object.keys(wire)
  // an object that holds only what converts to itself is its own value: nothing is built for it. `same` counts the
  // leading members found to be their own value
  let same = 0
  if (wire.$nullable === undefined && wire.$added === undefined) {
    while (same < keys.length && itemValue(wire[keys[same]]) === wire[keys[same]]) same++
    if (same === keys.length) return wire
  }
  const out: Record<string, unknown> = {}
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]
    if (k === '$nullable' || k === '$added') continue
    put(out, k, i < same ? wire[k] : itemValue(wire[k]))
  }
  if (Array.isArray(wire.$added)) for (const c of wire.$added) put(out, c.$key, itemValue(c.value))
  return Object.freeze(out)
}
