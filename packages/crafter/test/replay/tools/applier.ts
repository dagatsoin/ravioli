/**
 * Reference applier: applies the Crafter patch format (see spec/API.md, section 6) to a JSON copy of the
 * wire form. It is deliberately strict: anything the emission rule forbids throws, so a wrong batch is
 * caught here and not silently repaired. It needs no schema: the wire form is self-describing.
 *
 * It does not import the core.
 */

export type Wire = any

export type Patch =
  | { op: 'add'; path: string; value: Wire; after?: string | null; keys?: 'number' }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: Wire }
  | { op: 'move'; from: string; path: string; after?: string | null; keys?: 'number' }
  | { op: 'reorder'; path: string; order: string[] }

export class PatchError extends Error {}

// ---------------------------------------------------------------------------------------------------
// pointers

export function escapeSegment(s: string): string {
  return s.replace(/~/g, '~0').replace(/\//g, '~1')
}

export function unescapeSegment(s: string): string {
  return s.replace(/~1/g, '/').replace(/~0/g, '~')
}

export function pointer(...segments: string[]): string {
  return segments.map(s => '/' + escapeSegment(s)).join('')
}

export function parsePointer(path: string): string[] {
  if (path === '') return []
  if (path[0] !== '/') throw new PatchError(`path must start with "/": ${path}`)
  return path.slice(1).split('/').map(unescapeSegment)
}

// ---------------------------------------------------------------------------------------------------
// wire kinds

const isObj = (v: any): boolean => v !== null && typeof v === 'object' && !Array.isArray(v)
export const isModelWire = (v: any): boolean => isObj(v) && typeof v.$id === 'string'
export const isListWire = (v: any): boolean => isObj(v) && Array.isArray(v.$list)
export const isMapWire = (v: any): boolean => isObj(v) && Array.isArray(v.$map)
export const isSetWire = (v: any): boolean => isObj(v) && Array.isArray(v.$set)
/** A node is something that has an identity of its own and is attached or detached as a whole. */
export const isNodeWire = (v: any): boolean =>
  isModelWire(v) || isListWire(v) || isMapWire(v) || isSetWire(v)

const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)))

function fail(message: string): never {
  throw new PatchError(message)
}

/**
 * Choice 56: a map that carries `$keys: 'number'` holds the texts of finite numbers in their canonical form
 * (`String(Number(k)) === k`: not `01`, `1.0`, `-0`, `NaN`, `abc`, nor the empty text). The segment, `after` and the keys of
 * an `order` of such a map are checked; `$keys` itself stays beside `$map` through every operation (the operations
 * splice `$map` in place) and the user snapshot ignores it.
 */
function checkNumberKey(map: Wire, key: string, where: string): void {
  if (map.$keys !== 'number') return
  const n = Number(key)
  if (key === '' || !Number.isFinite(n) || String(n) !== key) fail(`"${key}" is not the canonical text of a finite number (map with number keys at ${where})`)
}

// ---------------------------------------------------------------------------------------------------
// navigation

/**
 * Choice 57, objects of `observable()`: a segment of a model wire that is not a member is looked up in `$added`, an ordered
 * array of `{ $key, value }` cells (the added keys of the object, emitted as the keys of a map are). It is absent when empty.
 */
const isMember = (model: Wire, seg: string): boolean => seg[0] !== '$' && Object.prototype.hasOwnProperty.call(model, seg)
const addedCell = (model: Wire, seg: string): any =>
  seg[0] !== '$' && Array.isArray(model.$added) ? model.$added.find((c: any) => c.$key === seg) : undefined

function child(parent: Wire, seg: string, where: string): Wire {
  if (isModelWire(parent)) {
    if (isMember(parent, seg)) return parent[seg]
    const cell = addedCell(parent, seg)
    if (!cell) fail(`no field "${seg}" at ${where}`)
    return cell.value
  }
  if (isListWire(parent)) {
    const cell = parent.$list.find((c: any) => c.$id === seg)
    if (!cell) fail(`no list element "${seg}" at ${where}`)
    return cell.value
  }
  if (isMapWire(parent)) {
    checkNumberKey(parent, seg, where)
    const cell = parent.$map.find((c: any) => c.$key === seg)
    if (!cell) fail(`no map key "${seg}" at ${where}`)
    return cell.value
  }
  return fail(`cannot descend into a leaf or a set with "${seg}" at ${where}`)
}

