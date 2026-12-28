/**
 * Reconciliation of an assigned entry (spec/API.md section 5, "Assigning an entry"; choice 55; decision D7). Plain data
 * given where a node is expected is reconciled with the node in place: matched by `$id` when it carries one, by place
 * when it does not, and only what differs is written, as ordinary writes of the step (so the batch, the inverse, the
 * wake-ups, the checks at commit and the rollback are those of any write). Methods of the kernel (`this: Core`),
 * assigned to its prototype in core.ts.
 *
 * Method: one recursive descent of the entry against the node, field by field (no snapshot, no copy of the entry);
 * a node that does not change is read and compared, never written, journaled or allocated for.
 */
import { resolve, RT } from './schema'
import { Cell, Coll, isModel, MapNode, ModelNode, sigOfNode } from './nodes'
import { canonNum, CRec, freezeScanned, isRec, jsonScan, leafType, primVal, refNullable, replacesOccupant, RRec } from './leaf'
import { dateOf, dateFromForm, DATE_FORM } from './date'
import type { Core } from './core'

interface PendingRef {
  n: ModelNode
  prop: string
  id: string
  /** The record of a node that is new (its target is set at the end), null for a node that is kept. */
  rec: RRec | null
}

/** State of one assignment: the ids it names, the references it looks up at its end, what the last match found. */
export interface RCtx {
  /** The ids named by the whole entry (instances and `$id`), read first; null when it names nothing. */
  named: Set<string> | null
  refs: PendingRef[] | null
  /** Set by `rcMatch`: the node is new (its content is built), and whether the entry has a content to give it. */
  fresh: boolean
  content: boolean
  /**
   * The keys, in order, that a map of models held before a node of it was taken away by a name of this assignment (or
   * before the map itself was read, whichever came first): a key the map held when the assignment began keeps its rank.
   */
  snap: Map<MapNode, string[]> | null
}

/** An entry matched with its node, whose content waits for the node to be in place (`push`, `set`...). */
export interface Pending {
  ctx: RCtx
  node: ModelNode
  e: any
  fresh: boolean
  content: boolean
}

const newCtx = (): RCtx => ({ named: null, refs: null, fresh: false, content: false, snap: null })

/** The keys of a map, in order. */
const keysOf = (c: Coll): string[] => {
  const out: string[] = []
  for (let t = c.$head; t; t = t.next) out.push(t.key)
  return out
}

/** A node that is about to leave the place it holds because of a name: the map that holds it is read first (once). */
const snapMap = (ctx: RCtx, x: ModelNode, occ: ModelNode | null): void => {
  if (x === occ) return
  const p: any = x.$parent
  if (p === null || p.$kind !== 'map') return
  const s = (ctx.snap ||= new Map())
  if (!s.has(p)) s.set(p, keysOf(p))
}

/**
 * Is an assigned list matched by identity (each element is its node, found by instance or `$id`) rather than by place?
 * Provisional reading, awaiting Daniel's confirmation (plan, 2026-12-19): a list of entries that name nothing is matched
 * by position (the node at place i takes the content of element i); `wire` is a list given in its wire form (cells with
 * ids), `model` tells a list of models (a list of primitives has no node to name: it is by position or by cell id). The
 * one predicate behind `rcModelList`, `rcPrimList` and `rcSame`.
 */
export const byIdentity = (arr: any[], model: boolean, wire: boolean): boolean => {
  if (wire) return true
  if (!model) return false
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i]
    if (isModel(e) ? replacesOccupant(null, e) : e !== null && typeof e === 'object' && e.$id !== undefined) return true
  }
  return false
}

/** Is the key held by a record that was given for a map? `undefined` is an absent key (spec section 5). */
const given = (g: any, k: string): boolean => Object.prototype.hasOwnProperty.call(g, k) && g[k] !== undefined

/** A prop whose value may hold model entries: a model (0), a list or a set of models (1), a map of models (2). */
export interface Struct {
  prop: string
  k: 0 | 1 | 2
  t: RT
}
const structs = new WeakMap<RT, Struct[]>()

const structOf = (t: RT): Struct[] => {
  let s = structs.get(t)
  if (s === undefined) {
    s = []
    for (const prop of t.keys as string[]) {
      let r = resolve(t.props[prop])
      if (r.kind === 'nullable') r = resolve(r.inner)
      if (r.kind === 'model') s.push({ prop, k: 0, t: r })
      else if (r.kind === 'list' || r.kind === 'map' || r.kind === 'set') {
        const it = resolve(r.item)
        if (it.kind === 'model') s.push({ prop, k: r.kind === 'map' ? 2 : 1, t: it })
      }
    }
    structs.set(t, s)
  }
  return s
}

const isMarker =(g: any, key: '$opaque' | '$custom', name: string): boolean =>
  isRec(g) && g[key] === name && (key === '$custom' || Object.keys(g).length === 1)

