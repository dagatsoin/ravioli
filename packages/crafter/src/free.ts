/**
 * The free container (spec/API.md section 5, "The free container", rules RC11 to RC27; choice 68, lot C68b): a container
 * without schema whose objects have no layout. Its objects are the nodes of the open shape (open.ts) with an empty layout:
 * every key is an added key. What this file adds, and nothing else of the engine is rewritten:
 *  - the layouts (LY1 to LY4): an object of at most W keys holds a layout shared through the table of its container
 *    (`core.free`, capped at C layouts and emptied when it is full), a wider object holds a layout of its own; no layout
 *    refers to another and none gains anything with use (`fr` is a cache that drops its writes);
 *  - the entry is never copied (W1): `walkIn` meets it where it stands when only primitives differ (W2); else the names
 *    (`$id`, instances) are read first (`namesOf`), then the walk reads the entry itself;
 *  - the walk of an entry against a node (`freeKept`, `freeFill`): the keys of the entry, their kinds, the replaced values,
 *    then the reconciliation of choice 55 (`rcMatch`, `rcModelList`, `rcColl`...) for what is an object or a collection;
 *  - the replica (`freeBuild`, `freePut`, `freeTake`, `freeFromWire`) and the wire form (`freeTail`): strict.
 * Methods of the kernel (`this: Core`), assigned to its prototype in core.ts. Nothing here is reached by a container with a
 * schema or by `observable()`: every entry point is behind a test of `core.free` in open.ts and the other open branches.
 * @implements choice 68 (lot C68b)
 */
import { CrafterError, RT } from './schema'
import { Coll, isModel, MapNode, ModelNode } from './nodes'
import { canonNum, isRec, primVal } from './leaf'
import { CrafterDate, dateFromForm, dateOf, timeOfEntry } from './date'
import { PEND, validKey } from './infer'
import type { Core } from './core'
import type { RCtx } from './reconcile'

// ---- the kinds and the shared layouts -------------------------------------------------------------------------------

/** `kc`, the kind code of a value: 0 string, 1 number, 2 boolean, 3 date, 4 null, 5 object, 6 list, 7 Map, 8 Set. */
const K_STR: RT = { kind: 'str', kc: 0 }
const K_NUM: RT = { kind: 'num', kc: 1 }
const K_BOOL: RT = { kind: 'bool', kc: 2 }
const K_DATE: RT = { kind: 'date', kc: 3 }
const K_NULL: RT = { kind: 'nullable', inner: PEND, kc: 4 }
/**
 * The cache of resolved types of a layout (`fr`, written by `fieldOf`), one object for every layout: a write is dropped, so a
 * layout gains nothing with use (LY4 (c): the entry `fieldOf` makes for a key an object lost would stay for good). Holds no state.
 */
const FR_NONE: Record<string, RT> = new Proxy({}, { set: () => true })

/** The one model type of a free container: the empty layout (its `base`, so that `sigOfNode` is the same for every layout). */
export const FREE_T: RT = {
  kind: 'model', name: '$free', props: {}, keys: [], nf: 0, fr: FR_NONE, open: true, $identified: true, $sealed: true, kc: 5,
}
FREE_T.base = FREE_T
const K_LIST: RT = { kind: 'list', item: PEND, num: false, kc: 6 }
const K_MAP: RT = { kind: 'map', item: PEND, num: false, kpend: true, kc: 7 }
const K_SET: RT = { kind: 'set', item: PEND, num: false, kc: 8 }
const KRT: RT[] = [K_STR, K_NUM, K_BOOL, K_DATE, K_NULL, FREE_T, K_LIST, K_MAP, K_SET]

/** The widest object that holds a shared layout (LY2); beyond it an object holds a layout of its own. */
const W = 32
/** The most layouts the table holds (LY4); when one more would enter, the table is emptied. */
const C = 1024

/** What a free container keeps to describe keys (LY1): its table of shared layouts, reachable from its kernel only (`core.free`). */
export interface FreeState {
  table: Map<string, RT>
}
export const newFreeState = (): FreeState => ({ table: new Map<string, RT>() })

/** A layout of these keys, in this order, of these kinds. It refers to no other layout (LY4 (a)). */
function makeLayout(keys: string[], kcs: number[]): RT {
  const props: Record<string, RT> = {}
  for (let i = 0; i < keys.length; i++) props[keys[i]] = KRT[kcs[i]]
  return { kind: 'model', name: '$free', props, keys, nf: 0, fr: FR_NONE, open: true, base: FREE_T, $identified: true, $sealed: true, kc: 5 }
}

