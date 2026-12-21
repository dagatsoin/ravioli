/**
 * The open shape of `observable()` objects (decisions Q5 and Q6, choice 57): types that are fixed by the first value
 * (per instance), keys added after creation, and what the language does not let Crafter see.
 *
 * Cost model: a declared model never meets this file. The Proxy sits behind the whole prototype chain of the classes of
 * `observable()` only (`ObsNode`, in place of `ModelNode.prototype`): a lookup that finds nothing in the object or its
 * class reaches it, and the fields of the layout (accessors of the class) never do. The layout of a node is shared by
 * its class (one per signature); the first change that is specific to a node (a pending type fixed, a key added or
 * removed) gives it a private copy of the layout, cloned once per step (`openLayout`). Added keys are fields of that
 * private layout beyond `nf`: they use the slots, the journal and the channels of the fields (`$v`, `$touched`,
 * `track(n, key)`), plus one channel `$keys` for the set and the order of the keys.
 */
import { CrafterError, RT } from './schema'
import { Coll, ListNode, MapNode, ModelNode, ObsNode, SetNode, sigOfNode } from './nodes'
import { esc, isRec, leafWire, wlis } from './leaf'
import { addedOfWire, fieldOfWire, itemTypeOf, itemTypeOfPrim, rtOfLeaf, normValue, Norm, sigOf, Typed, validKey, Waiting, XTRA } from './infer'
import type { Core, Patch, View } from './core'
import { resolve } from './schema'

// ---- the Proxy behind the class ----------------------------------------------------------------------------

const objectProto = Object.prototype

/**
 * Placed in the chain in place of `Object.prototype`: only a read that found nothing (`get`) and a write of a key that
 * is not an own property (`set`) are served. `delete obj.k` and `key in obj` are not (no trap: the language gives them
 * no receiver, so a trap could not tell which object is asked), nor is `Object.keys`.
 */
// The target inherits from `ModelNode.prototype`, so `instanceof ModelNode` crosses the Proxy without calling JavaScript:
// there is no `getPrototypeOf` trap (choice 57: `instanceof` must not go through the traps).
const ObsProxy: any = new Proxy(Object.create(ModelNode.prototype), {
  get(_t: any, key: string | symbol, receiver: any): any {
    if (typeof key === 'symbol' || key[0] === '$' || key in objectProto) return Reflect.get(objectProto, key, receiver)
    const c: Core | undefined = receiver?.$c
    return c === undefined ? undefined : c.readAdded(receiver, key)
  },
  set(_t: any, key: string | symbol, value: any, receiver: any): boolean {
    const c: Core | undefined = receiver?.$c
    // the node is being built (no core yet): its own `$` fields are plain assignments in the constructor (the build of the
    // package has no `useDefineForClassFields`), and an assignment of a key that is not yet an own property comes here
    if (c === undefined) {
      if (typeof key !== 'string' || key[0] !== '$' || receiver === undefined || receiver === null) return false
      Object.defineProperty(receiver, key, { value, writable: true, enumerable: true, configurable: true })
      return true
    }
    c.writeAdded(receiver, key, value)
    return true
  },
})
Object.setPrototypeOf(ObsNode.prototype, ObsProxy)

// ---- collections of an open object: the type of an empty one is fixed by its first element -------------------

const itemOf = (c: Core, x: any, prim: boolean): RT => c.itemTypeFor(x, prim)

export class OpenList extends ListNode {
  private pend(items: any[]): void {
    if (this.$item.kind === 'pending' && items.length > 0) {
      this.$c.assertStep()
      this.$check()
      this.$c.fixItem(this, itemOf(this.$c, items[0], false))
    }
  }
  push(...items: any[]): number {
    this.pend(items)
    return super.push(...items)
  }
  unshift(...items: any[]): number {
    this.pend(items)
    return super.unshift(...items)
  }
  insert(index: number, ...items: any[]): void {
    this.pend(items)
    super.insert(index, ...items)
  }
  splice(start: number, deleteCount?: number, ...items: any[]): any[] {
    this.pend(items)
    return super.splice(start, deleteCount as number, ...items)
  }
}

export class OpenMap extends MapNode {
  /** The kind of the keys is pending. */
  $kp = false
  /** Step in which the kind of the keys was fixed. */
  $fixK = -1
  set(key: any, x: any): this {
    const c = this.$c
    if (this.$kp || this.$item.kind === 'pending') {
      c.assertStep()
      this.$check()
      if (this.$kp) {
        if (typeof key === 'number' && Number.isFinite(key)) c.fixKeys(this, true)
        else if (typeof key === 'string') c.fixKeys(this, false)
        else c.fail('INVALID_VALUE', 'the keys of a map are strings or finite numbers')
      }
      if (this.$item.kind === 'pending') c.fixItem(this, itemOf(c, x, false))
    }
    return super.set(key, x)
  }
}

export class OpenSet extends SetNode {
  add(v: any): this {
    if (this.$item.kind === 'pending') {
      this.$c.assertStep()
      this.$check()
      this.$c.fixItem(this, itemOf(this.$c, v, true))
    }
    return super.add(v)
  }
}