function descend(root: Wire, segs: string[]): Wire {
  let cur = root
  segs.forEach((seg, i) => {
    cur = child(cur, seg, '/' + segs.slice(0, i).join('/'))
  })
  return cur
}

function indexAfter(items: any[], keyOf: (x: any) => any, after: string | null | undefined, where: string): number {
  if (after === undefined) fail(`"after" is required when inserting into a collection (${where})`)
  if (after === null) return 0
  const i = items.findIndex(x => String(keyOf(x)) === after)
  if (i < 0) fail(`"after" element "${after}" is not in the collection (${where})`)
  return i + 1
}

/** Puts `value` in the slot `seg` of `parent`. The slot must be empty (a model field holding null, or an absent key). */
function place(parent: Wire, seg: string, value: Wire, after: string | null | undefined, where: string): void {
  if (isModelWire(parent)) {
    if (seg[0] === '$') fail(`no field "${seg}" at ${where}`)
    if (!Object.prototype.hasOwnProperty.call(parent, seg)) {
      // an added key (choice 57): a leaf or a node, `after` is required, `$added` is created when absent
      if (addedCell(parent, seg)) fail(`added key "${seg}" already exists at ${where}`)
      if (after === undefined) fail(`"after" is required when adding a key to an object (${where}/${seg})`)
      if (after !== null && typeof after !== 'string') fail(`bad "after" at ${where}`)
      const cells: any[] = Array.isArray(parent.$added) ? parent.$added : (parent.$added = [])
      cells.splice(indexAfter(cells, c => c.$key, after, where), 0, { $key: seg, value })
      return
    }
    if (parent[seg] !== null) fail(`field "${seg}" is not empty at ${where}`)
    if (!isNodeWire(value)) fail(`only a node can be added to a model field, got a leaf at ${where}/${seg}`)
    parent[seg] = value
    return
  }
  if (after !== undefined && after !== null && typeof after !== 'string') fail(`bad "after" at ${where}`)
  if (isListWire(parent)) {
    if (parent.$list.some((c: any) => c.$id === seg)) fail(`list element "${seg}" already exists at ${where}`)
    if (isModelWire(value) && value.$id !== seg) fail(`id mismatch: path says "${seg}", node says "${value.$id}"`)
    parent.$list.splice(indexAfter(parent.$list, c => c.$id, after, where), 0, { $id: seg, value })
    return
  }
  if (isMapWire(parent)) {
    checkNumberKey(parent, seg, where)
    if (typeof after === 'string') checkNumberKey(parent, after, where)
    if (parent.$map.some((c: any) => c.$key === seg)) fail(`map key "${seg}" already exists at ${where}`)
    parent.$map.splice(indexAfter(parent.$map, c => c.$key, after, where), 0, { $key: seg, value })
    return
  }
  if (isSetWire(parent)) {
    if (parent.$set.some((v: any) => String(v) === seg)) fail(`set value "${seg}" already exists at ${where}`)
    if (isObj(value) || Array.isArray(value) || String(value) !== seg) fail(`set value ${JSON.stringify(value)} does not match segment "${seg}"`)
    parent.$set.splice(indexAfter(parent.$set, v => v, after, where), 0, value)
    return
  }
  fail(`cannot add into a leaf at ${where}`)
}