/** The layout of these keys, in this order, of these kinds: shared up to W keys (kept in the table of the container), else its own. */
function layoutOf(core: Core, keys: string[], kcs: number[]): RT {
  const n = keys.length
  if (n === 0) return FREE_T
  if (n > W) return makeLayout(keys, kcs)
  let sig = ''
  for (let i = 0; i < n; i++) sig += kcs[i] + ':' + keys[i].length + ':' + keys[i]
  const table = core.free!.table
  let L = table.get(sig)
  if (L === undefined) {
    if (table.size >= C) table.clear()
    L = makeLayout(keys, kcs)
    table.set(sig, L)
  }
  return L
}

/** The kind code of a value of an entry (or of a value that a node holds), -1 when a free container cannot hold it. */
function kcOf(v: any): number {
  switch (typeof v) {
    case 'string': return 0
    case 'number': return 1
    case 'boolean': return 2
    default:
      if (v === null) return 4
      if (v === undefined || typeof v !== 'object') return -1
      const proto = Object.getPrototypeOf(v)
      if (proto === Object.prototype || proto === null) return 5
      if (Array.isArray(v)) return 6
      if (v instanceof Date || v instanceof CrafterDate) return 3
      if (v instanceof Map) return 7
      if (v instanceof Set) return 8
      if (v instanceof ModelNode) return 5
      if (v instanceof Coll) return v.$kind === 'list' ? 6 : v.$kind === 'map' ? 7 : 8
      return -1
  }
}

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const badPatch = (m: string): never => {
  throw new CrafterError('BAD_PATCH', m)
}

// ---- the names of an entry (first reading, in place: nothing of the entry is copied) ----------------------------------------

/** The places of an entry (as paths of keys) where an object or an instance has this `$id`, the first two: found on the path of the error only. */
function findPlaces(v: any, id: string, path: string, out: string[]): void {
  if (out.length >= 2 || v === null || typeof v !== 'object') return
  if (v instanceof ModelNode) {
    if (v.$id === id) out.push(path)
    return
  }
  if (v instanceof Coll || v instanceof Date || v instanceof CrafterDate || v instanceof Set) return
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) findPlaces(v[i], id, path + '/' + i, out)
    return
  }
  if (v instanceof Map) {
    for (const [k, x] of v) findPlaces(x, id, path + '/' + String(k), out)
    return
  }
  if (v.$id === id) {
    out.push(path)
    return
  }
  for (const k in v) if (k !== '$id') findPlaces(v[k], id, path + '/' + k, out)
}

/** `d` is the depth of the value in the entry (0: the top). */
function nameOf(core: Core, ctx: RCtx, id: string, d: number, top: any): void {
  const s = (ctx.named ||= new Set<string>())
  if (s.has(id)) {
    const places: string[] = []
    findPlaces(top, id, '', places)
    core.fail('INVALID_VALUE', `the $id "${id}" is given twice in one entry: at "${places[0] ?? ''}" and at "${places[1] ?? ''}" (a node is named once)`)
  }
  // the root named below the top, the top not naming it: it would be its own descendant
  const root = core.root
  if (d > 0 && root !== undefined && id === root.$id) core.fail('CYCLE', 'the root is named below itself')
  s.add(id)
}

/**
 * First reading of a value of an entry: the `$id` of every plain object (a non-empty string), the instances (of this container),
 * wherever they stand. It writes nothing; a leaf is not read but for the test that says it is one. The set of names is made at
 * the first name.
 */
function namesOf(core: Core, ctx: RCtx, v: any, d: number, top: any): void {
  if (v === null || typeof v !== 'object') return
  if (v instanceof ModelNode) {
    if (v.$c !== core) core.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
    v.$check()
    nameOf(core, ctx, v.$id, d, top)
    return
  }
  if (v instanceof Coll) {
    if (v.$c !== core) core.fail('INVALID_VALUE', 'a list, a Map or a Set of another container is not an entry: give a copy (getSnapshot(list))')
    v.$check()
    return
  }
  if (v instanceof Date || v instanceof CrafterDate || v instanceof Set) return
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) namesOf(core, ctx, v[i], d + 1, top)
    return
  }
  if (v instanceof Map) {
    for (const x of v.values()) namesOf(core, ctx, x, d + 1, top)
    return
  }
  const proto = Object.getPrototypeOf(v)
  // anything else is refused where the walk reads it
  if (proto !== Object.prototype && proto !== null) return
  const id = v.$id
  if (id !== undefined) {
    if (typeof id !== 'string' || id === '') core.fail('INVALID_VALUE', 'a $id is a non-empty string')
    nameOf(core, ctx, id, d, top)
  }
  for (const k in v) {
    if (k === '$id') continue
    const x = v[k]
    if (x !== null && typeof x === 'object') namesOf(core, ctx, x, d + 1, top)
  }
}

