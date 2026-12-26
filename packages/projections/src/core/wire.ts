/**
 * The wire form (Crafter's API.md, section 6) as the copy reads and rewrites it. A wire given to the engine is frozen
 * and never written (SR4): an edit of one answers a new object that shares what it does not touch. What an edit makes
 * stays open until the next `seal`, and a later edit writes into it instead of making it a second time: an edit writes
 * only into an object recorded as open, never one it was given, frozen or not.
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

/** What the edits made and have not yet frozen: in the order made, and by identity. */
const open: object[] = []
const isOpen = new Set<object>()

function made<T extends object>(o: T): T {
  open.push(o)
  isOpen.add(o)
  return o
}

/** Where what is open now ends: what a `seal` from there leaves open was made by a feed around this one. */
export const openMark = (): number => open.length

/**
 * Freezes what the edits made since `mark`, which nothing writes afterwards. Owed by a feed before it returns, before
 * anyone else can read the copy, and before a node goes from one place to another (SR4).
 */
export function seal(mark: number): void {
  for (let i = mark; i < open.length; i++) {
    Object.freeze(open[i])
    if (mark !== 0) isOpen.delete(open[i])
  }
  // nothing stays open below a mark of 0: all at once
  if (mark === 0) isOpen.clear()
  open.length = mark
}

/**
 * Whether an edit may write into `o`. Frozen first: it costs no lookup, and the deep freeze of a feed inside another
 * one can freeze what the outer one still records.
 */
const writable = (o: object): boolean => Object.isExtensible(o) && isOpen.has(o)

/** `node` itself when it is open, else an open copy of it. */
const openNode = (node: Record<string, any>): Record<string, any> => (writable(node) ? node : made({ ...node }))
const openCells = (cells: readonly any[]): any[] => (writable(cells) ? cells as any[] : made(cells.slice()))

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

/** The cells under `field` of the open node `node`, open themselves, edited. */
function editCells(node: Record<string, any>, field: string, edit: (cells: any[]) => void): void {
  const cells: any[] = node[field] === undefined ? made<any[]>([]) : openCells(node[field])
  edit(cells)
  node[field] = cells
}

/** An edit of a node: a module function, so that none is made per patch; `seg`, `a` and `b` are what it works with. */
export type Edit<A, B> = (target: Record<string, any>, seg: string, a: A, b: B) => unknown

/** The node `edit` is applied to must be one. */
export function editTarget(node: unknown): Record<string, any> {
  if (!isRecord(node)) throw unknownKey('the path leads to a leaf')
  return node
}

/** The node found down `segs` from `node` replaced by what `edit` makes of it; the branch down to it is open. */
export function editAt<A, B>(
  node: unknown, segs: readonly string[], from: number, to: number, edit: Edit<A, B>, last: string, a: A, b: B,
): unknown {
  if (from === to) return edit(editTarget(node), last, a, b)
  const seg = segs[from]
  const child = childOf(node, seg)
  if (child === undefined) throw unknownKey(`nothing under "${seg}"`)
  const next = editAt(child, segs, from + 1, to, edit, last, a, b)
  // written in place: it is open, so is every node above it, and they hold it already
  if (next === child) return node
  const copy = openNode(node as Record<string, any>)
  putChild(copy, seg, next)
  return copy
}

/** Sets an existing child of the open node `node`. */
function putChild(node: Record<string, any>, seg: string, value: unknown): void {
  const kind = cellsOf(node)
  if (kind === 'list' || kind === 'map') {
    const field = kind === 'list' ? '$list' : '$map'
    node[field] = withValue(node[field], indexIn(node, kind, seg), value)
  } else if (isMember(node, seg)) node[seg] = value
  else node.$added = withValue(node.$added, addedIndex(node, seg), value)
}

/** Open cells whose cell `i` holds `value`. */
function withValue(cells: readonly any[], i: number, value: unknown): readonly any[] {
  const out = openCells(cells)
  const cell = out[i]
  if (writable(cell)) cell.value = value
  else out[i] = made({ ...cell, value })
  return out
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
  const copy = openNode(node)
  const kind = cellsOf(node)
  if (keys !== undefined && (kind !== 'map' || keys !== 'number')) throw badRoute('"keys" on something that is no map')
  if (kind !== null) {
    if (indexIn(node, kind, seg) >= 0) throw badRoute(`"${seg}" is already there`)
    const field = kind === 'list' ? '$list' : kind === 'map' ? '$map' : '$set'
    const keyOf = kind === 'list' ? (c: any) => c.$id : kind === 'map' ? (c: any) => c.$key : (c: any) => String(c)
    const cell = kind === 'list' ? made({ $id: seg, value }) : kind === 'map' ? made({ $key: seg, value }) : value
    editCells(copy, field, cells => { cells.splice(placeAfter(cells, keyOf, after), 0, cell) })
    // written once nothing can be refused any more: an edit that throws writes nothing
    if (keys !== undefined) copy.$keys = 'number'
  } else if (seg[0] === '$') {
    throw badRoute(`"${seg}" is no field`)
  } else if (own(node, seg)) {
    if (node[seg] !== null) throw badRoute(`field "${seg}" is not empty`)
    copy[seg] = value
  } else {
    if (addedIndex(node, seg) >= 0) throw badRoute(`key "${seg}" is already there`)
    editCells(copy, '$added', cells => {
      cells.splice(placeAfter(cells, c => c.$key, after), 0, made({ $key: seg, value }))
    })
  }
  return copy
}

/** `remove`, and the leaving end of a `move`: the node without `seg`, and what was there. */
export function takeChild(node: Record<string, any>, seg: string): { node: Record<string, any>; taken: unknown } {
  const copy = openNode(node)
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
  return { node: copy, taken }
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
  const copy = openNode(node)
  if (field === null) copy[seg] = value
  else copy[field] = withValue(node[field], i, value)
  return copy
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
  const copy = openNode(node)
  const kind = cellsOf(node)
  if (kind === 'list') copy.$list = made(permute<any>(node.$list, c => c.$id, order))
  else if (kind === 'map') copy.$map = made(permute<any>(node.$map, c => c.$key, order))
  else if (kind === 'set') copy.$set = made(permute<any>(node.$set, String, order))
  else if (Array.isArray(node.$added)) copy.$added = made(permute<any>(node.$added, c => c.$key, order))
  else throw badRoute('a reorder of something that has no order')
  return copy
}