// ---- helpers --------------------------------------------------------------------------------------------------

const isCollKind = (k: string): boolean => k === 'list' || k === 'map' || k === 'set'
const collSlot = (r: RT | undefined): boolean => r !== undefined && r.kind === 'nullable' && isCollKind(r.inner.kind)
const nodeish = (x: any): boolean => x instanceof ModelNode || x instanceof Coll
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const badPatch = (m: string): never => {
  throw new CrafterError('BAD_PATCH', m)
}

interface Item { depth: number; coll: number; ord: number; patch: () => Patch }

/** The owner of a collection that left its place: dead, so the collection is dead (`$live` and `$check` read its owner). */
const DEAD_OWNER: ModelNode = new ModelNode()
DEAD_OWNER.$live = false

const sameCollType = (a: RT, b: RT): boolean =>
  a.kind === b.kind &&
  (a.item.kind === 'pending' || b.item.kind === 'pending' || sigOf(a.item) === sigOf(b.item)) &&
  (a.num === b.num || a.kpend === true || b.kpend === true)

export const OpenOps = {
  // ---- the private layout --------------------------------------------------------------------------------------

  /** The private layout of an open node, cloned once per step (the layout at the start of the step stays in `$ot`). */
  openLayout(this: Core, n: ModelNode): RT {
    const old = n.$t
    if (this.depth === 0) {
      // being built (a hydration, a node of a batch not yet in a step): no journal
      if (!n.$open) this.cloneLayout(n, old)
      return n.$t
    }
    if (n.$lstep === this.stepNo) {
      if (this.lv === 0) return n.$t
      // inside a nested transaction: cloned once per level, the layout it found is kept for an abandon
      const f = this.levels[this.lv - 1]
      if (f.lay !== null && f.lay.has(n)) return n.$t
      ;(f.lay ||= new Set()).add(n)
      this.layLog.push(n, old, false)
      this.cloneLayout(n, old)
      return n.$t
    }
    n.$ot = old
    n.$lstep = this.stepNo
    this.layoutTouched.push(n)
    if (this.lv !== 0) {
      ;(this.levels[this.lv - 1].lay ||= new Set()).add(n)
      this.layLog.push(n, old, true)
    }
    this.cloneLayout(n, old)
    return n.$t
  },

  /** An abandon: the layouts, the pending types, the kinds of keys and the dropped collections the level changed are as they were. */
  abandonOpen(this: Core, f: { layMark: number; tcMark: number; dropMark: number; fixMark: number; dcMark: number; ocMark: number }): void {
    const ly = this.layLog
    for (let i = ly.length - 3; i >= f.layMark; i -= 3) {
      const n: ModelNode = ly[i]
      n.$t = ly[i + 1]
      n.$open = n.$t.base !== undefined
      if (ly[i + 2] === true) {
        // the first clone of the step was made in this level: the node leaves the layouts of the step
        n.$lstep = -1
        n.$ot = null
        this.layoutTouched.pop()
      }
    }
    if (ly.length > f.layMark) ly.length = f.layMark
    const k = this.typedColls
    for (let i = k.length - 4; i >= f.tcMark; i -= 4) {
      const c: any = k[i]
      c.$item = k[i + 1]
      c.$num = k[i + 2]
      c.$kp = k[i + 3]
    }
    if (k.length > f.tcMark) k.length = f.tcMark
    this.numIx = null
    const fx = this.fixLog
    for (let i = fx.length - 2; i >= f.fixMark; i -= 2) fx[i].$fixK = fx[i + 1]
    if (fx.length > f.fixMark) fx.length = f.fixMark
    const dl = this.dropLog
    for (let i = dl.length - 2; i >= f.dropMark; i -= 2) dl[i].$bs = dl[i + 1]
    if (dl.length > f.dropMark) dl.length = f.dropMark
    if (this.ownLog.length > f.ocMark) this.restoreOwners(f.ocMark)
    if (this.droppedColls.length > f.dcMark) {
      this.killDroppedAbandoned(f.dcMark, true)
      this.droppedColls.length = f.dcMark
    }
  },

  /** A rollback gives the collections that `openPut` re-parented their old owner and key back (backwards: the oldest wins). */
  restoreOwners(this: Core, from: number): void {
    const o = this.ownLog
    for (let i = o.length - 3; i >= from; i -= 3) {
      o[i].$owner = o[i + 1]
      o[i].$prop = o[i + 2]
    }
    o.length = from
  },

  /**
   * Collections dropped since `from` in a refused level: the ones the rollback put back in their slot live on, the others (created
   * in the level and replaced or removed in it) are dead like the last one (`killLostColls`). Rollback path only.
   */
  killDroppedAbandoned(this: Core, from: number, nested: boolean): void {
    const d = this.droppedColls
    for (let i = from; i < d.length; i++) {
      const c = d[i]
      if (c.$owner === DEAD_OWNER || c.$owner.$v[c.$prop] === c) continue
      if (nested) this.release(c)
      c.$owner = DEAD_OWNER
    }
  },

  cloneLayout(this: Core, n: ModelNode, old: RT): void {
    const base: RT = n.$open ? old.base : old
    n.$t = {
      kind: 'model', name: old.name, props: { ...old.props }, keys: (old.keys as string[]).slice(), base,
      nf: (base.keys as string[]).length, fr: { ...(n.$open ? old.fr : n.$fr) }, open: true, $identified: true, $sealed: true,
    }
    n.$open = true
  },

  /** The layout of a node as one of the two views of the step sees it. */
  layoutIn(this: Core, v: View, n: ModelNode): RT {
    return v === this.beforeView && n.$lstep === this.stepNo ? n.$ot! : n.$t
  },

  /** A pending field takes the type of its first value (nullable from then on). */
  fixField(this: Core, n: ModelNode, prop: string, rt: RT): void {
    const t = this.openLayout(n)
    const old = t.props[prop]
    t.props[prop] = { kind: 'nullable', inner: rt }
    delete t.fr[prop]
    if (this.depth > 0) this.typedFields.push(n, prop, old)
  },

  fixItem(this: Core, c: any, item: RT): void {
    this.typedColls.push(c, c.$item, c.$num, c.$kp)
    c.$item = item
  },

  fixKeys(this: Core, c: any, num: boolean): void {
    this.typedColls.push(c, c.$item, c.$num, c.$kp)
    c.$num = num
    c.$kp = false
    if (this.lv !== 0) this.fixLog.push(c, c.$fixK)
    c.$fixK = this.stepNo
  },

  itemTypeFor(this: Core, x: any, prim: boolean): RT {
    if (x === undefined || x === null) this.fail('INVALID_VALUE', 'a collection does not hold null or undefined')
    try {
      if (prim) {
        const p = itemTypeOfPrim(x)
        if (p === null) throw new CrafterError('INVALID_VALUE', 'a set holds primitives')
        return p
      }
      return itemTypeOf(x, this)
    } catch (e) {
      if (this.depth > 0) this.doomed = true
      throw e
    }
  },

  /** An array or a record assigned to a collection whose type is pending: the first element fixes it. */
  fixCollFromEntry(this: Core, c: any, g: any): void {
    if (c.$item.kind !== 'pending' && c.$kp !== true) return
    if (c.$kind === 'map') {
      if (!isRec(g)) return
      const ks = Object.keys(g)
      if (ks.length === 0) return
      if (c.$kp === true) this.fixKeys(c, false)
      if (c.$item.kind === 'pending') this.fixItem(c, this.itemTypeFor(g[ks[0]], false))
    } else if (Array.isArray(g) && g.length > 0) this.fixItem(c, this.itemTypeFor(g[0], c.$kind === 'set'))
  },

  // ---- reads and writes through the Proxy ----------------------------------------------------------------------

  /** The getter of a field of an `observable()` class: an observable object holds no custom object and no reference, so no `instanceof`. */
  readOpen(this: Core, n: ModelNode, prop: string): any {
    n.$check()
    this.track(n, prop)
    return n.$v[prop]
  },

  /** Reading a key the class does not have: an absent key reads `undefined` and registers the reader on its presence. */
  readAdded(this: Core, n: ModelNode, key: string): any {
    n.$check()
    this.track(n, key)
    return n.$v[key]
  },

  /** Writing a key the class does not have: an added key. */
  writeAdded(this: Core, n: ModelNode, key: any, value: any): void {
    this.assertStep()
    n.$check()
    if (!validKey(key)) this.fail('INVALID_VALUE', 'not a name an added key can take')
    if (has(n.$t.props, key)) {
      if (value === undefined) this.fail('INVALID_VALUE', `"${key}" cannot be undefined: remove() it`)
      return this.writeSlot(n, key, value)
    }
    if (value === undefined || value === null) this.fail('INVALID_VALUE', 'an added key always has a value')
    this.addKey(n, key, this.normGiven(value))
  },

  normGiven(this: Core, value: any): Norm {
    try {
      return normValue(value, this)
    } catch (e) {
      if (this.depth > 0) this.doomed = true
      throw e
    }
  },

  addKey(this: Core, n: ModelNode, key: string, nm: Norm): void {
    const t = this.openLayout(n)
    ;(t.keys as string[]).push(key)
    t.props[key] = nm.rt
    delete t.fr[key]
    let v: any
    try {
      v = this.buildSlot(n, key, nm.rt, nm.v, true, this.stepNo)
    } catch (e) {
      if (this.depth > 0) this.doomed = true
      throw e
    }
    this.putSlot(n, key, v)
    this.bump(n, '$keys')
    this.opn.push(n)
  },

  /** Removes an added key: true when it was there. */
  removeKey(this: Core, n: ModelNode, key: string): boolean {
    const t = n.$t
    if (!has(t.props, key)) return false
    const keys = t.keys as string[]
    const nf: number = t.nf ?? keys.length
    if (keys.indexOf(key) < nf) this.fail('INVALID_VALUE', 'a field of the layout cannot be removed')
    const v = n.$v[key]
    const lt = this.openLayout(n)
    ;(lt.keys as string[]).splice((lt.keys as string[]).indexOf(key), 1)
    delete lt.props[key]
    delete lt.fr[key]
    if (v instanceof ModelNode) this.setLink(v, null, null)
    else if (v instanceof Coll) this.dropColl(v)
    this.putSlot(n, key, undefined)
    this.bump(n, '$keys')
    this.opn.push(n)
    return true
  },

  /** A collection leaves its slot: its model items leave with it (they die at the commit). */
  dropColl(this: Core, c: Coll): void {
    if (c.$item.kind === 'model') for (let t = c.$head; t; t = t.next) this.setLink(t.v, null, null)
    if (this.lv !== 0) this.dropLog.push(c, c.$bs)
    c.$bs = this.stepNo
    this.droppedColls.push(c)
  },

  /** The setter of a field of an `observable()` class. */
  writeOpen(this: Core, n: ModelNode, prop: string, value: any): void {
    const r = this.fieldOf(n, prop)
    if (r.kind === 'nullable') {
      const k = r.inner.kind
      if (k === 'pending') return this.writePending(n, prop, value)
      if (isCollKind(k)) return this.writeNullColl(n, prop, r.inner, value)
    }
    this.writeSlot(n, prop, value)
  },

  writePending(this: Core, n: ModelNode, prop: string, value: any): void {
    this.assertStep()
    n.$check()
    if (value === null) return
    if (value === undefined) this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    const nm = this.normGiven(value)
    this.fixField(n, prop, nm.rt)
    this.writeOpen(n, prop, value)
  },

  /** A field that holds a collection or `null` (a field created as `null`, typed by a collection). */
  writeNullColl(this: Core, n: ModelNode, prop: string, ct: RT, value: any): void {
    this.assertStep()
    n.$check()
    const cur: Coll | null = n.$v[prop]
    if (value === null) {
      if (cur !== null) {
        this.dropColl(cur)
        this.putSlot(n, prop, null)
        this.opn.push(n)
      }
      return
    }
    if (cur !== null) {
      if (value === cur) return
      if (Array.isArray(value) || isRec(value)) return this.assignColl(cur, value)
      this.fail('INVALID_VALUE', `"${prop}" is a collection: give an array or a record`)
    }
    if (value === undefined) this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    const nm = this.normGiven(value)
    if (!sameCollType(ct, nm.rt)) this.fail('INVALID_VALUE', `"${prop}" holds another kind of collection`)
    let c: Coll
    try {
      c = this.buildSlot(n, prop, nm.rt, nm.v, true, this.stepNo)
    } catch (e) {
      if (this.depth > 0) this.doomed = true
      throw e
    }
    this.putSlot(n, prop, c)
    this.opn.push(n)
  },

  // ---- creation -------------------------------------------------------------------------------------------------

  /** The content of a new node of an open type: its layout from the input, then its added keys. */
  openInput(this: Core, n: ModelNode, t: RT, input: any, bornStep: number): void {
    for (const prop of t.keys as string[]) {
      let r = resolve(t.props[prop])
      let given = input[prop]
      if (given instanceof Typed) {
        if (r.kind === 'nullable') {
          this.fixField(n, prop, given.rt)
          r = this.fieldOf(n, prop)
        } else r = given.rt
        given = given.v
      }
      n.$v[prop] = this.buildSlot(n, prop, r, given, prop in input && given !== undefined, bornStep)
    }
    const extra: Array<[string, Norm]> | undefined = input[XTRA]
    if (extra !== undefined) for (const [k, nm] of extra) this.addBuilt(n, k, nm, bornStep)
  },

  /** An added key of a node that is being built (no journal: the node is new). */
  addBuilt(this: Core, n: ModelNode, key: string, nm: Norm, bornStep: number): void {
    const t = this.openLayout(n)
    ;(t.keys as string[]).push(key)
    t.props[key] = nm.rt
    n.$v[key] = this.buildSlot(n, key, nm.rt, nm.v, true, bornStep)
  },

  /** The content of a node of an open type from its wire form: the fields (pending ones typed by their value), the added keys. */
  openFromWire(this: Core, n: ModelNode, t: RT, w: any, bornStep: number, wt?: Waiting, at = ''): void {
    if (this.free) return this.freeFromWire(n, w, bornStep)
    for (const prop of t.keys as string[]) {
      let r = resolve(t.props[prop])
      const x = w[prop]
      if (x !== null && x !== undefined) {
        if (r.kind === 'nullable' && r.inner.kind === 'pending') {
          this.fixField(n, prop, fieldOfWire(x, false, wt, at + '/' + esc(prop)))
          r = this.fieldOf(n, prop)
        } else if (isCollKind(r.kind) && (r.item.kind === 'pending' || r.kpend === true)) r = fieldOfWire(x, false, wt, at + '/' + esc(prop))
      }
      n.$v[prop] = this.slotFromWire(n, prop, r, x, bornStep, wt, at)
    }
    if (w.$added !== undefined) this.openWireExtras(n, t, w, bornStep, wt, at)
  },

  /** The added keys of a wire form, once the fields are built. */
  openWireExtras(this: Core, n: ModelNode, t: RT, w: any, bornStep: number, wt?: Waiting, at = ''): void {
    for (const [key, rt, wire] of addedOfWire(w, t.props, wt, at)) {
      const t = this.openLayout(n)
      ;(t.keys as string[]).push(key)
      t.props[key] = rt
      n.$v[key] = this.slotFromWire(n, key, resolve(rt), wire, bornStep, wt, at)
    }
  },

  // ---- entries ----------------------------------------------------------------------------------------------------

  /** A new node of an open type takes the content of an entry. */
  rcFillOpen(this: Core, ctx: any, n: ModelNode, e: any): void {
    if (this.free) return this.freeFill(ctx, n, e)
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is plain data')
    const layout = sigOfNode(n).keys as string[]
    for (const prop of layout) {
      let r = this.fieldOf(n, prop)
      const g = e[prop]
      if (r.kind === 'nullable' && r.inner.kind === 'pending') {
        if (g === undefined || g === null) {
          n.$v[prop] = null
          continue
        }
        this.fixField(n, prop, this.normGiven(g).rt)
        r = this.fieldOf(n, prop)
      } else if (g === undefined && r.kind !== 'nullable' && !isCollKind(r.kind)) {
        this.fail('INVALID_VALUE', `missing "${prop}" in the entry`)
      }
      if (isCollKind(r.kind) && g !== undefined) {
        const c = this.newColl(r, n, prop)
        this.fixCollFromEntry(c, g)
        this.rcColl(ctx, c, g)
        n.$v[prop] = c
      } else n.$v[prop] = this.rcFresh(ctx, n, prop, r, g)
    }
    this.rcExtras(n, e, layout)
  },

  /** A node of an open type kept by an entry: what differs is written, the added keys are the entry's. */
  rcKeptOpen(this: Core, ctx: any, n: ModelNode, e: any): void {
    if (this.free) return this.freeKept(ctx, n, e)
    if (!isRec(e)) this.fail('INVALID_VALUE', 'an entry is plain data')
    const layout = sigOfNode(n).keys as string[]
    for (const prop of layout) {
      const r = this.fieldOf(n, prop)
      const g = e[prop]
      if (r.kind === 'nullable') {
        if (g === undefined || g === null) {
          if (n.$v[prop] !== null) this.writeOpen(n, prop, null)
        } else if (r.inner.kind === 'model') this.rcModelSlot(ctx, n, prop, resolve(r.inner), g)
        else this.writeOpen(n, prop, g)
        continue
      }
      if (g === undefined && !isCollKind(r.kind)) this.fail('INVALID_VALUE', `missing "${prop}" in the entry`)
      if (r.kind !== 'model' && !isCollKind(r.kind)) {
        this.writeSlot(n, prop, g)
        continue
      }
      if (isCollKind(r.kind)) this.fixCollFromEntry(n.$v[prop], g)
      this.rcSlot(ctx, n, prop, r, g)
    }
    this.rcExtras(n, e, layout)
  },

  /** The keys of an entry that the layout does not have are the added keys of the node: the others are removed. */
  rcExtras(this: Core, n: ModelNode, e: any, layout: string[]): void {
    const given = new Set<string>()
    for (const k of Object.keys(e)) {
      if (k[0] === '$' && k === '$id') continue
      if (layout.includes(k) || e[k] === undefined) continue
      if (!validKey(k)) this.fail('INVALID_VALUE', `"${k}" is not a name an added key can take`)
      given.add(k)
    }
    const keys = n.$t.keys as string[]
    const nf: number = n.$t.nf ?? keys.length
    for (const k of keys.slice(nf)) if (!given.has(k)) this.removeKey(n, k)
    for (const k of given) this.writeAdded(n, k, e[k])
  },

  // ---- wire form ---------------------------------------------------------------------------------------------------

  /** `$nullable` and `$added` of an open node, from its wire form where every key is a member. */
  openTail(this: Core, t: RT, o: any): any {
    if (this.free) return this.freeTail(t, o)
    const keys = t.keys as string[]
    const nf: number = t.nf ?? keys.length
    let nullable: string[] | null = null
    for (let i = 0; i < nf; i++) if (t.props[keys[i]].kind === 'nullable') (nullable ||= []).push(keys[i])
    if (keys.length > nf) {
      const added: any[] = []
      for (let i = nf; i < keys.length; i++) {
        // (an added key never holds null: a null is an object that waits for its `move`, which will place it)
        if (o[keys[i]] !== null) added.push({ $key: keys[i], value: o[keys[i]] })
        delete o[keys[i]]
      }
      if (added.length > 0) o.$added = added
    }
    if (nullable !== null) o.$nullable = nullable
    return o
  },

  /** The index of an added key in the layout the view sees, or -1 (a field of the layout, or not there). */
  addedIndex(this: Core, v: View, n: ModelNode, key: string): number {
    const t = this.layoutIn(v, n)
    const keys = t.keys as string[]
    const i = keys.indexOf(key)
    return i >= (t.nf ?? keys.length) ? i : -1
  },

  addedAfter(this: Core, v: View, n: ModelNode, key: string): string | null {
    const t = this.layoutIn(v, n)
    const keys = t.keys as string[]
    const i = keys.indexOf(key)
    return i <= (t.nf ?? keys.length) ? null : keys[i - 1]
  },

  // ---- emission ------------------------------------------------------------------------------------------------------

  /**
   * The structural patches of the objects whose keys changed in the step: the added keys and the collections of the
   * slots that may be `null`. A key that holds an object is carried by the links of the step (emit.ts), which ask
   * `addedAfter`; the others are here. `skip` collects the paths whose `replace` the structural patch replaces.
   */
  emitOpen(
    this: Core, D: View, A: View, collId: (c: any) => number, wireColl: (c: Coll) => any, ratio: number,
  ): { det: Item[]; att: Item[]; reo: Patch[]; skip: Set<string> } {
    const det: Item[] = []
    const att: Item[] = []
    const reo: Patch[] = []
    const skip = new Set<string>()
    const seen = new Set<ModelNode>()
    for (const n of this.opn) {
      if (seen.has(n)) continue
      seen.add(n)
      if (!this.pubN(D, n) || !this.pubN(A, n)) continue // (D is the after view in the inverse)
      const lt = this.layoutIn(D, n)
      const la = this.layoutIn(A, n)
      const ka = la.keys as string[]
      const kd = lt.keys as string[]
      const nf: number = la.nf ?? ka.length
      const pD = this.path(D, n)
      const pA = this.path(A, n)
      const dD = this.depthOf(D, n) + 1
      const dA = this.depthOf(A, n) + 1
      const cid = collId(n)
      for (let i = 0; i < nf; i++) {
        const p = ka[i]
        if (!collSlot(la.props[p]) && !collSlot(lt.props[p])) continue
        const dv = D.leaf(n, p)
        const av = A.leaf(n, p)
        if (dv === av) continue
        if (dv instanceof Coll) det.push({ depth: dD, coll: 0, ord: 0, patch: () => ({ op: 'remove', path: pD + '/' + esc(p) }) })
        if (av instanceof Coll) att.push({ depth: dA, coll: cid, ord: i, patch: () => ({ op: 'add', path: pA + '/' + esc(p), value: wireColl(av) }) })
      }
      const oa = kd.slice(nf)
      const na = ka.slice(nf)
      if (oa.length === 0 && na.length === 0) continue
      const inOld = new Set(oa)
      const inNew = new Set(na)
      const resident = (k: string): boolean => {
        if (!inOld.has(k) || !inNew.has(k)) return false
        if (sigOf(lt.props[k]) !== sigOf(la.props[k])) return false
        const a = D.leaf(n, k)
        const b = A.leaf(n, k)
        return nodeish(a) || nodeish(b) ? a === b : true
      }
      const stay = new Set<string>()
      for (const k of na) if (resident(k)) stay.add(k)
      const res = na.filter(k => stay.has(k))
      const resD = oa.filter(k => stay.has(k))
      const movers = new Set<string>()
      let reorder = false
      if (res.length > 1) {
        const rank = new Map<string, number>()
        resD.forEach((k, i) => rank.set(k, i))
        const seq = res.map(k => rank.get(k)!)
        let sorted = true
        for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1]) sorted = false
        if (!sorted) {
          const keep = wlis(seq, res.map(k => (nodeish(A.leaf(n, k)) ? res.length + 1 : 1)))
          const out = res.filter((_k, i) => !keep.has(i))
          if (out.some(k => nodeish(A.leaf(n, k))) || (out.length >= 3 && ratio * out.length > res.length)) reorder = true
          else for (const k of out) movers.add(k)
        }
      }
      for (const k of oa) {
        if (stay.has(k) && !movers.has(k)) continue
        skip.add(pA + '/' + esc(k))
        const v = D.leaf(n, k)
        if (v instanceof ModelNode) continue
        det.push({ depth: dD, coll: 0, ord: 0, patch: () => ({ op: 'remove', path: pD + '/' + esc(k) }) })
      }
      na.forEach((k, j) => {
        if (stay.has(k) && !movers.has(k)) return
        skip.add(pA + '/' + esc(k))
        const v = A.leaf(n, k)
        if (v instanceof ModelNode) return
        att.push({
          depth: dA,
          coll: cid,
          ord: nf + j,
          patch: () => ({
            op: 'add',
            path: pA + '/' + esc(k),
            value: v instanceof Coll ? wireColl(v) : leafWire(la.props[k], v),
            after: j === 0 ? null : na[j - 1],
          }),
        })
      })
      if (reorder) reo.push({ op: 'reorder', path: pA, order: na.slice() })
    }
    return { det, att, reo, skip }
  },

  // ---- the replica -----------------------------------------------------------------------------------------------------

  /** `keys: 'number'` on the `add` of a key into a map whose kind of keys is still pending. */
  openKeysFlag(this: Core, parent: any, keys: unknown): void {
    if (keys !== 'number' || !(parent instanceof MapNode) || (parent as any).$kp !== true) badPatch('"keys" is only for the add that fixes the keys of a map as numbers')
    this.fixKeys(parent, true)
  },

  /** The node, collection or leaf that an `add` at a key of an open object brings. */
  openBuild(this: Core, parent: ModelNode, seg: string, wire: any, wt: Waiting, path: string): any {
    if (this.free) return this.freeBuild(parent, seg, wire)
    if (wire === null || wire === undefined) badPatch('an add brings a value')
    if (has(parent.$t.props, seg)) {
      let r = this.fieldOf(parent, seg)
      if (r.kind === 'nullable' && r.inner.kind === 'pending') {
        this.fixField(parent, seg, fieldOfWire(wire, false, wt, path))
        r = this.fieldOf(parent, seg)
      }
      const inner = r.kind === 'nullable' ? r.inner : r
      if (inner.kind === 'model') return this.fromWire(inner, wire, this.stepNo, wt, path)
      if (r.kind === 'nullable' && isCollKind(inner.kind)) {
        const rt = fieldOfWire(wire, false, wt, path)
        if (!sameCollType(inner, rt)) badPatch(`"${seg}" holds another kind of collection`)
        return this.slotFromWire(parent, seg, rt, wire, this.stepNo, wt, path.slice(0, path.lastIndexOf('/')))
      }
      return badPatch(`only a node can be added to field "${seg}"`)
    }
    if (!validKey(seg)) badPatch(`"${seg}" is not a name an added key can take`)
    const x = this.slotFromWire(parent, seg, fieldOfWire(wire, false, wt, path), wire, this.stepNo, wt, path.slice(0, path.lastIndexOf('/')))
    // slotFromWire links a node to its owner; this one is not placed yet: `put` attaches it, and an attach would vacate (remove) the key it has just added
    if (x instanceof ModelNode) {
      x.$parent = null
      x.$pkey = null
    }
    return x
  },

  /** A node, collection or leaf takes a key of an open object: a slot that was empty, or a new added key after `after`. */
  openPut(this: Core, parent: ModelNode, seg: string, item: any, after: string | null | undefined): void {
    if (this.free) return this.freePut(parent, seg, item, after)
    const keys = parent.$t.keys as string[]
    const nf: number = parent.$t.nf ?? keys.length
    if (has(parent.$t.props, seg)) {
      if (keys.indexOf(seg) >= nf) badPatch(`element "${seg}" already exists`)
      const r = this.fieldOf(parent, seg)
      const inner = r.kind === 'nullable' ? r.inner : r
      if (parent.$v[seg] !== null) badPatch(`field "${seg}" is not empty`)
      if (item instanceof ModelNode) {
        // a field created as null takes the type of the object that a move brings (choice 59, rule 4)
        if (inner.kind === 'pending') this.fixField(parent, seg, sigOfNode(item))
        else if (inner.kind !== 'model' || sigOfNode(item) !== inner) badPatch('wrong node type for this field')
        this.attach(item, parent, seg, parent)
        this.putSlot(parent, seg, item)
      } else if (item instanceof Coll) {
        if (r.kind !== 'nullable' || !isCollKind(inner.kind)) badPatch(`only a node can be placed in field "${seg}"`)
        this.ownLog.push(item, item.$owner, item.$prop)
        item.$owner = parent
        item.$prop = seg
        this.putSlot(parent, seg, item)
        this.opn.push(parent)
      } else badPatch(`only a node can be placed in field "${seg}"`)
      return
    }
    if (after === undefined) badPatch('"after" is required when adding a key')
    if (!validKey(seg)) badPatch(`"${seg}" is not a name an added key can take`)
    let rt: RT | null
    if (item instanceof ModelNode) rt = sigOfNode(item)
    else if (item instanceof Coll) rt = { kind: item.$kind, item: item.$item, num: (item as any).$num === true, kpend: (item as any).$kp === true }
    else rt = rtOfLeaf(item)
    if (rt === null) badPatch('invalid value')
    let pos = nf
    if (after !== null) {
      const i = typeof after === 'string' ? keys.indexOf(after) : -1
      if (i < nf) badPatch(`"after" key "${after}" is not an added key`)
      pos = i + 1
    }
    const lt = this.openLayout(parent)
    ;(lt.keys as string[]).splice(pos, 0, seg)
    lt.props[seg] = rt!
    delete lt.fr[seg]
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

  /** An added key, or the collection of a slot that may be `null`, leaves its place (a node, a collection or a leaf). */
  openTake(this: Core, parent: ModelNode, seg: string): { v: any } {
    if (this.free) return this.freeTake(parent, seg)
    if (!has(parent.$t.props, seg)) badPatch(`no field "${seg}"`)
    const keys = parent.$t.keys as string[]
    const nf: number = parent.$t.nf ?? keys.length
    const v = parent.$v[seg]
    const i = keys.indexOf(seg)
    if (i >= nf) {
      if (v instanceof ModelNode) this.setLink(v, null, null)
      this.vacateKey(parent, seg)
      return { v }
    }
    if (v instanceof ModelNode) {
      this.setLink(v, null, null)
      this.putSlot(parent, seg, null)
      return { v }
    }
    if (v instanceof Coll && this.fieldOf(parent, seg).kind === 'nullable') {
      this.putSlot(parent, seg, null)
      this.opn.push(parent)
      return { v }
    }
    return badPatch(`cannot remove or move "${seg}" (a leaf uses replace)`)
  },

  /** An added key goes away from the layout of its object (nothing when `key` is a field of the layout): true when it went. */
  vacateKey(this: Core, n: ModelNode, key: string): boolean {
    // a free object that an entry moves out of its key: the walk settles the keys of the object that held it (free.ts)
    if (this.free) return false
    const keys = n.$t.keys as string[]
    const i = keys.indexOf(key)
    if (i < (n.$t.nf ?? keys.length)) return false
    const lt = this.openLayout(n)
    ;(lt.keys as string[]).splice(i, 1)
    delete lt.props[key]
    delete lt.fr[key]
    this.putSlot(n, key, undefined)
    this.bump(n, '$keys')
    this.opn.push(n)
    return true
  },

  /** `reorder` at the path of an open object: the order of its added keys. */
  openReorder(this: Core, n: ModelNode, order: unknown): void {
    if (this.free) badPatch('the keys of a free object carry no order of their own')
    const keys = n.$t.keys as string[]
    const nf: number = n.$t.nf ?? keys.length
    if (!Array.isArray(order) || order.length !== keys.length - nf) badPatch('order must hold exactly the added keys of the object')
    const seen = new Set<string>()
    for (const k of order as unknown[]) {
      if (typeof k !== 'string' || seen.has(k) || keys.indexOf(k) < nf) badPatch('order must hold each added key of the object once')
      seen.add(k as string)
    }
    const lt = this.openLayout(n)
    lt.keys = keys.slice(0, nf).concat(order as string[])
    this.bump(n, '$keys')
    this.opn.push(n)
  },

  // ---- net change, commit and rollback -----------------------------------------------------------------------------------

  /** The channel of the set and the order of the keys of an object: changed when the keys are not the same. */
  keysChanged(this: Core): void {
    for (const n of this.opn) {
      if (n.$lstep !== this.stepNo) continue
      const a = n.$ot!.keys as string[]
      const b = n.$t.keys as string[]
      let diff = a.length !== b.length
      for (let i = 0; !diff && i < a.length; i++) if (a[i] !== b[i]) diff = true
      if (!diff) continue
      const ch = n.$chans?.get('$keys')
      if (ch) this.changed.add(ch)
    }
  },

  /** What a commit keeps: a type is fixed only where a value is left, and dropped collections let go of their observers. */
  settleOpen(this: Core): void {
    const f = this.typedFields
    for (let i = f.length - 3; i >= 0; i -= 3) {
      const n: ModelNode = f[i]
      const prop: string = f[i + 1]
      if (n.$live && n.$v[prop] === null) {
        n.$t.props[prop] = f[i + 2]
        delete n.$t.fr[prop]
      }
    }
    this.restoreColls(true)
    for (const c of this.droppedColls) {
      if (c.$owner.$v[c.$prop] === c) continue
      // a collection that left its place is dead (choice 59, rule 7): its owner becomes a dead node, `$check` and `$live` keep their code
      this.release(c)
      c.$owner = DEAD_OWNER
    }
  },

  /**
   * Collections an abandon pushed out of their slot (created in the refused level, the old occupant is back): they are dead like
   * a dropped one (`settleOpen`). A nested level lets go of their channels at `seal`; a refused root step has no `seal`.
   */
  killLostColls(this: Core, lost: Coll[], nested: boolean): void {
    for (const c of lost) {
      // already dead, or back in its slot (a replica move that was refused): it lives
      if (c.$owner === DEAD_OWNER || c.$owner.$v[c.$prop] === c) continue
      if (nested) this.release(c)
      c.$owner = DEAD_OWNER
    }
  },

  restoreColls(this: Core, onlyEmpty: boolean): void {
    const k = this.typedColls
    for (let i = k.length - 4; i >= 0; i -= 4) {
      const c: any = k[i]
      if (onlyEmpty && c.$len !== 0) continue
      c.$item = k[i + 1]
      c.$num = k[i + 2]
      c.$kp = k[i + 3]
    }
  },

  rollbackOpen(this: Core): void {
    this.restoreColls(false)
    for (const n of this.layoutTouched) {
      if (n.$lstep !== this.stepNo) continue
      n.$t = n.$ot!
      n.$lstep = -1
      n.$open = n.$t.base !== undefined
    }
  },

  clearOpen(this: Core): void {
    for (const n of this.layoutTouched) n.$ot = null
    this.layoutTouched.length = 0
    this.opn.length = 0
    this.typedFields.length = 0
    this.typedColls.length = 0
    this.numIx = null
    this.droppedColls.length = 0
    this.ownLog.length = 0
  },
}
export type OpenOps = typeof OpenOps

// ---- the replica -------------------------------------------------------------------------------------------------------

export type { Item }
export { ObsProxy }