/** A number of an entry: finite, `-0` is `0`. */
function numOf(core: Core, x: number): number {
  if (!Number.isFinite(x)) core.fail('INVALID_VALUE', 'a number is finite')
  return x === 0 ? 0 : x
}

/** A date of an entry as the date a node holds. */
function dateIn(core: Core, x: any): CrafterDate {
  const d = dateOf(x)
  if (d === null) core.fail('INVALID_VALUE', 'a date needs a time')
  return d!
}

/** Is the first key of an entry `Map` a number (the keys of a `Map` are of one kind: the cells check the others). */
const mapNum = (m: Map<any, any>): boolean => typeof m.keys().next().value === 'number'

/** The cells of an entry `Map` as `rcColl` reads them (general walk only): the keys are strings or finite numbers, of one kind. */
function mapCells(core: Core, m: Map<any, any>): Array<{ $key: string; value: any }> {
  const cells: Array<{ $key: string; value: any }> = []
  let num: boolean | null = null
  for (const [k, v] of m) {
    const isNum = typeof k === 'number' && Number.isFinite(k)
    if (!isNum && typeof k !== 'string') core.fail('INVALID_VALUE', 'the keys of a Map are strings or finite numbers')
    if (num === null) num = isNum
    else if (num !== isNum) core.fail('INVALID_VALUE', 'the keys of a Map are of one kind')
    cells.push({ $key: isNum ? String(k) : (k as string), value: v })
  }
  return cells
}

/** The type of the items of a collection from its first item (a primitive, an object or an instance). */
function itemRT(core: Core, x: any): RT {
  switch (typeof x) {
    case 'string': return K_STR
    case 'number': return K_NUM
    case 'boolean': return K_BOOL
    case 'object':
      if (x instanceof ModelNode) {
        if (x.$c !== core) core.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
        return FREE_T
      }
      if (x !== null && Object.getPrototypeOf(x) === Object.prototype) return FREE_T
  }
  return core.fail('INVALID_VALUE', 'invalid collection item')
}

/** The first item of an entry collection, and its size. */
const firstOf = (v: any): any => (v instanceof Map || v instanceof Set ? v.values().next().value : v[0])
const sizeOf = (v: any): number => (v instanceof Map || v instanceof Set ? v.size : v.length)

// ---- the walk in place (choice 68, W2; spike: (e) is not coded, it gives up) -------------------------------------------------

/**
 * The entry `e` against the node `n`, read where it stands: a primitive over a primitive of its kind is written by `putSlot`
 * when it differs, nothing else is written. True when the entry is entirely met; false when it gives up (anything that names,
 * mints, makes or takes away a key, a kind, a date or a node). It throws nothing (W5): what it does not know, the general walk refuses.
 */
function walkIn(core: Core, n: ModelNode, e: any): boolean {
  if (e === null || typeof e !== 'object') return false
  const proto = Object.getPrototypeOf(e)
  if (proto !== Object.prototype && proto !== null) return false
  const id = e.$id
  if (id !== undefined && id !== n.$id) return false
  const L = n.$t
  const props = L.props
  const slots = n.$v
  let seen = 0
  for (const k in e) {
    if (k === '$id') continue
    const x = e[k]
    if (x === undefined) continue
    const pk: RT | undefined = props[k]
    if (pk === undefined) return false
    seen++
    const cur = slots[k]
    switch (pk.kc) {
      case 0:
        if (typeof x !== 'string') return false
        if (cur !== x) core.putSlot(n, k, x)
        break
      case 1:
        if (typeof x !== 'number' || !Number.isFinite(x)) return false
        if (cur !== x) core.putSlot(n, k, x === 0 ? 0 : x)
        break
      case 2:
        if (typeof x !== 'boolean') return false
        if (cur !== x) core.putSlot(n, k, x)
        break
      case 3: {
        const t = timeOfEntry(x)
        if (t !== t || !(cur instanceof CrafterDate) || cur.getTime() !== t) return false
        break
      }
      case 4:
        if (x !== null) return false
        break
      case 5:
        if (!(cur instanceof ModelNode)) return false
        if (x instanceof ModelNode) {
          if (x !== cur) return false
        } else if (!walkIn(core, cur, x)) return false
        break
      case 6:
        if (cur instanceof Coll && x instanceof Coll ? x !== cur : !(cur instanceof Coll) || !Array.isArray(x) || !walkList(core, cur, x)) return false
        break
      case 7:
        if (cur instanceof Coll && x instanceof Coll ? x !== cur : !(cur instanceof Coll) || !(x instanceof Map) || !walkMap(core, cur, x)) return false
        break
      case 8:
        if (cur instanceof Coll && x instanceof Coll ? x !== cur : !(cur instanceof Coll) || !(x instanceof Set) || !walkSet(cur, x)) return false
        break
      default:
        return false
    }
  }
  return seen === (L.keys as string[]).length
}