/** Takes the content of slot `seg` out of `parent` and returns it. */
function take(parent: Wire, seg: string, where: string): Wire {
  if (isModelWire(parent)) {
    if (!isMember(parent, seg) && addedCell(parent, seg)) {
      // an added key goes away whole, a leaf as well as a node; `$added` is deleted when it empties
      const i = parent.$added.findIndex((c: any) => c.$key === seg)
      const taken = parent.$added.splice(i, 1)[0].value
      if (parent.$added.length === 0) delete parent.$added
      return taken
    }
    const v = child(parent, seg, where)
    if (!isNodeWire(v)) fail(`cannot remove or move a leaf field "${seg}" at ${where} (leaves use replace)`)
    parent[seg] = null
    return v
  }
  if (isListWire(parent)) {
    const i = parent.$list.findIndex((c: any) => c.$id === seg)
    if (i < 0) fail(`no list element "${seg}" at ${where}`)
    return parent.$list.splice(i, 1)[0].value
  }
  if (isMapWire(parent)) {
    checkNumberKey(parent, seg, where)
    const i = parent.$map.findIndex((c: any) => c.$key === seg)
    if (i < 0) fail(`no map key "${seg}" at ${where}`)
    return parent.$map.splice(i, 1)[0].value
  }
  if (isSetWire(parent)) {
    const i = parent.$set.findIndex((v: any) => String(v) === seg)
    if (i < 0) fail(`no set value "${seg}" at ${where}`)
    return parent.$set.splice(i, 1)[0]
  }
  return fail(`cannot take from a leaf at ${where}`)
}

// ---------------------------------------------------------------------------------------------------
// public