/**
 * Myers' shortest edit script between `a` and `b` (both not empty, values compared with `===`): `del[i]` is 1 when
 * `a[i]` is deleted, `ins[j]` is 1 when `b[j]` is inserted. O((n + m) * d) time, O(d^2) memory for the trace. Ties go
 * to the earliest matches, so duplicates match in order, the oldest first.
 */
function myers(a: any[], b: any[], del: Uint8Array, ins: Uint8Array): void {
  const N = a.length
  const M = b.length
  const max = N + M
  const off = max + 1
  const V = new Int32Array(2 * max + 3)
  const trace: Int32Array[] = []
  let d = 0
  search: for (; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1
      let y = x - k
      while (x < N && y < M && a[x] === b[y]) { x++; y++ }
      V[off + k] = x
      if (x >= N && y >= M) break search
    }
    trace.push(V.slice(off - d, off + d + 1))
  }
  let x = N
  let y = M
  for (; d > 0; d--) {
    const pv = trace[d - 1]
    const at = (k: number): number => pv[k + d - 1]
    const k = x - y
    const pk = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1
    const px = at(pk)
    const py = px - pk
    // one edit from (px, py): down (an insertion of b[py]) or right (a deletion of a[px]); the diagonal after it is kept
    if (pk === k + 1) ins[py] = 1
    else del[px] = 1
    x = px
    y = py
  }
}