/** An item of an entry collection against the item of the cell: a primitive equal, an object walked in place, an instance that is it. */
function walkItem(core: Core, item: RT, held: any, x: any): boolean {
  if (item.kind !== 'model') return x === held
  if (x instanceof ModelNode) return x === held
  return held instanceof ModelNode && walkIn(core, held, x)
}

function walkList(core: Core, c: Coll, x: any[]): boolean {
  if (c.$kind !== 'list' || x.length !== c.$len) return false
  if (x.length === 0) return true
  const item = c.$item
  if (item.kind === 'model') {
    // the items all carry `$id` or none does (RC20)
    const named = x[0] !== null && typeof x[0] === 'object' && x[0].$id !== undefined
    let i = 0
    for (let t = c.$head; t; t = t.next, i++) {
      const y = x[i]
      if (y === null || typeof y !== 'object' || (y.$id !== undefined) !== named) return false
      if (!walkItem(core, item, t.v, y)) return false
    }
    return true
  }
  let i = 0
  for (let t = c.$head; t; t = t.next, i++) if (x[i] !== t.v) return false
  return true
}

function walkMap(core: Core, c: Coll, x: Map<any, any>): boolean {
  if (c.$kind !== 'map' || x.size !== c.$len) return false
  const num = (c as MapNode).$num === true
  let t = c.$head
  for (const [k, y] of x) {
    if (t === null) return false
    if (num ? typeof k !== 'number' || String(k) !== t.key : k !== t.key) return false
    if (!walkItem(core, c.$item, t.v, y)) return false
    t = t.next
  }
  return true
}

function walkSet(c: Coll, x: Set<any>): boolean {
  if (c.$kind !== 'set' || x.size !== c.$len) return false
  let t = c.$head
  for (const y of x) {
    if (t === null || y !== t.v) return false
    t = t.next
  }
  return true
}