/** Applies the patches to a deep copy of `wire` and returns the copy. Throws PatchError on any violation. */
export function applyPatches(wire: Wire, patches: readonly Patch[]): Wire {
  const root = clone(wire)
  const limbo = new Map<string, Wire>()

  const split = (path: string): { parentSegs: string[]; seg: string; limbo: boolean } => {
    const segs = parsePointer(path)
    if (segs.length === 0) fail('the root cannot be patched')
    if (segs[0] === '$limbo') {
      if (segs.length !== 2) fail(`bad limbo path ${path}`)
      return { parentSegs: [], seg: segs[1], limbo: true }
    }
    return { parentSegs: segs.slice(0, -1), seg: segs[segs.length - 1], limbo: false }
  }

  const putAt = (path: string, value: Wire, after: string | null | undefined): void => {
    const t = split(path)
    if (t.limbo) {
      if (limbo.has(t.seg)) fail(`limbo slot ${t.seg} is already used`)
      limbo.set(t.seg, value)
      return
    }
    place(descend(root, t.parentSegs), t.seg, value, after, '/' + t.parentSegs.join('/'))
  }

  /** choice 57 and 59: the first patch that brings a key into a map fixes number keys; the map must have neither element nor `$keys`. */
  const fixNumberKeys = (p: { op: string; path: string; keys?: unknown }): void => {
    if (p.keys !== 'number') fail(`unknown keys kind "${String(p.keys)}"`)
    const target = descend(root, split(p.path).parentSegs)
    if (!isMapWire(target)) fail(`keys: 'number' on a ${p.op} that is not into a map (${p.path})`)
    if (target.$map.length > 0 || target.$keys !== undefined) fail(`keys: 'number' on a map that already has elements or a kind (${p.path})`)
    target.$keys = 'number'
  }

  const takeAt = (path: string): Wire => {
    const t = split(path)
    if (t.limbo) {
      if (!limbo.has(t.seg)) fail(`limbo slot ${t.seg} is empty`)
      const v = limbo.get(t.seg)
      limbo.delete(t.seg)
      return v
    }
    return take(descend(root, t.parentSegs), t.seg, '/' + t.parentSegs.join('/'))
  }

  // Identity rules of one batch (the emission rule never breaks them): a node id that is removed is never added
  // again (that would be a move), and nothing is patched at or under a node that the same batch adds (the add
  // already carries the final state, nested ids included).
  const removedIds = new Set<string>()
  const addedIds = new Set<string>()
  const addedPaths: string[] = []
  const idsIn = (wire: Wire, into: Set<string>): void => {
    if (Array.isArray(wire)) wire.forEach(x => idsIn(x, into))
    else if (wire !== null && typeof wire === 'object') {
      if (typeof wire.$id === 'string') into.add(wire.$id)
      for (const k of Object.keys(wire)) if (k !== '$custom' && k !== 'state') idsIn(wire[k], into)
    }
  }
  // A node that waited in the limbo and was placed by a move is not part of what an `add` carries (the add holds
  // the final state without the waiting nodes): patches at or under its final path are legitimate, even when that
  // path lies under a node added by the same batch.
  const carved: string[] = []
  const covers = (root: string, path: string): boolean => path === root || path.startsWith(root + '/')
  const underAdded = (path: string): boolean =>
    addedPaths.some(a => covers(a, path) && !carved.some(c => c.startsWith(a + '/') && covers(c, path)))

  for (const p of patches) {
    // the destination of a move out of the limbo is the one place where something may enter a newborn node
    const fromLimbo = p.op === 'move' && parsePointer(p.from)[0] === '$limbo'
    for (const touched of p.op === 'move' ? (fromLimbo ? [p.from] : [p.from, p.path]) : [p.path]) {
      if (underAdded(touched)) fail(`${p.op} at or under a node added by the same batch: ${touched}`)
    }
    switch (p.op) {
      case 'add': {
        if (split(p.path).limbo) fail('add into the limbo')
        const ids = new Set<string>()
        idsIn(p.value, ids)
        for (const id of ids) {
          if (removedIds.has(id)) fail(`id "${id}" is removed and added again in one batch (use a move)`)
          addedIds.add(id)
        }
        if (p.keys !== undefined) fixNumberKeys(p)
        putAt(p.path, clone(p.value), p.after)
        addedPaths.push(p.path)
        break
      }
      case 'remove': {
        if (split(p.path).limbo) fail('remove from the limbo')
        const gone = takeAt(p.path)
        const ids = new Set<string>()
        idsIn(gone, ids)
        for (const id of ids) {
          if (addedIds.has(id)) fail(`id "${id}" is added and removed in one batch`)
          removedIds.add(id)
        }
        break
      }
      case 'move': {
        const taken = takeAt(p.from)
        if (p.keys !== undefined) fixNumberKeys(p)
        putAt(p.path, taken, p.after)
        if (fromLimbo) carved.push(p.path)
        break
      }
      case 'replace': {
        const t = split(p.path)
        if (t.limbo) fail('replace in the limbo')
        const parent = descend(root, t.parentSegs)
        const where = '/' + t.parentSegs.join('/')
        const current = child(parent, t.seg, where)
        if (isNodeWire(current) || isNodeWire(p.value)) {
          // choice 62 (spec/API.md section 6, "Replacing a node"): a node wire replaces the node a MODEL FIELD holds, and nothing else
          if (!isModelWire(parent) || !isMember(parent, t.seg)) fail(`replace of a node only applies to a model field (${p.path})`)
          if (!isModelWire(current)) fail(`replace of a node: ${p.path} holds no model node (an empty field takes an add)`)
          if (!isModelWire(p.value)) fail(`replace of a node: the value is not a model wire (${p.path})`)
          const live = new Set<string>()
          idsIn(root, live)
          for (const w of limbo.values()) idsIn(w, live)
          const mine = new Set<string>()
          idsIn(p.value, mine)
          for (const id of mine) {
            if (live.has(id)) fail(`replace: id "${id}" is held by an instance alive at that point (${p.path})`)
            if (removedIds.has(id)) fail(`id "${id}" is removed and added again in one batch (${p.path})`)
            addedIds.add(id)
          }
          const gone = new Set<string>()
          idsIn(current, gone)
          for (const id of gone) {
            if (addedIds.has(id)) fail(`id "${id}" is added and removed in one batch`)
            removedIds.add(id)
          }
          parent[t.seg] = clone(p.value)
          addedPaths.push(p.path)
          break
        }
        if (isModelWire(parent)) {
          if (isMember(parent, t.seg)) parent[t.seg] = clone(p.value)
          else addedCell(parent, t.seg).value = clone(p.value)
        } else if (isListWire(parent)) parent.$list.find((c: any) => c.$id === t.seg).value = clone(p.value)
        else if (isMapWire(parent)) parent.$map.find((c: any) => c.$key === t.seg).value = clone(p.value)
        else fail(`cannot replace inside ${where}`)
        break
      }
      case 'reorder': {
        // spec/API.md section 6, "Applying a reorder": a list, a map or a set (not the root, not the limbo), an array of
        // strings that is exactly the keys the collection holds at that point (each once). The applier checks neither
        // the threshold nor that the order really changes.
        const segs = parsePointer(p.path)
        if (segs.length === 0) fail('reorder: the root is not a collection')
        if (segs[0] === '$limbo') fail('reorder: not applicable to the limbo')
        const target = descend(root, segs)
        const order: unknown = p.order
        if (!Array.isArray(order) || order.some(k => typeof k !== 'string')) fail(`reorder: order must be an array of strings (${p.path})`)
        const keys: string[] = order as string[]
        const wireOfTarget = target
        let entries: any[]
        let keyOf: (e: any) => string
        if (isModelWire(wireOfTarget) && Array.isArray(wireOfTarget.$added)) { entries = wireOfTarget.$added; keyOf = (e: any) => e.$key } // the added keys of an object (choice 57)
        else if (isListWire(wireOfTarget)) { entries = wireOfTarget.$list; keyOf = (e: any) => e.$id }
        else if (isMapWire(wireOfTarget)) { entries = wireOfTarget.$map; keyOf = (e: any) => e.$key }
        else if (isSetWire(wireOfTarget)) { entries = wireOfTarget.$set; keyOf = (e: any) => String(e) }
        else return fail(`reorder: ${p.path} is not a list, a map or a set`)
        if (isMapWire(wireOfTarget)) for (const k of keys) checkNumberKey(wireOfTarget, k, p.path)
        if (keys.length !== entries.length) fail(`reorder: order holds ${keys.length} key(s), the collection ${entries.length} (${p.path})`)
        const byKey = new Map<string, any>(entries.map((e: any) => [keyOf(e), e]))
        const seen = new Set<string>()
        for (const k of keys) {
          if (!byKey.has(k)) fail(`reorder: unknown key "${k}" (${p.path})`)
          if (seen.has(k)) fail(`reorder: key "${k}" twice (${p.path})`)
          seen.add(k)
        }
        entries.splice(0, entries.length, ...keys.map(k => byKey.get(k)))
        break
      }
      default:
        fail(`unknown op ${(p as any).op}`)
    }
  }
  if (limbo.size > 0) fail(`limbo is not empty at the end of the batch: ${Array.from(limbo.keys()).join(', ')}`)
  return root
}