export const ReconcileOps = {
  // ---- entry points -------------------------------------------------------------------------------------

  /**
   * Does the entry give exactly what the node holds? A read only comparison of the cases that are plain: leaves of
   * the primitive kinds, models, lists of models (all by `$id` or none), lists of primitives. Any doubt (an instance, a
   * map, a reference, a date...) answers no, and the reconciliation proper decides. When it answers yes nothing is
   * written, so no name needs reading: each `$id` stands at the node that holds it, and no node can be named twice.
   */
  rcSame(this: Core, n: ModelNode, e: any): boolean {
    if (!isRec(e) || n.$t.open === true) return false
    const id = e.$id
    if (id !== undefined && id !== n.$id) return false
    const keys = n.$t.keys as string[]
    for (let i = 0; i < keys.length; i++) {
      const prop = keys[i]
      const g = e[prop]
      const r = this.fieldOf(n, prop)
      const cur = n.$v[prop]
      switch (r.kind) {
        case 'str':
          if (cur !== g) return false
          break
        case 'num': {
          const w = primVal(r, g)
          if (w === undefined || !Object.is(cur, w)) return false
          break
        }
        case 'bool':
          if (cur !== g) return false
          break
        case 'model':
          if (!this.rcSame(cur, g)) return false
          break
        case 'list': {
          if (!Array.isArray(g) || g.length !== cur.$len) return false
          let t: Cell | null = cur.$head
          if (cur.$item.kind === 'model') {
            const named = byIdentity(g, true, false)
            for (let j = 0; j < g.length; j++, t = t!.next) {
              const x = g[j]
              if (x === null || typeof x !== 'object' || (x.$id !== undefined) !== named || !this.rcSame(t!.v, x)) return false
            }
          } else {
            if (byIdentity(g, false, false)) return false
            for (let j = 0; j < g.length; j++, t = t!.next) if (!Object.is(t!.v, primVal(cur.$item, g[j]))) return false
          }
          break
        }
        default:
          return false
      }
    }
    return true
  },

  /** `n.prop = entry` where the field holds a model (or a nullable model): `T` is the model type of the field. */
  assignEntry(this: Core, n: ModelNode, prop: string, T: RT, value: any): void {
    const cur: ModelNode | null = n.$v[prop]
    if (cur !== null && this.rcSame(cur, value)) return
    const ctx = newCtx()
    this.rcNames(ctx, T, value)
    const node = this.rcMatch(ctx, T, value, cur)
    const fresh = ctx.fresh
    if (node !== cur) {
      this.attach(node, n, prop, n)
      if (cur !== null) this.setLink(cur, null, null)
      this.putSlot(n, prop, node)
    }
    if (fresh) this.rcFill(ctx, node, value)
    else this.rcKept(ctx, node, value)
    if (ctx.refs !== null) this.rcRefs(ctx)
  },

  /** `n.prop = entry` where the field holds a collection: the collection stays, its content is reconciled. */
  assignColl(this: Core, c: Coll, value: any): void {
    if (value === c) return
    if (c.$item.kind === 'pending' || (c as any).$kp === true) this.fixCollFromEntry(c, value)
    const ctx = newCtx()
    if (c.$item.kind === 'model') this.rcNamesColl(ctx, c.$kind, c.$item, value)
    this.rcColl(ctx, c, value)
    if (ctx.refs !== null) this.rcRefs(ctx)
  },

  /** The names of the items of one `push`, `unshift`, `insert` or `splice`: one set for the call. */
  itemsCtx(this: Core, T: RT, items: any[]): RCtx {
    const ctx = newCtx()
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      // the same instance twice in a call is `ALREADY_IN_LIST`, met in order when its second place is prepared
      if (isModel(it) && ctx.named !== null && ctx.named.has(it.$id)) continue
      this.rcNames(ctx, T, it)
    }
    return ctx
  },

  /** An instance item of a call that has names: the map that holds it is read before the item leaves it. */
  rcSnap(this: Core, ctx: RCtx, x: ModelNode): void {
    snapMap(ctx, x, null)
  },

  /** An entry for an insertion or a `set` of a collection of models: the node it stands for, content still to give. */
  entryFor(this: Core, c: Coll, e: any, occ: ModelNode | null, shared?: RCtx): Pending {
    let ctx = shared
    if (ctx === undefined) {
      ctx = newCtx()
      this.rcNames(ctx, c.$item, e)
    }
    const node = this.rcMatch(ctx, c.$item, e, occ)
    return { ctx, node, e, fresh: ctx.fresh, content: ctx.content }
  },

  /** Gives its content to the node of an entry, once the node is in place. */
  fillContent(this: Core, p: Pending): void {
    if (p.content) {
      if (p.fresh) this.rcFill(p.ctx, p.node, p.e)
      else this.rcKept(p.ctx, p.node, p.e)
    }
  },

  /** `fillContent`, then the references of the entry. */
  fillEntry(this: Core, p: Pending): void {
    this.fillContent(p)
    if (p.ctx.refs !== null) this.rcRefs(p.ctx)
  },

  // ---- the names of an entry (first reading) ----------------------------------------------------------------

  rcName(this: Core, ctx: RCtx, id: string): void {
    const s = (ctx.named ||= new Set())
    if (s.has(id)) this.fail('INVALID_VALUE', 'the same node is named twice in one entry')
    s.add(id)
  },

  /**
   * First reading of an entry at a place of the model type `t`: the instances and the `$id` of its model entries,
   * wherever they stand, read with the types. It writes, creates and mints nothing, and reads no leaf.
   */
  rcNames(this: Core, ctx: RCtx, t: RT, e: any): void {
    if (e === null || typeof e !== 'object') return
    if (isModel(e)) {
      if (replacesOccupant(null, e)) this.rcName(ctx, e.$id)
      return
    }
    if (!isRec(e)) return
    const id = e.$id
    if (typeof id === 'string' && id !== '') this.rcName(ctx, id)
    const sp = structOf(t)
    for (let i = 0; i < sp.length; i++) {
      const g = e[sp[i].prop]
      if (g !== undefined && g !== null) this.rcNamesField(ctx, sp[i], g)
    }
  },

  rcNamesField(this: Core, ctx: RCtx, s: Struct, g: any): void {
    if (s.k === 0) this.rcNames(ctx, s.t, g)
    else this.rcNamesColl(ctx, s.k === 2 ? 'map' : 'list', s.t, g)
  },

  /** First reading of the entry of a list or a map of models (an array, a record, or the wire form). */
  rcNamesColl(this: Core, ctx: RCtx, kind: string, T: RT, g: any): void {
    if (g === null || typeof g !== 'object' || isModel(g)) return
    if (kind === 'list') {
      if (Array.isArray(g)) {
        for (let i = 0; i < g.length; i++) this.rcNames(ctx, T, g[i])
      } else if (isRec(g) && Array.isArray(g.$list)) {
        const w: any[] = g.$list
        for (let i = 0; i < w.length; i++) if (isRec(w[i])) this.rcNames(ctx, T, w[i].value)
      }
    } else if (kind === 'map') {
      if (!isRec(g)) return
      if (Array.isArray(g.$map)) {
        const w: any[] = g.$map
        for (let i = 0; i < w.length; i++) if (isRec(w[i])) this.rcNames(ctx, T, w[i].value)
      } else {
        const ks = Object.keys(g)
        for (let i = 0; i < ks.length; i++) this.rcNames(ctx, T, g[ks[i]])
      }
    }
  },

  // ---- which node an entry is for ---------------------------------------------------------------------------

  /** The node an entry is for at a place held by `occ` (null: an empty place). Sets `ctx.fresh` and `ctx.content`. */
  rcMatch(this: Core, ctx: RCtx, t: RT, e: any, occ: ModelNode | null): ModelNode {
    if (isModel(e)) {
      e.$check()
      if (sigOfNode(e) !== t) this.fail('INVALID_VALUE', 'wrong instance type')
      ctx.fresh = false
      ctx.content = false
      if (!replacesOccupant(occ, e)) return occ!
      snapMap(ctx, e, occ)
      return e
    }
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is plain data or an instance')
    ctx.content = true
    const id = e.$id
    if (id !== undefined) {
      if (typeof id !== 'string' || id === '') this.fail('INVALID_VALUE', 'a $id is a non-empty string')
      let x: ModelNode | null | undefined = occ !== null && occ.$id === id ? occ : this.ids.get(id)
      if (x) {
        if (sigOfNode(x) !== t) this.fail('INVALID_VALUE', `the $id "${id}" is not the id of a ${t.name}`)
        snapMap(ctx, x, occ)
        ctx.fresh = false
        return x
      }
      x = this.rcShell(t, id)
      ctx.fresh = true
      return x
    }
    // the occupant of a place is the node of the entry unless the entry names it elsewhere: then the place is empty
    if (occ !== null && (ctx.named === null || !ctx.named.has(occ.$id))) {
      ctx.fresh = false
      return occ
    }
    ctx.fresh = true
    return this.rcShell(t, this.newId(), ctx)
  },

  /**
   * A new node with its id and no content yet (born in this step, as `create` builds one). `ctx` is given by the mint of an
   * entry: its names are read only when the minted id is held.
   */
  rcShell(this: Core, t: RT, id: string, ctx?: RCtx): ModelNode {
    const Cls = this.classOf(t)
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = id
    if (this.ids.has(id)) n.$id = id = this.freeRank(id, this.ids, 'container', ctx?.named)
    this.ids.set(id, n)
    n.$linkStep = this.stepNo
    this.linkTouched.push(n)
    this.born.push(n)
    return n
  },

  // ---- a node that is new -------------------------------------------------------------------------------

  rcFill(this: Core, ctx: RCtx, n: ModelNode, e: any): void {
    if (n.$t.open === true) return this.rcFillOpen(ctx, n, e)
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is plain data')
    const keys = n.$t.keys as string[]
    for (let i = 0; i < keys.length; i++) {
      const prop = keys[i]
      n.$v[prop] = this.rcFresh(ctx, n, prop, this.fieldOf(n, prop), e[prop])
    }
  },

  /** The content of a field of a new node, from the value of the entry (`undefined`: absent). */
  rcFresh(this: Core, ctx: RCtx, n: ModelNode, prop: string, r: RT, g: any): any {
    switch (r.kind) {
      case 'str': case 'num': case 'bool':
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing "${prop}" in the entry`)
        const w = primVal(r, g)
        if (w === undefined) this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
        return w
      case 'model': {
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing model "${prop}" in the entry`)
        const child = this.rcMatch(ctx, r, g, null)
        const fresh = ctx.fresh
        const content = ctx.content
        this.attach(child, n, prop, n)
        if (content) {
          if (fresh) this.rcFill(ctx, child, g)
          else this.rcKept(ctx, child, g)
        }
        return child
      }
      case 'nullable': {
        if (g === undefined || g === null) return null
        return this.rcFresh(ctx, n, prop, resolve(r.inner), g)
      }
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, n, prop)
        if (g !== undefined) this.rcColl(ctx, c, g)
        return c
      }
      case 'frozen': {
        const v = g === undefined ? r.initial : g
        const scan = jsonScan(v)
        if (scan === 0) this.fail('INVALID_VALUE', `"${prop}" only holds pure JSON`)
        return freezeScanned(v, scan)
      }
      case 'opaque':
        if (g === undefined || isMarker(g, '$opaque', r.name)) return r.create ? r.create() : null
        return g
      case 'reference': {
        if (g === undefined || g === null) {
          if (refNullable(r)) return null
          this.fail(g === undefined ? 'SCHEMA_ERROR' : 'INVALID_VALUE', g === undefined ? `missing reference "${prop}" in the entry` : `"${prop}" does not accept null`)
        }
        if (isModel(g)) {
          this.rcCheckTarget(r, g)
          this.linkRef(n, prop, g)
          return new RRec(g.$id, g)
        }
        if (isRec(g) && typeof g.$ref === 'string') {
          const rec = new RRec(g.$ref, null)
          ;(ctx.refs ||= []).push({ n, prop, id: g.$ref, rec })
          return rec
        }
        return this.fail('INVALID_VALUE', `"${prop}" expects { $ref: id } or an instance`)
      }
      case 'date': {
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing date "${prop}" in the entry`)
        if (g === null) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        const d = dateOf(g) ?? dateFromForm(g)
        if (d === null) this.fail('INVALID_VALUE', `"${prop}" expects a Date, a CrafterDate or { $custom: "${DATE_FORM}", state }`)
        return d
      }
      case 'custom':
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing custom "${prop}" in the entry`)
        if (g === null) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        if (isMarker(g, '$custom', r.name)) return this.makeCustom(n, prop, r, g.state)
        if (typeof g !== 'object' || !(g instanceof r.cls)) this.fail('INVALID_VALUE', `"${prop}" expects an instance of its custom class`)
        return this.wireCustom(n, prop, g, 'null')
      default:
        return this.fail('SCHEMA_ERROR', `type "${r.kind}" is not supported yet`)
    }
  },

  rcCheckTarget(this: Core, r: RT, g: ModelNode): void {
    if (g.$t !== resolve(leafType(r).target)) this.fail('INVALID_VALUE', 'a reference expects an instance of its target type')
    g.$check()
    if (g.$c !== this) this.fail('INVALID_VALUE', 'the target belongs to another container')
  },

  /** The references of the entry given as `{ $ref }`: looked up once the whole entry is read. */
  rcRefs(this: Core, ctx: RCtx): void {
    const refs = ctx.refs
    if (refs === null) return
    ctx.refs = null
    for (const p of refs) {
      const t = this.ids.get(p.id)
      if (!t || t.$t !== resolve(leafType(this.fieldOf(p.n, p.prop)).target)) {
        this.fail('INVALID_VALUE', `"${p.prop}": no instance of the target type has id "${p.id}"`)
      }
      if (p.rec) {
        p.rec.target = t
        this.linkRef(p.n, p.prop, t)
      } else {
        const cur = p.n.$v[p.prop]
        if (cur instanceof RRec && cur.target === t) continue
        this.setRef(p.n, p.prop, t)
      }
    }
  },

  // ---- a node that is kept --------------------------------------------------------------------------------

  /** The node takes the content of the entry: what differs is written, the rest is only read. */
  rcKept(this: Core, ctx: RCtx, n: ModelNode, e: any): void {
    if (n.$t.open === true) return this.rcKeptOpen(ctx, n, e)
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is plain data')
    const keys = n.$t.keys as string[]
    for (let i = 0; i < keys.length; i++) {
      const prop = keys[i]
      const g = e[prop]
      const r = this.fieldOf(n, prop)
      switch (r.kind) {
        case 'str': {
          const w = primVal(r, g)
          if (w !== undefined) {
            if (n.$v[prop] !== w) this.putSlot(n, prop, w)
            continue
          }
          break
        }
        case 'num': {
          const w = primVal(r, g)
          if (w !== undefined) {
            if (!Object.is(n.$v[prop], w)) this.putSlot(n, prop, w)
            continue
          }
          break
        }
        case 'bool': {
          const w = primVal(r, g)
          if (w !== undefined) {
            if (n.$v[prop] !== w) this.putSlot(n, prop, w)
            continue
          }
          break
        }
      }
      this.rcSlot(ctx, n, prop, r, g)
    }
  },

  rcSlot(this: Core, ctx: RCtx, n: ModelNode, prop: string, r: RT, g: any): void {
    switch (r.kind) {
      case 'str': case 'num': case 'bool':
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing "${prop}" in the entry`)
        this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
        return
      case 'model':
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing model "${prop}" in the entry`)
        this.rcModelSlot(ctx, n, prop, r, g)
        return
      case 'list': case 'map': case 'set': {
        const c = n.$v[prop] as Coll
        if (g === undefined) this.rcColl(ctx, c, r.kind === 'map' ? {} : [])
        else this.rcColl(ctx, c, g)
        return
      }
      case 'nullable': {
        const inner = resolve(r.inner)
        if (g === undefined || g === null) {
          if (n.$v[prop] !== null) this.writeSlot(n, prop, null)
          return
        }
        if (inner.kind === 'model') this.rcModelSlot(ctx, n, prop, inner, g)
        else this.rcLeaf(ctx, n, prop, r, g)
        return
      }
      default:
        this.rcLeaf(ctx, n, prop, r, g)
    }
  },

  rcModelSlot(this: Core, ctx: RCtx, n: ModelNode, prop: string, T: RT, g: any): void {
    const cur: ModelNode | null = n.$v[prop]
    const node = this.rcMatch(ctx, T, g, cur)
    const fresh = ctx.fresh
    const content = ctx.content
    if (node !== cur) {
      this.attach(node, n, prop, n)
      if (cur !== null) this.setLink(cur, null, null)
      this.putSlot(n, prop, node)
    }
    if (content) {
      if (fresh) this.rcFill(ctx, node, g)
      else this.rcKept(ctx, node, g)
    }
  },

  /** A leaf of a kept node: the value of the entry (or its snapshot form) is written as the assignment writes it. */
  rcLeaf(this: Core, ctx: RCtx, n: ModelNode, prop: string, r: RT, g: any): void {
    const lt = leafType(r)
    switch (lt.kind) {
      case 'str': case 'num': case 'bool':
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing "${prop}" in the entry`)
        this.writeSlot(n, prop, g)
        return
      case 'frozen':
        this.writeSlot(n, prop, g === undefined ? lt.initial : g)
        return
      case 'opaque':
        if (g === undefined || isMarker(g, '$opaque', lt.name)) return
        this.writeSlot(n, prop, g)
        return
      case 'reference':
        if (g === undefined || g === null) {
          if (!refNullable(r)) this.fail(g === undefined ? 'SCHEMA_ERROR' : 'INVALID_VALUE', `"${prop}" does not accept null`)
          if (n.$v[prop] !== null) this.writeSlot(n, prop, null)
          return
        }
        if (isModel(g)) {
          this.writeSlot(n, prop, g)
          return
        }
        if (isRec(g) && typeof g.$ref === 'string') {
          ;(ctx.refs ||= []).push({ n, prop, id: g.$ref, rec: null })
          return
        }
        this.fail('INVALID_VALUE', `"${prop}" expects { $ref: id } or an instance`)
        return
      case 'date': {
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing date "${prop}" in the entry`)
        if (g === null) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        const d = dateOf(g) ?? dateFromForm(g)
        if (d === null) this.fail('INVALID_VALUE', `"${prop}" expects a Date, a CrafterDate or { $custom: "${DATE_FORM}", state }`)
        this.writeSlot(n, prop, d)
        return
      }
      case 'custom': {
        if (g === undefined) this.fail('SCHEMA_ERROR', `missing custom "${prop}" in the entry`)
        if (g === null) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        if (!isMarker(g, '$custom', lt.name)) {
          this.writeSlot(n, prop, g)
          return
        }
        const cur = n.$v[prop]
        if (cur instanceof CRec) {
          const js = this.customText(g.state, 'INVALID_VALUE', prop)
          // the same text: nothing changes, the object stays and is not hydrated
          if (cur.js === js) return
          const rec = new CRec(cur.obj, js)
          this.handOver(cur, rec)
          this.putSlot(n, prop, rec)
          // the object held receives a copy of the state, as at a reception (no signal back)
          this.hydrate(cur.obj, JSON.parse(js))
        } else this.putSlot(n, prop, this.makeCustom(n, prop, lt, g.state))
        return
      }
      default:
        this.fail('SCHEMA_ERROR', `type "${lt.kind}" is not supported yet`)
    }
  },

  // ---- collections ----------------------------------------------------------------------------------------

  rcColl(this: Core, ctx: RCtx, c: Coll, g: any): void {
    if (g === c) return
    if (c.$kind === 'list') {
      let arr: any[]
      let ids: string[] | null = null
      if (Array.isArray(g)) arr = g
      else if (isRec(g) && Array.isArray(g.$list)) {
        const w: any[] = g.$list
        arr = new Array(w.length)
        ids = new Array(w.length)
        for (let i = 0; i < w.length; i++) {
          const x = w[i]
          if (!isRec(x) || typeof x.$id !== 'string' || x.$id === '') this.fail('INVALID_VALUE', 'a list cell is { $id, value }')
          ids[i] = x.$id
          arr[i] = x.value
          if (c.$item.kind === 'model') {
            const v = x.value
            if (!(isModel(v) ? v.$id === x.$id : isRec(v) && v.$id === x.$id)) this.fail('INVALID_VALUE', 'a list cell $id is the $id of its value')
          }
        }
      } else return this.fail('INVALID_VALUE', `"${c.$prop}" is a list: give an array, a { $list } or the list it holds`)
      if (c.$item.kind === 'model') this.rcModelList(ctx, c, arr, ids !== null)
      else this.rcPrimList(c, arr, ids)
    } else if (c.$kind === 'map') this.rcMap(ctx, c as MapNode, g)
    else this.rcSet(c, g)
  },

  rcModelList(this: Core, ctx: RCtx, c: Coll, arr: any[], byId: boolean): void {
    const T = c.$item
    const n = arr.length
    byId = byIdentity(arr, true, byId)
    if (!byId) {
      // by position: the occupant of position i stays and takes the content, the others are new or leave
      const named = ctx.named
      let m: number
      if (named === null) {
        m = c.$len < n ? c.$len : n
        if (m > 0) {
          const nodes: ModelNode[] = new Array(m)
          let t = c.$head!
          for (let i = 0; i < m; i++, t = t.next!) nodes[i] = t.v
          for (let i = 0; i < m; i++) this.rcKept(ctx, nodes[i], arr[i])
        }
        while (c.$len > n && c.$tail) this.removeCell(c, c.$tail)
      } else {
        // the occupants the entry names elsewhere are set aside: positions count the others, in their order
        const occ: Cell[] = []
        for (let t = c.$head; t; t = t.next) if (!named.has(t.v.$id)) occ.push(t)
        m = occ.length < n ? occ.length : n
        for (let i = 0; i < m; i++) this.rcKept(ctx, occ[i].v, arr[i])
        for (let i = m; i < occ.length; i++) this.removeCell(c, occ[i])
      }
      for (let i = m; i < n; i++) {
        const e = arr[i]
        const node = this.rcMatch(ctx, T, e, null)
        this.attach(node, c, node.$id, c.$owner)
        this.insertCell(c, node.$id, node, c.$tail)
        this.rcFill(ctx, node, e)
      }
      return
    }
    // by identity: each element is its node, the occupants that no element names leave, the list reads in the entry's order
    const keys: string[] = new Array(n)
    const vals: ModelNode[] = new Array(n)
    for (let i = 0; i < n; i++) {
      const e = arr[i]
      const node = this.rcMatch(ctx, T, e, null)
      const fresh = ctx.fresh
      const content = ctx.content
      if (node.$parent !== c) this.attach(node, c, node.$id, c.$owner)
      keys[i] = node.$id
      vals[i] = node
      if (content) {
        if (fresh) this.rcFill(ctx, node, e)
        else this.rcKept(ctx, node, e)
      }
    }
    this.rcSettle(c, keys, vals)
  },

  /** The write of a primitive over a live cell of a list (as `list.set(i, v)`). */
  rcCellSet(this: Core, c: Coll, cell: Cell, v: any): void {
    this.noteAt(c, cell)
    this.touchCell(c, cell)
    cell.v = v
    this.bumpColl(c, { key: cell.key })
  },

  rcPrimList(this: Core, c: Coll, arr: any[], ids: string[] | null): void {
    const T = c.$item
    const n = arr.length
    if (!byIdentity(arr, false, ids !== null) || ids === null) {
      // by value (decision D7, choice 60): a Myers diff of the cells in place and the items; a kept cell keeps its id
      // and has no patch, a changed or moved value is a removal and an insertion (new id, left to right)
      const nv: any[] = new Array(n)
      for (let i = 0; i < n; i++) {
        const v = primVal(T, arr[i])
        if (v === undefined) this.fail('INVALID_VALUE', 'invalid list item')
        nv[i] = v
      }
      const cells: Cell[] = new Array(c.$len)
      let oc = 0
      for (let t = c.$head; t; t = t.next) cells[oc++] = t
      // the common head and tail are kept as they are (an identical array ends here: no write)
      let lo = 0
      while (lo < oc && lo < n && cells[lo].v === nv[lo]) lo++
      let ho = oc
      let hn = n
      while (ho > lo && hn > lo && cells[ho - 1].v === nv[hn - 1]) { ho--; hn-- }
      if (lo === ho && lo === hn) return
      const na = ho - lo
      const nb = hn - lo
      const a: any[] = new Array(na)
      for (let i = 0; i < na; i++) a[i] = cells[lo + i].v
      const del = new Uint8Array(na)
      const ins = new Uint8Array(nb)
      if (na === 0) ins.fill(1)
      else if (nb === 0) del.fill(1)
      else myers(a, nv.slice(lo, hn), del, ins)
      for (let i = 0; i < na; i++) if (del[i] === 1) this.removeCell(c, cells[lo + i])
      let prev: Cell | null = lo > 0 ? cells[lo - 1] : null
      let ci = lo
      for (let j = lo; j < hn; j++) {
        if (ins[j - lo] === 1) {
          let key = this.newId()
          if (c.$idx.has(key)) key = this.freeRank(key, c.$idx, 'list')
          prev = this.insertCell(c, key, nv[j], prev)
        } else {
          while (del[ci - lo] === 1) ci++
          prev = cells[ci++]
        }
      }
      return
    }
    // by cell id
    const seen = new Set<string>()
    const vals: any[] = new Array(n)
    for (let i = 0; i < n; i++) {
      if (seen.has(ids[i])) this.fail('INVALID_VALUE', 'the same cell id twice in one entry')
      seen.add(ids[i])
      const v = primVal(T, arr[i])
      if (v === undefined) this.fail('INVALID_VALUE', 'invalid list item')
      vals[i] = v
      const cell = c.$idx.get(ids[i])
      if (cell && !Object.is(cell.v, v)) this.rcCellSet(c, cell, v)
    }
    this.rcSettle(c, ids, vals)
  },

  rcMap(this: Core, ctx: RCtx, c: MapNode, g: any): void {
    if (!isRec(g)) this.fail('INVALID_VALUE', `"${c.$prop}" is a map: give a record, a { $map } or the map it holds`)
    const num = c.$num
    if (Array.isArray(g.$map)) {
      const w: any[] = g.$map
      const n = w.length
      const keys: string[] = new Array(n)
      const seen = new Set<string>()
      for (let i = 0; i < n; i++) {
        const x = w[i]
        if (!isRec(x) || typeof x.$key !== 'string' || seen.has(x.$key) || (num && !canonNum(x.$key))) this.fail('INVALID_VALUE', 'a map cell is { $key, value }')
        seen.add(x.$key)
        keys[i] = x.$key
        this.rcMapPut(ctx, c, x.$key, x.value)
      }
      const vals: any[] = new Array(n)
      for (let i = 0; i < n; i++) vals[i] = c.$idx.get(keys[i])!.v
      this.rcSettle(c, keys, vals)
      return
    }
    // a record carries no order: the kept keys stay in place, the new ones are appended in the order of Object.keys
    // a key given as `undefined` is an absent key
    let ks = Object.keys(g)
    let k = 0
    for (let i = 0; i < ks.length; i++) if (g[ks[i]] !== undefined) k++
    if (k !== ks.length) ks = ks.filter(x => g[x] !== undefined)
    // a name read before the map can take the node of a key out of it: the keys that the map held when the assignment
    // began are put back in their order (`ctx.snap` holds them when a name took a node away, else the map is read now)
    let before: string[] | null = null
    if (ctx.named !== null && c.$item.kind === 'model') {
      before = ctx.snap !== null ? ctx.snap.get(c) ?? null : null
      if (before === null) (ctx.snap ||= new Map()).set(c, (before = keysOf(c)))
    }
    for (let i = 0; i < ks.length; i++) {
      if (num && !canonNum(ks[i])) this.fail('INVALID_VALUE', `"${ks[i]}" is not the text of a finite number: a key of a number map`)
      this.rcMapPut(ctx, c, ks[i], g[ks[i]])
    }
    if (c.$len > ks.length) {
      for (let t = c.$head; t; ) {
        const nx: Cell | null = t.next
        if (!given(g, t.key)) this.removeCell(c, t)
        t = nx
      }
    }
    if (before !== null) {
      const want: string[] = []
      const had = new Set(before)
      for (let i = 0; i < before.length; i++) if (given(g, before[i])) want.push(before[i])
      for (let i = 0; i < ks.length; i++) if (!had.has(ks[i])) want.push(ks[i])
      const vals: any[] = new Array(want.length)
      let ok = true
      let t = c.$head
      for (let i = 0; i < want.length; i++) {
        const cell = c.$idx.get(want[i])!
        vals[i] = cell.v
        if (cell !== t) ok = false
        if (t) t = t.next
      }
      if (!ok) this.rcSettle(c, want, vals)
    }
  },

  /** `map.set(key, x)` for an entry value: a primitive in place, a model entry against the occupant of the key. */
  rcMapPut(this: Core, ctx: RCtx, c: MapNode, k: string, x: any): void {
    const cur = c.$idx.get(k)
    if (c.$item.kind !== 'model') {
      const w = primVal(c.$item, x)
      if (w === undefined) this.fail('INVALID_VALUE', 'invalid map value')
      if (cur) {
        if (!Object.is(cur.v, w)) {
          this.touchCell(c, cur)
          cur.v = w
          this.bumpColl(c, { key: k, vals: true })
        }
      } else this.insertCell(c, k, w, c.$tail)
      return
    }
    const occ: ModelNode | null = cur ? cur.v : null
    const node = this.rcMatch(ctx, c.$item, x, occ)
    const fresh = ctx.fresh
    const content = ctx.content
    if (node !== occ) {
      this.attach(node, c, k, c.$owner)
      const again = c.$idx.get(k)
      if (again) {
        this.setLink(again.v, null, null)
        this.touchCell(c, again)
        again.v = node
        this.bumpColl(c, { key: k, vals: true })
      } else this.insertCell(c, k, node, c.$tail)
    }
    if (content) {
      if (fresh) this.rcFill(ctx, node, x)
      else this.rcKept(ctx, node, x)
    }
  },

  rcSet(this: Core, c: Coll, g: any): void {
    let arr: any[]
    if (Array.isArray(g)) arr = g
    else if (isRec(g) && Array.isArray(g.$set)) arr = g.$set
    else return this.fail('INVALID_VALUE', `"${c.$prop}" is a set: give an array, a { $set } or the set it holds`)
    const keys: string[] = []
    const vals: any[] = []
    const seen = new Set<string>()
    for (let i = 0; i < arr.length; i++) {
      const v = primVal(c.$item, arr[i])
      if (v === undefined) this.fail('INVALID_VALUE', 'invalid set value')
      const k = String(v)
      if (seen.has(k)) continue
      seen.add(k)
      keys.push(k)
      vals.push(v)
    }
    this.rcSettle(c, keys, vals)
  },

  /**
   * Puts a collection in the state `keys` / `vals` (the cells that exist already hold their final value): the cells
   * that are not named leave, the new ones are inserted, and the order is that of `keys`. Nothing is written when the
   * collection already reads so.
   */
  rcSettle(this: Core, c: Coll, keys: string[], vals: any[]): void {
    const n = keys.length
    let res = 0
    for (let i = 0; i < n; i++) if (c.$idx.has(keys[i])) res++
    if (c.$len > res) {
      const want = new Set(keys)
      for (let t = c.$head; t; ) {
        const nx: Cell | null = t.next
        if (!want.has(t.key)) this.removeCell(c, t)
        t = nx
      }
    }
    // do the residents already read in the order of the entry?
    let ordered = true
    let t = c.$head
    for (let i = 0; i < n; i++) {
      const cell = c.$idx.get(keys[i])
      if (!cell) continue
      if (cell !== t) {
        ordered = false
        break
      }
      t = t.next
    }
    if (ordered) {
      if (res === n) return
      let prev: Cell | null = null
      for (let i = 0; i < n; i++) {
        const cell = c.$idx.get(keys[i])
        prev = cell ? cell : this.insertCell(c, keys[i], vals[i], prev)
      }
      return
    }
    for (let i = 0; i < n; i++) if (!c.$idx.has(keys[i])) this.insertCell(c, keys[i], vals[i], c.$tail)
    const cells: Cell[] = new Array(n)
    for (let i = 0; i < n; i++) cells[i] = c.$idx.get(keys[i])!
    this.reorder(c, cells)
  },
}
export type ReconcileOps = typeof ReconcileOps