export const FreeOps = {
  // ---- entry points ------------------------------------------------------------------------------------------------

  /** One root transaction: the root takes the content of the entry (RC13). */
  freeReconcile(this: Core, entry: any): void {
    const root = this.root
    if (isModel(entry)) {
      if (entry === root) return
      this.fail('INVALID_VALUE', 'an instance other than the root is not an entry of the root')
    }
    if (entry === null || typeof entry !== 'object' || !isRec(entry)) this.fail('INVALID_VALUE', 'an entry is a plain object')
    const id = entry.$id
    if (id !== undefined && id !== root.$id) {
      this.fail('INVALID_VALUE', typeof id === 'string' && id !== '' ? `the $id "${id}" is not the id of the root` : 'a $id is a non-empty string')
    }
    // the walk in place first (W2): when it is done the entry is met and nothing else is read; when it gives up the general walk runs from the top
    if (walkIn(this, root, entry)) return
    // the names first, read in place, then the general walk reads the entry itself (W4)
    const ctx: RCtx = { named: null, refs: null, fresh: false, content: false, snap: null }
    namesOf(this, ctx, entry, 0, entry)
    this.freeKept(ctx, root, entry)
  },

  /** The first content of a container, in its creation step: the root is born with the id of the entry or the first minted. */
  freeCreate(this: Core, input: any): void {
    const ctx: RCtx = { named: null, refs: null, fresh: false, content: false, snap: null }
    namesOf(this, ctx, input, 0, input)
    const root = this.rcShell(FREE_T, input.$id !== undefined ? input.$id : this.newId())
    this.root = root
    this.freeFill(ctx, root, input)
  },

  // ---- the walk -------------------------------------------------------------------------------------------------------

  /** A new node takes the content of the entry: the layout is the one of its keys, and its values are built. */
  freeFill(this: Core, ctx: RCtx, n: ModelNode, e: any): void {
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is a plain object')
    // one read per key: the kinds and the values (a number checked, a date made) are kept for the node that is new
    const keys: string[] = []
    const kcs: number[] = []
    const vals: any[] = []
    for (const k in e) {
      if (k === '$id') continue
      let v = e[k]
      if (v === undefined) continue
      const kc = kcOf(v)
      if (kc < 0) this.fail('INVALID_VALUE', `invalid value for "${k}"`)
      if (!validKey(k)) this.fail('INVALID_VALUE', `"${k}" is not a name a key can take`)
      if (kc === 1) v = numOf(this, v)
      else if (kc === 3) v = dateIn(this, v)
      keys.push(k)
      kcs.push(kc)
      vals.push(v)
    }
    n.$t = layoutOf(this, keys, kcs)
    n.$open = true
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]
      const v = vals[i]
      switch (kcs[i]) {
        case 0: case 1: case 2: case 3:
          n.$v[k] = v
          break
        case 4:
          n.$v[k] = null
          break
        case 5: {
          const child = this.rcMatch(ctx, FREE_T, v, null)
          const fresh = ctx.fresh
          const content = ctx.content
          this.attach(child, n, k, n)
          n.$v[k] = child
          if (content) {
            if (fresh) this.rcFill(ctx, child, v)
            else this.rcKept(ctx, child, v)
          }
          break
        }
        default:
          n.$v[k] = this.freeCollFresh(ctx, n, k, v, kcs[i])
      }
    }
  },

  /** A node that is kept takes the content of the entry: what differs is written, the keys are the entry's. */
  freeKept(this: Core, ctx: RCtx, n: ModelNode, e: any): void {
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is a plain object')
    const L = n.$t
    const props = L.props
    const lkeys = L.keys as string[]
    // the layout of the entry against the layout of the node (no array of the keys: a loop over the entry, read again to write)
    let hit = 0
    let structural = false
    for (const k in e) {
      if (k === '$id') continue
      const x = e[k]
      if (x === undefined) continue
      const pk: RT | undefined = has(props, k) ? props[k] : undefined
      if (pk === undefined) {
        structural = true
        break
      }
      hit++
      const kc = kcOf(x)
      if (kc < 0) this.fail('INVALID_VALUE', `invalid value for "${k}"`)
      if (pk.kc !== kc) {
        structural = true
        break
      }
    }
    if (structural || hit !== lkeys.length) this.freeRelayout(n, L, e)
    for (const k in e) {
      if (k === '$id') continue
      const v = e[k]
      if (v === undefined) continue
      const cur = n.$v[k]
      switch (kcOf(v)) {
        case 0: case 2:
          if (cur !== v) this.putSlot(n, k, v)
          break
        case 1: {
          const w = numOf(this, v)
          if (!Object.is(cur, w)) this.putSlot(n, k, w)
          break
        }
        case 3: {
          const d = dateIn(this, v)
          if (!(cur instanceof CrafterDate && cur.getTime() === d.getTime())) this.putSlot(n, k, d)
          break
        }
        case 4:
          if (cur !== null) this.putSlot(n, k, null)
          break
        case 5: {
          const occ: ModelNode | null = cur instanceof ModelNode ? cur : null
          const node = this.rcMatch(ctx, FREE_T, v, occ)
          const fresh = ctx.fresh
          const content = ctx.content
          if (node !== occ) {
            this.attach(node, n, k, n)
            if (occ !== null) this.setLink(occ, null, null)
            this.putSlot(n, k, node)
          }
          if (content) {
            if (fresh) this.rcFill(ctx, node, v)
            else this.rcKept(ctx, node, v)
          }
          break
        }
        default:
          this.freeCollKey(ctx, n, k, cur, v)
      }
    }
  },

  /**
   * The keys of a kept node change: what leaves a key is released, the final layout is the kept keys in their order (a key
   * whose kind changes keeps its rank) then the new keys in the order of the entry. Nothing of the values is written here, but
   * the keys that go (a removed key holds `undefined`, which the journal keeps for the rollback and the inverse).
   */
  freeRelayout(this: Core, n: ModelNode, L: RT, e: any): void {
    const props = L.props
    const lkeys = L.keys as string[]
    const keys: string[] = []
    const kcs: number[] = []
    let keysChanged = false
    for (let i = 0; i < lkeys.length; i++) {
      const k = lkeys[i]
      const x = has(e, k) ? e[k] : undefined
      if (x === undefined) {
        this.freeRelease(n, n.$v[k])
        this.putSlot(n, k, undefined)
        keysChanged = true
        continue
      }
      const kc = kcOf(x)
      if (kc < 0) this.fail('INVALID_VALUE', `invalid value for "${k}"`)
      if (kc !== props[k].kc) this.freeRelease(n, n.$v[k])
      keys.push(k)
      kcs.push(kc)
    }
    for (const k in e) {
      if (k === '$id' || has(props, k)) continue
      const x = e[k]
      if (x === undefined) continue
      const kc = kcOf(x)
      if (kc < 0) this.fail('INVALID_VALUE', `invalid value for "${k}"`)
      if (!validKey(k)) this.fail('INVALID_VALUE', `"${k}" is not a name a key can take`)
      keys.push(k)
      kcs.push(kc)
      keysChanged = true
    }
    this.freeSetLayout(n, layoutOf(this, keys, kcs))
    if (keysChanged) this.bump(n, '$keys')
  },

  /** What a key held leaves it: an object is detached (it may be named elsewhere by the entry), a collection is dropped. */
  freeRelease(this: Core, n: ModelNode, v: any): void {
    if (v instanceof ModelNode) {
      if (v.$parent === n) this.setLink(v, null, null)
    } else if (v instanceof Coll) {
      if (v.$owner === n) this.dropColl(v)
    }
  },

  /** The layout of a node changes (journaled once per step: the layout before is kept for the rollback and the emission). */
  freeSetLayout(this: Core, n: ModelNode, L: RT): void {
    if (n.$lstep !== this.stepNo) {
      n.$ot = n.$t
      n.$lstep = this.stepNo
      this.layoutTouched.push(n)
      this.opn.push(n)
    }
    n.$t = L
    n.$open = true
  },

  // ---- collections ------------------------------------------------------------------------------------------------------

  /** Can the entry collection be reconciled with the collection `c` in place (the same kind, the same kind of items and of keys)? */
  freeFits(this: Core, c: Coll, v: any): boolean {
    const kind = v instanceof Map ? 'map' : v instanceof Set ? 'set' : 'list'
    if (c.$kind !== kind) return false
    if (sizeOf(v) === 0) return true
    if (v instanceof Map && (c as any).$kp !== true && (c as MapNode).$num !== mapNum(v)) return false
    return c.$item.kind === 'pending' || c.$item.kind === itemRT(this, firstOf(v)).kind
  },

  /** A collection that never held an item takes the kind of the first one, in place. */
  freeFix(this: Core, c: Coll, v: any): void {
    if (sizeOf(v) === 0) return
    if (v instanceof Map && (c as any).$kp === true) this.fixKeys(c, mapNum(v))
    if (c.$item.kind === 'pending') this.fixItem(c, itemRT(this, firstOf(v)))
  },

  /** The content of an entry collection into `c`, by the rules of choice 55 (identity or position, value, key). */
  freeColl(this: Core, ctx: RCtx, c: Coll, v: any): void {
    if (v instanceof Map) this.rcColl(ctx, c, { $map: mapCells(this, v) })
    else if (v instanceof Set) this.rcColl(ctx, c, Array.from(v))
    else this.rcColl(ctx, c, v)
  },

  /** A new collection of the entry's kind, filled, at the key `k` of `n`. */
  freeCollFresh(this: Core, ctx: RCtx, n: ModelNode, k: string, v: any, kc: number): any {
    if (v instanceof Coll) return this.freeMoveColl(n, k, v)
    const c = this.newColl(KRT[kc], n, k)
    this.freeFix(c, v)
    this.freeColl(ctx, c, v)
    return c
  },

  /** A collection of this container that an entry gives to a key: it is taken from the place it was released from. */
  freeMoveColl(this: Core, n: ModelNode, k: string, v: Coll): Coll {
    v.$check()
    const po = v.$owner
    if (po.$v[v.$prop] === v && !(po === n && v.$prop === k)) {
      this.fail('INVALID_VALUE', 'a list, a Map or a Set is given to a key while the key that holds it keeps it: give a copy (getSnapshot(list))')
    }
    this.ownLog.push(v, po, v.$prop)
    v.$owner = n
    v.$prop = k
    if (v.$item.kind === 'model') for (let t = v.$head; t; t = t.next) this.setLink(t.v, v, t.key)
    this.opn.push(n)
    return v
  },

  /** A collection key of a kept node: reconciled in place when the kind fits, else replaced by a new collection at the same rank. */
  freeCollKey(this: Core, ctx: RCtx, n: ModelNode, k: string, cur: any, v: any): void {
    if (v instanceof Coll) {
      if (cur === v) return
      // at a collection key `props[k].kc === kcOf(n.$v[k])`: the relayout released `cur` exactly when the two codes differ
      if (cur instanceof Coll && kcOf(cur) === kcOf(v)) this.freeRelease(n, cur)
      this.putSlot(n, k, this.freeMoveColl(n, k, v))
      return
    }
    if (cur instanceof Coll && this.freeFits(cur, v)) {
      this.freeFix(cur, v)
      this.freeColl(ctx, cur, v)
      return
    }
    // at a collection key `props[k].kc === kcOf(n.$v[k])`: the relayout released `cur` exactly when the two codes differ
    if (cur instanceof Coll && kcOf(cur) === kcOf(v)) this.freeRelease(n, cur)
    const c = this.newColl(KRT[kcOf(v)], n, k)
    this.freeFix(c, v)
    this.freeColl(ctx, c, v)
    this.putSlot(n, k, c)
    this.opn.push(n)
  },

  // ---- the wire form and the replica ----------------------------------------------------------------------------------

  /** `{ $id, $added }` of a free object, from the wire form `o` of the engine (every key a member): a null that waits for a `move` is no key. */
  freeTail(this: Core, t: RT, o: any): any {
    const keys = t.keys as string[]
    const added: any[] = []
    for (let i = 0; i < keys.length; i++) {
      const v = o[keys[i]]
      if (v === null && t.props[keys[i]].kc === 5) continue
      added.push({ $key: keys[i], value: v })
    }
    const out: any = { $id: o.$id }
    if (added.length > 0) out.$added = added
    return out
  },

  /** A value of a wire form (hydration, `add`), strict: a leaf, null, a date, an object, a list, a Map, a Set. */
  freeWireValue(this: Core, owner: ModelNode, key: string, x: any, bornStep: number): any {
    switch (typeof x) {
      case 'string': case 'boolean': return x
      case 'number': return Number.isFinite(x) ? (x === 0 ? 0 : x) : badPatch(`invalid value at "${key}"`)
      case 'object': {
        if (x === null) return null
        if (x.$custom !== undefined) {
          const d = dateFromForm(x)
          return d === null ? badPatch(`"${key}": the only custom form of a free container is a date`) : d
        }
        if (typeof x.$id === 'string') return this.fromWire(FREE_T, x, bornStep)
        const kind = Array.isArray(x.$list) ? 'list' : Array.isArray(x.$map) ? 'map' : Array.isArray(x.$set) ? 'set' : null
        if (kind === null) return badPatch(`a wire form a free container cannot read at "${key}"`)
        return this.freeCollFromWire(owner, key, x, kind, bornStep)
      }
      default:
        return badPatch(`invalid value at "${key}"`)
    }
  },

  freeCollFromWire(this: Core, owner: ModelNode, key: string, x: any, kind: string, bornStep: number): Coll {
    const wireItem = (y: any): RT => {
      switch (typeof y) {
        case 'string': return K_STR
        case 'number': return K_NUM
        case 'boolean': return K_BOOL
        default:
          if (y !== null && typeof y === 'object' && typeof y.$id === 'string') return FREE_T
          return badPatch(`invalid collection item at "${key}"`)
      }
    }
    const cells: any[] = kind === 'list' ? x.$list : kind === 'map' ? x.$map : x.$set
    let item: RT = PEND
    let num = false
    if (kind === 'map') {
      if (x.$keys !== undefined && x.$keys !== 'number') badPatch('$keys is "number" or absent')
      num = x.$keys === 'number'
    }
    if (cells.length > 0) {
      const f = cells[0]
      item = wireItem(kind === 'set' ? f : f === null || typeof f !== 'object' ? badPatch('bad collection cell') : f.value)
    }
    const c = this.newColl({ kind, item, num, kpend: kind === 'map' && !num && cells.length === 0 }, owner, key)
    const val = (y: any, ck: string): any => {
      if (item.kind === 'model') {
        if (y === null || typeof y !== 'object' || typeof y.$id !== 'string') badPatch(`invalid collection item at "${key}"`)
        const m = this.fromWire(FREE_T, y, bornStep)
        m.$parent = c
        m.$pkey = ck
        return m
      }
      const pv = primVal(item, y)
      return pv === undefined ? badPatch(`invalid collection item at "${key}"`) : pv
    }
    for (const e of cells) {
      if (kind === 'set') {
        const pv = primVal(item, e)
        if (pv === undefined) badPatch(`invalid set value at "${key}"`)
        if (!c.$idx.has(String(pv))) this.rawPush(c, String(pv), pv)
        continue
      }
      if (e === null || typeof e !== 'object') badPatch('bad collection cell')
      const ck = kind === 'list' ? e.$id : e.$key
      if (typeof ck !== 'string' || c.$idx.has(ck)) badPatch('bad collection cell')
      if (kind === 'list' && item.kind === 'model' && (e.value === null || typeof e.value !== 'object' || e.value.$id !== ck)) badPatch('bad list cell')
      if (kind === 'map' && num && !canonNum(ck)) badPatch('bad map key')
      this.rawPush(c, ck, val(e.value, ck))
    }
    return c
  },

  /** The content of a free object from its wire form: `$id` and `$added` only, the keys in order. */
  freeFromWire(this: Core, n: ModelNode, w: any, bornStep: number): void {
    for (const k of Object.keys(w)) if (k !== '$id' && k !== '$added') badPatch(`"${k}" is not a member of a free object`)
    const keys: string[] = []
    const kcs: number[] = []
    if (w.$added !== undefined) {
      if (!Array.isArray(w.$added) || w.$added.length === 0) badPatch('$added is a non-empty list of { $key, value }')
      const seen = new Set<string>()
      for (const c of w.$added) {
        if (c === null || typeof c !== 'object' || !validKey(c.$key) || seen.has(c.$key) || !('value' in c)) badPatch('an added key needs a valid $key and a value')
        seen.add(c.$key)
        const v = this.freeWireValue(n, c.$key, c.value, bornStep)
        if (v instanceof ModelNode) {
          v.$parent = n
          v.$pkey = c.$key
        }
        n.$v[c.$key] = v
        keys.push(c.$key)
        kcs.push(kcOf(v))
      }
    }
    n.$t = layoutOf(this, keys, kcs)
    n.$open = true
  },

  /** What an `add` at a key of a free object brings (not yet placed). */
  freeBuild(this: Core, parent: ModelNode, seg: string, wire: any): any {
    if (!validKey(seg)) badPatch(`"${seg}" is not a name a key can take`)
    if (has(parent.$t.props, seg)) badPatch(`element "${seg}" already exists`)
    const x = this.freeWireValue(parent, seg, wire, this.stepNo)
    if (x instanceof ModelNode) {
      x.$parent = null
      x.$pkey = null
    }
    return x
  },

  /** A value takes a new key of a free object, after the key `after` (`null`: at the head). */
  freePut(this: Core, parent: ModelNode, seg: string, item: any, after: string | null | undefined): void {
    const L = parent.$t
    const keys = L.keys as string[]
    if (has(L.props, seg)) badPatch(`element "${seg}" already exists`)
    if (after === undefined) badPatch('"after" is required when adding a key')
    if (!validKey(seg)) badPatch(`"${seg}" is not a name a key can take`)
    let pos = 0
    if (after !== null) {
      const i = typeof after === 'string' ? keys.indexOf(after) : -1
      if (i < 0) badPatch(`"after" key "${after}" is not a key of the object`)
      pos = i + 1
    }
    const kc = kcOf(item)
    if (kc < 0 || item instanceof Map || item instanceof Set) badPatch('invalid value')
    const ks = keys.slice()
    ks.splice(pos, 0, seg)
    const kcs = keys.map(k => L.props[k].kc)
    kcs.splice(pos, 0, kc)
    this.freeSetLayout(parent, layoutOf(this, ks, kcs))
    if (item instanceof ModelNode) this.attach(item, parent, seg, parent)
    else if (item instanceof Coll) {
      this.ownLog.push(item, item.$owner, item.$prop)
      item.$owner = parent
      item.$prop = seg
    }
    this.putSlot(parent, seg, item)
    this.bump(parent, '$keys')
    this.opn.push(parent)
  },

  /** A key of a free object goes (the value is handed back). */
  freeTake(this: Core, parent: ModelNode, seg: string): { v: any } {
    if (!has(parent.$t.props, seg)) badPatch(`no key "${seg}"`)
    const v = parent.$v[seg]
    if (v instanceof ModelNode) this.setLink(v, null, null)
    this.freeRemoveKey(parent, seg)
    return { v }
  },

  /** The key leaves the layout of the node; its slot holds `undefined`. */
  freeRemoveKey(this: Core, n: ModelNode, key: string): boolean {
    const L = n.$t
    const keys: string[] = []
    const kcs: number[] = []
    for (const k of L.keys as string[]) {
      if (k === key) continue
      keys.push(k)
      kcs.push(L.props[k].kc)
    }
    this.freeSetLayout(n, layoutOf(this, keys, kcs))
    this.putSlot(n, key, undefined)
    this.bump(n, '$keys')
    this.opn.push(n)
    return true
  },

  /** The type of the items of a collection that a first `add` fixes, from a wire form. */
  freeWireItem(this: Core, x: any): RT {
    switch (typeof x) {
      case 'string': return K_STR
      case 'number': return K_NUM
      case 'boolean': return K_BOOL
      default:
        if (x !== null && typeof x === 'object' && typeof x.$id === 'string') return FREE_T
        return badPatch('invalid collection item')
    }
  },
}
export type FreeOps = typeof FreeOps