/** Wire form to user snapshot: no ids, collections unwrapped. Leaves (including markers) are kept as they are. */
export function toUserSnapshot(wire: Wire): any {
  if (isModelWire(wire)) {
    const out: any = {}
    for (const k of Object.keys(wire)) if (k !== '$id' && k !== '$nullable' && k !== '$added') out[k] = toUserSnapshot(wire[k])
    // choice 57: the added keys come as plain members after the fields
    if (Array.isArray(wire.$added)) for (const c of wire.$added) out[c.$key] = toUserSnapshot(c.value)
    return out
  }
  if (isListWire(wire)) return wire.$list.map((c: any) => toUserSnapshot(c.value))
  if (isMapWire(wire)) {
    const out: any = {}
    for (const c of wire.$map) out[c.$key] = toUserSnapshot(c.value)
    return out
  }
  if (isSetWire(wire)) return wire.$set.slice()
  return wire
}

function canonical(v: any, ignoreOpaque: boolean): any {
  if (Array.isArray(v)) return v.map(x => canonical(x, ignoreOpaque))
  if (v !== null && typeof v === 'object') {
    const keys = Object.keys(v)
    if (ignoreOpaque && keys.length === 1 && keys[0] === '$opaque') return { $opaque: '*' }
    const out: any = {}
    for (const k of keys.sort()) out[k] = canonical(v[k], ignoreOpaque)
    return out
  }
  return v
}

/** Canonical string of a wire form. `$opaque` markers are replaced by a constant: opaque fields are out of the fingerprint. */
export function fingerprint(wire: Wire): string {
  return JSON.stringify(canonical(wire, true))
}

/** Same canonical string but opaque markers kept (used with the identity tags of the harness). */
export function fullPrint(wire: Wire): string {
  return JSON.stringify(canonical(wire, false))
}
