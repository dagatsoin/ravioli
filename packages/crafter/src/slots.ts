/**
 * Model slots: reads and writes of the fields, references (inverse index, judgement at commit), custom objects,
 * attachment of nodes. Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { CrafterError, resolve, RT } from './schema'
import { Coll, isModel, isPrimRT, ModelNode, Node, RefList, RefSlot, sigOfNode } from './nodes'
import { CRec, freezeScanned, isRec, jsonScan, jsonText, leafType, primVal, refNullable, replacesOccupant, RRec, sameLeaf } from './leaf'
import { dateOf } from './date'
import type { Core } from './core'

/** The custom objects attached to a field (of any container): an object is attached to one field at a time. */
const attachedObjects = new WeakSet<object>()
const GONE: RT = { kind: 'model', name: '$gone', props: {}, keys: [] }

export const SlotOps = {
  // ---- model slots -----------------------------------------------------------------------------------

  readSlot(this: Core, n: ModelNode, prop: string): any {
    n.$check()
    this.track(n, prop)
    const v = n.$v[prop]
    return v instanceof CRec ? v.obj : v instanceof RRec ? v.target : v
  },

  // ---- references --------------------------------------------------------------------------------------

  refSlot(this: Core, n: ModelNode, prop: string): RefSlot {
    const m = (n.$rs ||= new Map())
    let s = m.get(prop)
    if (!s) m.set(prop, (s = new RefSlot(n, prop)))
    return s
  },

  /** Records the slot in the inverse index of its target (journaled). */
  linkRef(this: Core, n: ModelNode, prop: string, t: ModelNode): void {
    const s = this.refSlot(n, prop)
    const set = (t.$refs ||= new RefList())
    if (set.has(s)) return
    set.add(s)
    if (this.depth > 0) {
      const log = this.refLog
      log[this.refN++] = t
      log[this.refN++] = s
      log[this.refN++] = true
    }
  },

  unlinkRef(this: Core, n: ModelNode, prop: string, t: ModelNode): void {
    const s = this.refSlot(n, prop)
    if (!t.$refs || !t.$refs.delete(s)) return
    if (this.depth > 0) {
      const log = this.refLog
      log[this.refN++] = t
      log[this.refN++] = s
      log[this.refN++] = false
    }
  },

  /** Writes a reference field (target or null) as a write of the step: slot, inverse index, channel. */
  setRef(this: Core, n: ModelNode, prop: string, t: ModelNode | null): void {
    const old = n.$v[prop]
    if (old instanceof RRec && old.target) this.unlinkRef(n, prop, old.target)
    let rec: RRec | null = null
    if (t) {
      rec = new RRec(t.$id, t)
      this.linkRef(n, prop, t)
    }
    this.putSlot(n, prop, rec)
  },

  /** A reference received by id: the target is looked up once the batch is complete. */
  setRefPending(this: Core, n: ModelNode, prop: string, id: string): void {
    const old = n.$v[prop]
    if (old instanceof RRec && old.target) this.unlinkRef(n, prop, old.target)
    const rec = new RRec(id, null)
    this.unresolved.push({ n, prop, rec })
    this.putSlot(n, prop, rec)
  },

  /** Resolves the received references. `published`: the target must be in the tree (end of a batch). */
  resolveRefs(this: Core, published: boolean): void {
    const list = this.unresolved
    this.unresolved = []
    for (const { n, prop, rec } of list) {
      if (n.$v[prop] !== rec) continue
      if (published && !this.pub(this.afterView, n)) continue
      const t = this.ids.get(rec.id)
      const want = leafType(n.$t.props[prop]).target
      if (!t || t.$t !== resolve(want)) throw new CrafterError('BAD_PATCH', `reference "${rec.id}" has no target`)
      if (published && !this.pub(this.afterView, t)) throw new CrafterError('BAD_PATCH', `reference "${rec.id}" has no published target`)
      rec.target = t
      this.linkRef(n, prop, t)
    }
  },

  /**
   * Commit judgement of the references, on the net result: every node that is not published after the step (and its
   * subtree) is dying; a published referrer of a dying target is refused, or set to null (`nullify`, a write of the step).
   */
  judgeRefs(this: Core, received: boolean): void {
    for (const m of this.linkTouched) {
      if (m.$live && !this.pub(this.afterView, m)) this.scanDying(m, received)
    }
  },

  scanDying(this: Core, n: ModelNode, received: boolean): void {
    if (n.$dstep === this.stepNo) return
    n.$dstep = this.stepNo
    if (n.$refs && n.$refs.size > 0) {
      // a fixed order, by the state alone: the ids of the referrers then the field names (code units, never locale)
      const refs = n.$refs.toArray()
      // the order shows only in the patches (and `lastBatch`): no sort when this commit writes none (NESTED-ARBITRATION fix 6)
      if (refs.length > 1 && (this.subscribers.length > 0 || this.alwaysEmit)) refs.sort((a, b) => (a.n.$id < b.n.$id ? -1 : a.n.$id > b.n.$id ? 1 : a.prop < b.prop ? -1 : a.prop > b.prop ? 1 : 0))
      for (const s of refs) {
        if (!this.pub(this.afterView, s.n)) continue
        if (received || leafType(s.n.$t.props[s.prop]).options?.onDelete !== 'nullify') {
          throw new CrafterError('DANGLING_REFERENCE', `"${s.prop}" points at a node that is removed`)
        }
        this.setRef(s.n, s.prop, null)
      }
    }
    for (const prop of n.$t.keys as string[]) {
      const v = n.$v[prop]
      if (v instanceof ModelNode) this.scanDying(v, received)
      else if (v instanceof Coll && v.$item.kind === 'model') {
        for (let t = v.$head; t; t = t.next) this.scanDying(t.v, received)
      }
    }
  },

  // ---- custom objects ------------------------------------------------------------------------------

  /** Builds the object of a `custom` field from a known state (`hydrate` is called without signal back). */
  makeCustom(this: Core, owner: ModelNode, prop: string, l: RT, state: any, code: 'INVALID_VALUE' | 'BAD_PATCH' = 'INVALID_VALUE'): CRec {
    const js = this.customText(state, code, prop)
    const obj = l.options?.create ? l.options.create() : new l.cls()
    this.hydrate(obj, JSON.parse(js))
    return this.wireCustom(owner, prop, obj, js, code)
  },

  /** The JSON text of a custom state (the known state Crafter owns); a state with none is refused with `code`. */
  customText(this: Core, state: any, code: 'INVALID_VALUE' | 'BAD_PATCH', prop: string): string {
    const js = jsonText(state)
    if (js === null) this.fail(code, `"${prop}": the state of a custom object must have a JSON text`)
    return js
  },

  /** Attaches `obj` to the field: one object, one field; Crafter subscribes to it (the record keeps the unsubscribe). */
  wireCustom(this: Core, owner: ModelNode, prop: string, obj: any, js: string, code: 'INVALID_VALUE' | 'BAD_PATCH' = 'INVALID_VALUE'): CRec {
    // a state signalled during `subscribe` is the known state of the new record
    const sub = this.subscribeObj(obj, owner, prop, false, code)
    const rec = new CRec(obj, sub.has ? sub.js : js)
    rec.unsub = sub.un
    return rec
  },

  /** Subscribes again a record that is given back by a rollback: a state signalled during `subscribe` is absorbed. */
  subscribeRec(this: Core, rec: CRec, owner: ModelNode, prop: string): void {
    rec.unsub = this.subscribeObj(rec.obj, owner, prop, true).un
  },

  /**
   * Subscribes to `obj`. A state it signals synchronously during `subscribe` is not a change of the step: it is
   * returned (`has`, `js`) to be the known state of the record, or dropped when `absorb`.
   */
  subscribeObj(this: Core, obj: any, owner: ModelNode, prop: string, absorb: boolean, code: 'INVALID_VALUE' | 'BAD_PATCH' = 'INVALID_VALUE'): { un: () => void; has: boolean; js: string } {
    if (typeof obj.subscribe !== 'function' || typeof obj.hydrate !== 'function') {
      this.fail('SCHEMA_ERROR', `"${prop}": a custom object needs hydrate(state) and subscribe(listener)`)
    }
    if (attachedObjects.has(obj)) {
      this.fail(
        'CUSTOM_ALREADY_ATTACHED',
        `"${prop}": this custom object is already attached to a field; to share it, put it in a model that holds the custom field and share that model through a reference`,
      )
    }
    const pre = { on: true, has: false, js: 'null', bad: false }
    const un = obj.subscribe((s: any) => {
      if (!pre.on) return this.signal(owner, prop, obj, s)
      if (!absorb && this.hydrating === 0) {
        // never throw from inside `subscribe`: the unsubscribe is not in hand yet; the refusal comes after it
        const js = jsonText(s)
        if (js === null) pre.bad = true
        else {
          pre.js = js
          pre.has = true
        }
      }
    })
    pre.on = false
    if (pre.bad) {
      if (typeof un === 'function') {
        try {
          un()
        } catch (e) {
          this.onError(e)
        }
      }
      this.fail(code, `"${prop}": the state of a custom object must have a JSON text`)
    }
    if (typeof un !== 'function') this.fail('SCHEMA_ERROR', `"${prop}": subscribe must return the unsubscribe function`)
    attachedObjects.add(obj)
    return { un, has: pre.has, js: pre.js }
  },

  /** The object leaves its field: Crafter unsubscribes (once). */
  unsubscribeRec(this: Core, rec: CRec): void {
    const un = rec.unsub
    if (un === null) return
    rec.unsub = null
    attachedObjects.delete(rec.obj)
    try {
      un()
    } catch (e) {
      this.onError(e)
    }
  },

  /** `next` takes the place of `prev` in a slot: the same object keeps its subscription, another one is released. */
  handOver(this: Core, prev: any, next: any): void {
    if (!(prev instanceof CRec) || prev.unsub === null) return
    if (next instanceof CRec && next.obj === prev.obj) {
      next.unsub = prev.unsub
      prev.unsub = null
    } else this.unsubscribeRec(prev)
  },

  hydrate(this: Core, obj: any, state: any): void {
    this.hydrating++
    try {
      obj.hydrate(state)
    } finally {
      this.hydrating--
    }
  },

  /** The change signal of a custom object: a write of the step (an implicit root step outside any step). */
  signal(this: Core, n: ModelNode, prop: string, obj: any, state: any): void {
    if (this.hydrating > 0) return
    // the text is taken now, during the listener call (choice 53), also for a signal that waits in the queue
    const js = jsonText(state)
    // inside a step (the usual case) no closure is allocated
    if (this.depth > 0) this.signalWrite(n, prop, obj, js)
    else if (this.owned) this.refuseSignal(n, prop, obj, js)
    else if (this.waking) {
      if (js === null) {
        const cur = n.$v[prop]
        if (n.$live && cur instanceof CRec && cur.obj === obj) this.fail('INVALID_VALUE', `"${prop}": the state of a custom object must have a JSON text`)
        return
      }
      this.queue.push(() => this.rootStep(() => this.signalWrite(n, prop, obj, js)))
    } else this.rootStep(() => this.signalWrite(n, prop, obj, js))
  },

  /**
   * Owned container, no open transaction (choice 74): nothing moves. A state equal to the known one is nothing; any other is
   * refused, the object is given the known state back by `hydrate` (its error goes to `onError`) and the caller gets
   * `WRITE_OUTSIDE_STEP`. An object that left its field is ignored.
   */
  refuseSignal(this: Core, n: ModelNode, prop: string, obj: any, js: string | null): void {
    const cur = n.$v[prop]
    if (!n.$live || !(cur instanceof CRec) || cur.obj !== obj) return
    if (js !== null && cur.js === js) return
    try {
      this.hydrate(obj, cur.copy())
    } catch (e) {
      this.onError(e)
    }
    throw new CrafterError('WRITE_OUTSIDE_STEP', `"${prop}": a custom object signalled a change outside any transaction; the owner of the model must write inside a transaction`)
  },

  /** The write of a signal, inside a step: the text (one stringify) is the known state, the equality is that of the texts. */
  signalWrite(this: Core, n: ModelNode, prop: string, obj: any, js: string | null): void {
    const cur = n.$v[prop]
    if (!n.$live || !(cur instanceof CRec) || cur.obj !== obj) return
    if (js === null) this.fail('INVALID_VALUE', `"${prop}": the state of a custom object must have a JSON text`)
    if (cur.js === js) return
    const rec = new CRec(obj, js)
    this.handOver(cur, rec)
    this.putSlot(n, prop, rec)
  },

  /** Writes a slot value (old value kept at the first write of the step, stamp). */
  putSlot(this: Core, n: ModelNode, prop: string, value: any): void {
    const tl = n.$touched
    if (n.$vstep !== this.stepNo) {
      n.$vstep = this.stepNo
      // the old values of the last step that wrote this node leave the notebook (nothing is retained longer than before)
      for (let i = n.$tn - 1; i > 0; i -= 2) tl[i] = undefined
      n.$tn = 0
      this.modelsTouched[this.modelsN++] = n
    }
    let seen = false
    const tn = n.$tn
    for (let i = 0; i < tn; i += 2) {
      if (tl[i] === prop) {
        seen = true
        break
      }
    }
    if (!seen) {
      const old = n.$v[prop]
      tl[tn] = prop
      tl[tn + 1] = old
      n.$tn = tn + 2
      if (this.lv !== 0) {
        // inside a nested transaction: the value this write replaces, for an abandon (in line, no call)
        const t = this.fTop
        const log = this.fLog
        log[t] = n
        log[t + 1] = prop
        log[t + 2] = old
        log[t + 3] = true
        this.fTop = t + 4
        if (t + 4 - this.fBase > 4 * this.fLimit) this.compactFields()
      }
    } else if (this.lv !== 0) {
      // a write of the same slot as the last entry of the level adds none
      const t = this.fTop
      const log = this.fLog
      if (!(t > this.fBase && log[t - 4] === n && log[t - 3] === prop)) {
        log[t] = n
        log[t + 1] = prop
        log[t + 2] = n.$v[prop]
        log[t + 3] = false
        this.fTop = t + 4
        if (t + 4 - this.fBase > 4 * this.fLimit) this.compactFields()
      }
    }
    n.$v[prop] = value
    this.bump(n, prop)
  },

  writeSlot(this: Core, n: ModelNode, prop: string, value: any): void {
    this.assertStep()
    n.$check()
    const r = this.fieldOf(n, prop)
    const kind = r.kind
    if (kind === 'model' || (kind === 'nullable' && resolve(r.inner).kind === 'model')) {
      if (value === null) {
        if (kind === 'model') this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        const cur = n.$v[prop]
        if (cur === null) return
        this.setLink(cur, null, null)
        this.putSlot(n, prop, null)
        return
      }
      if (!isModel(value)) {
        // plain data is an entry (choice 55): reconciled with the node in place
        if (isRec(value)) return this.assignEntry(n, prop, resolve(kind === 'model' ? r : r.inner), value)
        this.fail('INVALID_VALUE', `"${prop}" expects a model instance or an entry`)
      }
      if (!this.sameModelType(resolve(kind === 'model' ? r : r.inner), value)) {
        if (value.$c !== this && value.$c.obs !== null) this.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
        this.fail('INVALID_VALUE', `"${prop}" expects a model instance`)
      }
      if (!replacesOccupant(n.$v[prop], value)) return
      this.attach(value, n, prop, n)
      const cur = n.$v[prop]
      if (cur !== null) this.setLink(cur, null, null)
      this.putSlot(n, prop, value)
      return
    }
    if (kind === 'list' || kind === 'map' || kind === 'set') {
      // the collection stays; an entry (an array, a record, a wire form) is reconciled with its content (choice 55)
      const c = n.$v[prop] as Coll
      if (value === c) return
      if (Array.isArray(value) || isRec(value)) return this.assignColl(c, value)
      this.fail('INVALID_VALUE', `"${prop}" is a collection: give an array or a record`)
    }
    // leaf
    const leafRT = leafType(r)
    if (value === undefined) this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    if (leafRT.kind === 'reference') {
      if (value === null) {
        if (!refNullable(r)) this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        if (n.$v[prop] !== null) this.setRef(n, prop, null)
        return
      }
      if (!isModel(value) || value.$t !== resolve(leafRT.target)) this.fail('INVALID_VALUE', `"${prop}" expects an instance of its target type`)
      value.$check()
      if (value.$c !== this) this.fail('INVALID_VALUE', 'the target belongs to another container')
      const cur = n.$v[prop]
      if (cur instanceof RRec && cur.target === value) return
      this.setRef(n, prop, value)
      return
    }
    if (value === null && (kind === 'nullable' || leafRT.kind === 'opaque')) {
      if (n.$v[prop] !== null) {
        this.handOver(n.$v[prop], null)
        this.putSlot(n, prop, null)
      }
      return
    }
    if (leafRT.kind === 'opaque') {
      if (!Object.is(n.$v[prop], value)) this.putSlot(n, prop, value)
      return
    }
    if (leafRT.kind === 'custom') {
      if (value === null || typeof value !== 'object' || !(value instanceof leafRT.cls)) {
        this.fail('INVALID_VALUE', `"${prop}" expects an instance of its custom class`)
      }
      const cur = n.$v[prop]
      if (cur instanceof CRec && cur.obj === value) return
      const rec = this.wireCustom(n, prop, value, cur instanceof CRec ? cur.js : 'null')
      this.handOver(cur, rec)
      this.putSlot(n, prop, rec)
      return
    }
    if (leafRT.kind === 'frozen') {
      const scan = jsonScan(value)
      if (scan === 0) this.fail('INVALID_VALUE', `"${prop}" only holds pure JSON`)
      if (sameLeaf(r, n.$v[prop], value)) return
      this.putSlot(n, prop, freezeScanned(value, scan))
      return
    }
    const w = value === null || !isPrimRT(leafRT) ? undefined : primVal(leafRT, value)
    if (w === undefined) {
      if (leafRT.kind === 'date') return this.writeDate(n, prop, r, value)
      this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    }
    if (Object.is(n.$v[prop], w)) return
    this.putSlot(n, prop, w)
  },

  /** Writes a date field: a CrafterDate is held as it is, a native Date is copied; the same time as the held one is no change. */
  writeDate(this: Core, n: ModelNode, prop: string, r: RT, value: any): void {
    const d = dateOf(value)
    if (d === null) this.fail('INVALID_VALUE', `"${prop}" expects a Date or a CrafterDate that has a time`)
    if (sameLeaf(r, n.$v[prop], d)) return
    this.putSlot(n, prop, d)
  },

  /** The resolved type of a field, kept per type (a `lazy` type is not unwrapped at every write). */
  fieldOf(this: Core, n: ModelNode, prop: string): RT {
    const m = n.$open ? n.$t.fr : n.$fr
    const r = m[prop]
    // a resolved type is an object; what Object.prototype offers under a field's name (toString, valueOf...) is not
    if (typeof r === 'object' && r !== null) return r
    // a key removed from an open object in this step has no type: it reads as a slot that holds an object (nothing to emit)
    const t = n.$t.props[prop]
    return (m[prop] = t === undefined ? GONE : resolve(t))
  },

  sameModelType(this: Core, r: RT, v: ModelNode): boolean {
    return sigOfNode(v) === r
  },

  /** Checks and detaches `node` from its current slot so that it can be attached to (target, key). */
  attach(this: Core, node: ModelNode, target: Node, key: string, targetOwnerForCycle: Node): void {
    node.$check()
    if (node.$c !== this) this.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
    // cycle: the target must not be inside node
    let a: Node | null = targetOwnerForCycle
    while (a) {
      if (a === node) this.fail('CYCLE', 'a node cannot be moved into its own subtree')
      a = a instanceof ModelNode ? a.$parent : a.$owner
    }
    const p = node.$parent
    if (p) this.vacate(node, p)
    this.setLink(node, target, key)
  },

  vacate(this: Core, node: ModelNode, p: Node): void {
    if (p instanceof ModelNode) {
      // the object of an added key leaves: the key goes away (choice 59, rule 8), as `openTake` does for a `move`
      if (p.$open === true && this.vacateKey(p, node.$pkey!)) return
      this.putSlot(p, node.$pkey!, null)
    } else {
      const cell = p.$idx.get(node.$pkey!)
      if (cell) this.removeCell(p, cell)
    }
  },
}
export type SlotOps = typeof SlotOps
