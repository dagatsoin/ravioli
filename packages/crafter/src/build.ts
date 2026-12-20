/**
 * Creation of nodes: from an Input (fresh ids) or from a wire form (ids kept). Methods of the kernel (`this: Core`),
 * assigned to its prototype in core.ts.
 */
import { CrafterError, resolve, RT } from './schema'
import { Cell, Coll, isModel, isPrimRT, ListNode, MapNode, ModelNode, ObsNode, SetNode } from './nodes'
import { canonNum, freezeScanned, esc, GAP, isRec, jsonScan, primVal, refNullable, RRec } from './leaf'
import type { Waiting } from './infer'
import { dateOf, dateFromForm, DATE_FORM } from './date'
import { OpenList, OpenMap, OpenSet } from './open'
import type { Core } from './core'

/**
 * One node class per resolved model type for the whole process, shared by every container of the schema (so the hot
 * paths see one hidden class, not one per container). The accessors read the container from the instance (`this.$c`);
 * `$fr` is per type.
 */
const Classes = new WeakMap<RT, any>()

export const BuildOps = {
  // ---- creation --------------------------------------------------------------------------------------

  classOf(this: Core, t: RT): any {
    let cls = Classes.get(t)
    if (cls) return cls
    cls = t.open === true ? class extends ObsNode {} : class extends ModelNode {}
    // defined, not assigned: an assignment would walk the chain to the Proxy of an observable class
    Object.defineProperty(cls.prototype, '$fr', { value: {}, writable: true, configurable: true })
    const open = t.open === true
    for (const prop of t.keys as string[]) {
      // in an observable class `nullable` means "created as null": only those fields go through `writeOpen`
      Object.defineProperty(cls.prototype, prop, {
        get: open
          ? function (this: ModelNode) {
              return this.$c.readOpen(this, prop)
            }
          : function (this: ModelNode) {
              return this.$c.readSlot(this, prop)
            },
        // three literals, so that a declared model and an observable one never share a setter (and its feedback vector)
        set: !open
          ? function (this: ModelNode, v: any) {
              this.$c.writeSlot(this, prop, v)
            }
          : t.props[prop].kind === 'nullable'
            ? function (this: ModelNode, v: any) {
                this.$c.writeOpen(this, prop, v)
              }
            : function (this: ModelNode, v: any) {
                this.$c.writeSlot(this, prop, v)
              },
        enumerable: true,
        configurable: true,
      })
    }
    Classes.set(t, cls)
    return cls
  },

  /** Builds a model node from an Input (fresh ids). */
  fromInput(this: Core, t: RT, input: any, bornStep: number): ModelNode {
    const Cls = this.classOf(t)
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = this.newId()
    if (this.ids.has(n.$id)) this.fail('DUPLICATE_ID', `id "${n.$id}" is already held by the container`)
    this.ids.set(n.$id, n)
    if (bornStep >= 0) {
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.born.push(n)
    }
    if (input === null || typeof input !== 'object') throw new CrafterError('INVALID_VALUE', `input of "${t.name}" must be an object`)
    if (t.open === true) {
      this.openInput(n, t, input, bornStep)
      return n
    }
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      const given = input[prop]
      n.$v[prop] = this.buildSlot(n, prop, r, given, prop in input && given !== undefined, bornStep)
    }
    return n
  },

  buildSlot(this: Core, owner: ModelNode, prop: string, r: RT, given: any, has: boolean, bornStep: number): any {
    switch (r.kind) {
      case 'str': case 'num': case 'bool':
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing "${prop}" in the input`)
        {
          const w = primVal(r, given)
          if (w !== undefined) return w
        }
        throw new CrafterError('INVALID_VALUE', `invalid value for "${prop}" in the input (expects a ${r.kind === 'str' ? 'string' : r.kind === 'num' ? 'finite number' : 'boolean'})`)
      case 'model': {
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing model "${prop}" in the input`)
        if (this.flat && given instanceof ModelNode) {
          // an observable given inside the value of `observable()`: moved here, with its id
          this.attach(given, owner, prop, owner)
          return given
        }
        const child = this.fromInput(r, given, bornStep)
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable': {
        const inner = resolve(r.inner)
        if (!has || given === null) return null
        return this.buildSlot(owner, prop, inner, given, true, bornStep)
      }
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        if (has) {
          // one shape test per collection field: a list and a set take an array, a map takes plain data
          if (!(r.kind === 'map' ? isRec(given) : Array.isArray(given))) {
            throw new CrafterError('INVALID_VALUE', `"${prop}" is a ${r.kind}: give ${r.kind === 'map' ? 'a record' : 'an array'}`)
          }
          this.fillColl(c, given, bornStep)
        }
        return c
      }
      case 'frozen': {
        const v = has ? given : r.initial
        const scan = jsonScan(v)
        if (scan === 0) throw new CrafterError('INVALID_VALUE', `"${prop}" only holds pure JSON`)
        return freezeScanned(v, scan)
      }
      case 'opaque':
        return r.create ? r.create() : null
      case 'reference': {
        if (!has || given === null) {
          if (refNullable(r)) return null
          if (!has) throw new CrafterError('SCHEMA_ERROR', `missing reference "${prop}" in the input`)
          throw new CrafterError('INVALID_VALUE', `"${prop}" does not accept null`)
        }
        if (typeof given !== 'object' || typeof given.$ref !== 'string') {
          throw new CrafterError('INVALID_VALUE', `"${prop}" expects { $ref: id }`)
        }
        const t = this.ids.get(given.$ref)
        if (!t || t.$t !== resolve(r.target)) throw new CrafterError('INVALID_VALUE', `"${prop}": no instance of the target type has id "${given.$ref}"`)
        this.linkRef(owner, prop, t)
        return new RRec(t.$id, t)
      }
      case 'date': {
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing date "${prop}" in the input`)
        if (given === null) throw new CrafterError('INVALID_VALUE', `"${prop}" does not accept null`)
        const d = dateOf(given) ?? dateFromForm(given)
        if (d === null) throw new CrafterError('INVALID_VALUE', `"${prop}" expects a Date, a CrafterDate or { $custom: "${DATE_FORM}", state }`)
        return d
      }
      case 'custom':
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing custom "${prop}" in the input`)
        if (given === null || typeof given !== 'object' || given.$custom !== r.name) {
          throw new CrafterError('INVALID_VALUE', `"${prop}" needs { $custom: "${r.name}", state } in the input`)
        }
        return this.makeCustom(owner, prop, r, given.state)
      default:
        throw new CrafterError('SCHEMA_ERROR', `type "${r.kind}" is not supported yet`)
    }
  },

  newColl(this: Core, r: RT, owner: ModelNode, prop: string): Coll {
    // an `Open*` class only for a collection that has something pending (items or keys): a typed one runs the declared code
    const c: Coll = this.flat && (r.kpend === true || resolve(r.item).kind === 'pending')
      ? r.kind === 'list' ? new OpenList() : r.kind === 'map' ? new OpenMap() : new OpenSet()
      : r.kind === 'list' ? new ListNode() : r.kind === 'map' ? new MapNode() : new SetNode()
    c.$bs = this.stepNo
    if (r.kpend === true) (c as OpenMap).$kp = true
    c.$c = this
    c.$kind = r.kind as 'list' | 'map' | 'set'
    c.$item = resolve(r.item)
    c.$owner = owner
    c.$prop = prop
    if (r.num === true) (c as MapNode).$num = true
    const k = c.$item.kind
    if (r.kind !== 'set' && !(isPrimRT(c.$item) || k === 'model' || k === 'pending')) {
      throw new CrafterError('SCHEMA_ERROR', 'collection items must be primitives or models')
    }
    return c
  },

  /** Appends a cell to a collection that is being built (no copy-on-write: the collection is not shared yet). */
  rawPush(this: Core, c: Coll, key: string, v: any): void {
    const cell = new Cell(key, v)
    cell.live = true
    cell.ord = c.$len * GAP
    cell.prev = c.$tail
    if (c.$tail) c.$tail.next = cell
    else c.$head = cell
    c.$tail = cell
    c.$len++
    c.$idx.set(key, cell)
  },

  fillColl(this: Core, c: Coll, given: any, bornStep: number): void {
    const item = (x: any): any => {
      if (c.$item.kind !== 'model') {
        const w = primVal(c.$item, x)
        if (w === undefined) throw new CrafterError('INVALID_VALUE', 'invalid collection item')
        return w
      }
      const n = this.fromInput(c.$item, x, bornStep)
      n.$parent = c
      return n
    }
    if (c.$kind === 'list') {
      for (const x of given as any[]) {
        const v = item(x)
        const key = isModel(v) ? v.$id : this.newId()
        if (isModel(v)) v.$pkey = key
        this.rawPush(c, key, v)
      }
    } else if (c.$kind === 'map') {
      const num = (c as MapNode).$num
      for (const k of Object.keys(given)) {
        if (num && !canonNum(k)) throw new CrafterError('INVALID_VALUE', `"${k}" is not the text of a finite number: a key of a number map`)
        const v = item(given[k])
        if (isModel(v)) v.$pkey = k
        this.rawPush(c, k, v)
      }
    } else {
      for (const x of given as any[]) {
        const w = primVal(c.$item, x)
        if (w === undefined) throw new CrafterError('INVALID_VALUE', 'invalid set item')
        if (!c.$idx.has(String(w))) this.rawPush(c, String(w), w)
      }
    }
  },

  create(this: Core, t: RT, input: any): ModelNode {
    this.assertStep()
    try {
      return this.fromInput(resolve(t), input, this.stepNo)
    } catch (e) {
      if (e instanceof CrafterError) this.doomed = true
      throw e
    }
  },

  /**
   * Builds a model node from a wire form (ids kept). With `bornStep >= 0` the node is born in that step (strict).
   * `wt` and `at` (observable() replicas only): where a `null` that waits for its object comes from, and the path of `w`.
   */
  fromWire(this: Core, t: RT, w: any, bornStep = -1, wt?: Waiting, at = ''): ModelNode {
    const Cls = this.classOf(t)
    if (w === null || typeof w !== 'object' || typeof w.$id !== 'string') throw new CrafterError('BAD_PATCH', 'a model needs a string $id')
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = w.$id
    if (this.ids.has(w.$id)) throw new CrafterError('BAD_PATCH', `id "${w.$id}" already exists`)
    this.ids.set(w.$id, n)
    if (bornStep >= 0) {
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.born.push(n)
    }
    if (t.open === true) {
      this.openFromWire(n, t, w, bornStep, wt, at)
      return n
    }
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      n.$v[prop] = this.slotFromWire(n, prop, r, w[prop], bornStep)
    }
    return n
  },

  slotFromWire(this: Core, owner: ModelNode, prop: string, r: RT, x: any, bornStep: number, wt?: Waiting, at = ''): any {
    const strict = bornStep >= 0
    switch (r.kind) {
      case 'model': {
        // a newborn's required field that will receive a waiting node is null in its `add` (checked at the end of the batch)
        if (x === null && strict) return null
        const child = this.fromWire(r, x, bornStep, wt, wt === undefined ? '' : at + '/' + esc(prop))
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable':
        return x === null ? null : this.slotFromWire(owner, prop, resolve(r.inner), x, bornStep, wt, at)
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        const val = (key: string, y: any): any => {
          if (c.$item.kind !== 'model') {
            if (strict && primVal(c.$item, y) === undefined) throw new CrafterError('BAD_PATCH', `invalid value at "${prop}"`)
            return y === 0 ? 0 : y
          }
          const m = this.fromWire(c.$item, y, bornStep, wt, wt === undefined ? '' : at + '/' + esc(prop) + '/' + esc(key))
          m.$parent = c
          m.$pkey = key
          return m
        }
        if (r.kind === 'list') {
          for (const e of x.$list) {
            const key = c.$item.kind === 'model' ? e.value?.$id : e.$id
            if (typeof key !== 'string' || (c.$item.kind === 'model' && e.$id !== key)) throw new CrafterError('BAD_PATCH', 'bad list cell')
            if (c.$idx.has(key)) throw new CrafterError('BAD_PATCH', 'duplicate list id')
            this.rawPush(c, key, val(key, e.value))
          }
        } else if (r.kind === 'map') {
          const num = (c as MapNode).$num
          if (x.$keys !== (num ? 'number' : undefined)) throw new CrafterError('BAD_PATCH', `"${prop}": $keys must be ${num ? '"number"' : 'absent'}`)
          for (const e of x.$map) {
            if (typeof e.$key !== 'string' || c.$idx.has(e.$key) || (num && !canonNum(e.$key))) throw new CrafterError('BAD_PATCH', 'bad map key')
            this.rawPush(c, e.$key, val(e.$key, e.value))
          }
        } else {
          for (const v of x.$set) {
            if (strict && primVal(c.$item, v) === undefined) throw new CrafterError('BAD_PATCH', 'bad set value')
            if (!c.$idx.has(String(v))) this.rawPush(c, String(v), v === 0 ? 0 : v)
          }
        }
        return c
      }
      case 'frozen': {
        const scan = jsonScan(x)
        if (scan === 0) throw new CrafterError('BAD_PATCH', `"${prop}" only holds pure JSON`)
        return freezeScanned(x, scan)
      }
      case 'opaque':
        return x === null || x === undefined || !r.create ? null : r.create()
      case 'reference': {
        if (x === null) {
          if (refNullable(r)) return null
          throw new CrafterError('BAD_PATCH', `"${prop}" does not accept null`)
        }
        if (typeof x !== 'object' || typeof x.$ref !== 'string') throw new CrafterError('BAD_PATCH', `"${prop}" needs a $ref`)
        const rec = new RRec(x.$ref, null)
        this.unresolved.push({ n: owner, prop, rec })
        return rec
      }
      case 'date': {
        const d = dateFromForm(x)
        if (d === null) throw new CrafterError('BAD_PATCH', `"${prop}" needs { $custom: "${DATE_FORM}", state: <milliseconds> }`)
        return d
      }
      case 'custom':
        if (x === null || typeof x !== 'object' || x.$custom !== r.name) throw new CrafterError('BAD_PATCH', `"${prop}" needs a $custom state`)
        return this.makeCustom(owner, prop, r, x.state, 'BAD_PATCH')
      default:
        if (strict && !(isPrimRT(r) && primVal(r, x) !== undefined)) throw new CrafterError('BAD_PATCH', `invalid value for "${prop}"`)
        return x === 0 ? 0 : x
    }
  },
}
export type BuildOps = typeof BuildOps
