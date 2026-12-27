/**
 * The wire form (Crafter's API.md, section 6) as the copy reads and rewrites it. A wire given to the engine is frozen
 * and never written (SR4): every edit here answers a new object that shares what it does not touch.
 */
import { badRoute, unknownKey } from './errors'

export const isRecord = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)

export const isCollectionWire = (v: unknown): boolean => isRecord(v) && (Array.isArray(v.$list) || Array.isArray(v.$map))

export const unescapeSegment = (s: string): string => (s.indexOf('~') < 0 ? s : s.replace(/~1/g, '/').replace(/~0/g, '~'))

/** The segments of a pointer that starts with `/`. */
export const segmentsOf = (pointer: string): string[] => pointer.slice(1).split('/').map(unescapeSegment)

export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) for (let i = 0; i < value.length; i++) deepFreeze(value[i])
  else for (const k in value) deepFreeze(value[k])
  return Object.freeze(value)
}

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const isMember = (node: Record<string, any>, seg: string): boolean => seg[0] !== '$' && own(node, seg)

type Cells = 'list' | 'map' | 'set' | null
const cellsOf = (node: Record<string, any>): Cells =>
  Array.isArray(node.$list) ? 'list' : Array.isArray(node.$map) ? 'map' : Array.isArray(node.$set) ? 'set' : null

const indexIn = (node: Record<string, any>, kind: Cells, seg: string): number =>
  kind === 'list' ? node.$list.findIndex((c: any) => c.$id === seg)
    : kind === 'map' ? node.$map.findIndex((c: any) => c.$key === seg)
      : node.$set.findIndex((v: any) => String(v) === seg)

const addedIndex = (node: Record<string, any>, seg: string): number =>
  seg[0] !== '$' && Array.isArray(node.$added) ? node.$added.findIndex((c: any) => c.$key === seg) : -1

/** What sits under `seg` of a node, or `undefined`. */
function childOf(node: unknown, seg: string): unknown {
  if (!isRecord(node)) return undefined
  const kind = cellsOf(node)
  if (kind === 'set') return undefined
  if (kind !== null) {
    const i = indexIn(node, kind, seg)
    return i < 0 ? undefined : (kind === 'list' ? node.$list : node.$map)[i].value
  }
  if (isMember(node, seg)) return node[seg]
  const i = addedIndex(node, seg)
  return i < 0 ? undefined : node.$added[i].value
}

/** SR9: the wire found down a path, or `undefined`. */
export function wireAt(wire: unknown, path: string): unknown {
  if (path === '') return wire
  if (path[0] !== '/') return undefined
  let cur = wire
  for (const seg of segmentsOf(path)) {
    cur = childOf(cur, seg)
    if (cur === undefined) return undefined
  }
  return cur
}

/** A new array of cells under `field`, edited, frozen, on the copy `node`. */
function editCells(node: Record<string, any>, field: string, edit: (cells: any[]) => void): void {
  const cells: any[] = node[field] === undefined ? [] : node[field].slice()
  edit(cells)
  node[field] = Object.freeze(cells)
}

/** An edit of a node: a module function, so that none is made per patch; `seg`, `a` and `b` are what it works with. */
export type Edit<A, B> = (target: Record<string, any>, seg: string, a: A, b: B) => unknown

/** The node `edit` is applied to must be one. */
export function editTarget(node: unknown): Record<string, any> {
  if (!isRecord(node)) throw unknownKey('the path leads to a leaf')
  return node
}

/** The node found down `segs` from `node` replaced by what `edit` makes of it; the branch down to it is made anew. */
export function editAt<A, B>(
  node: unknown, segs: readonly string[], from: number, to: number, edit: Edit<A, B>, last: string, a: A, b: B,
): unknown {
  if (from === to) return edit(editTarget(node), last, a, b)
  const seg = segs[from]
  const child = childOf(node, seg)
  if (child === undefined) throw unknownKey(`nothing under "${seg}"`)
  const next = editAt(child, segs, from + 1, to, edit, last, a, b)
  const parent = node as Record<string, any>
  const copy: Record<string, any> = { ...parent }
  putChild(copy, seg, next)
  return Object.freeze(copy)
}

/** Sets an existing child of the (not yet frozen) copy `node`. */
function putChild(node: Record<string, any>, seg: string, value: unknown): void {
  const kind = cellsOf(node)
  if (kind === 'list' || kind === 'map') {
    const field = kind === 'list' ? '$list' : '$map'
    node[field] = withValue(node[field], indexIn(node, kind, seg), value)
  } else if (isMember(node, seg)) node[seg] = value
  else node.$added = withValue(node.$added, addedIndex(node, seg), value)
}

/** A new frozen array of cells whose cell `i` holds `value`. */
function withValue(cells: readonly any[], i: number, value: unknown): readonly any[] {
  const out = cells.slice()
  out[i] = Object.freeze({ ...out[i], value })
  return Object.freeze(out)
}

/** The position that follows `after` among `cells`. */
function placeAfter(cells: any[], keyOf: (c: any) => string, after: string | null | undefined): number {
  if (after === undefined) throw badRoute('an insertion with no "after"')
  if (after === null) return 0
  const i = cells.findIndex(c => keyOf(c) === after)
  if (i < 0) throw unknownKey(`"after" names "${after}", which is not there`)
  return i + 1
}

/** `add`, and the arriving end of a `move`, into a node under an item. */
export function addChild(node: Record<string, any>, seg: string, value: unknown, after: string | null | undefined, keys: unknown): Record<string, any> {
  const copy: Record<string, any> = { ...node }
  const kind = cellsOf(node)
  if (keys !== undefined) {
    if (kind !== 'map' || keys !== 'number') throw badRoute('"keys" on something that is no map')
    copy.$keys = 'number'
  }
  if (kind !== null) {
    if (indexIn(node, kind, seg) >= 0) throw badRoute(`"${seg}" is already there`)
    const field = kind === 'list' ? '$list' : kind === 'map' ? '$map' : '$set'
    const keyOf = kind === 'list' ? (c: any) => c.$id : kind === 'map' ? (c: any) => c.$key : (c: any) => String(c)
    const cell = kind === 'list' ? Object.freeze({ $id: seg, value }) : kind === 'map' ? Object.freeze({ $key: seg, value }) : value
    editCells(copy, field, cells => { cells.splice(placeAfter(cells, keyOf, after), 0, cell) })
  } else if (seg[0] === '$') {
    throw badRoute(`"${seg}" is no field`)
  } else if (own(node, seg)) {
    if (node[seg] !== null) throw badRoute(`field "${seg}" is not empty`)
    copy[seg] = value
  } else {
    if (addedIndex(node, seg) >= 0) throw badRoute(`key "${seg}" is already there`)
    editCells(copy, '$added', cells => {
      cells.splice(placeAfter(cells, c => c.$key, after), 0, Object.freeze({ $key: seg, value }))
    })
  }
  return Object.freeze(copy)
}

/** `remove`, and the leaving end of a `move`: the node without `seg`, and what was there. */
export function takeChild(node: Record<string, any>, seg: string): { node: Record<string, any>; taken: unknown } {
  const copy: Record<string, any> = { ...node }
  const kind = cellsOf(node)
  let taken: unknown
  if (kind !== null) {
    const i = indexIn(node, kind, seg)
    if (i < 0) throw unknownKey(`"${seg}" is not there`)
    editCells(copy, kind === 'list' ? '$list' : kind === 'map' ? '$map' : '$set', cells => {
      const [cell] = cells.splice(i, 1)
      taken = kind === 'set' ? cell : cell.value
    })
  } else if (isMember(node, seg)) {
    taken = node[seg]
    if (taken === null) throw unknownKey(`field "${seg}" holds nothing`)
    if (typeof taken !== 'object') throw badRoute(`field "${seg}" holds a leaf`)
    copy[seg] = null
  } else {
    const i = addedIndex(node, seg)
    if (i < 0) throw unknownKey(`"${seg}" is not there`)
    editCells(copy, '$added', cells => { taken = cells.splice(i, 1)[0].value })
    if (copy.$added.length === 0) delete copy.$added
  }
  return { node: Object.freeze(copy), taken }
}

export function replaceChild(node: Record<string, any>, seg: string, value: unknown): Record<string, any> {
  const kind = cellsOf(node)
  if (kind === 'set') throw badRoute('a set has no value to replace')
  // where `seg` sits: a cell of `field` at `i`, or else the member itself
  let field: '$list' | '$map' | '$added' | null = null
  let i = -1
  if (kind !== null) {
    field = kind === 'list' ? '$list' : '$map'
    i = indexIn(node, kind, seg)
  } else if (!isMember(node, seg)) {
    field = '$added'
    i = addedIndex(node, seg)
  }
  if (field === null ? node[seg] === undefined : i < 0 || node[field][i].value === undefined) {
    throw unknownKey(`"${seg}" is not there`)
  }
  const copy: Record<string, any> = { ...node }
  if (field === null) copy[seg] = value
  else copy[field] = withValue(node[field], i, value)
  return Object.freeze(copy)
}

/** `order` must be exactly the keys of `cells`, each once. */
export function permute<T>(cells: readonly T[], keyOf: (c: T) => string, order: readonly string[]): T[] {
  if (order.length !== cells.length) throw badRoute('a reorder that does not hold every key')
  const byKey = new Map<string, T>()
  for (const c of cells) byKey.set(keyOf(c), c)
  return order.map(k => {
    const c = byKey.get(k)
    if (c === undefined) throw badRoute(`a reorder that names "${k}", unknown or twice`)
    byKey.delete(k)
    return c
  })
}

/** `reorder` of a collection under an item, or of the added keys of an object. */
export function reorderNode(node: Record<string, any>, order: readonly string[]): Record<string, any> {
  const copy: Record<string, any> = { ...node }
  const kind = cellsOf(node)
  if (kind === 'list') copy.$list = Object.freeze(permute<any>(node.$list, c => c.$id, order))
  else if (kind === 'map') copy.$map = Object.freeze(permute<any>(node.$map, c => c.$key, order))
  else if (kind === 'set') copy.$set = Object.freeze(permute<any>(node.$set, String, order))
  else if (Array.isArray(node.$added)) copy.$added = Object.freeze(permute<any>(node.$added, c => c.$key, order))
  else throw badRoute('a reorder of something that has no order')
  return Object.freeze(copy)
}
