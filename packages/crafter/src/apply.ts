/**
 * Replica: applying a received batch. Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { CrafterError, resolve, RT } from './schema'
import { Cell, Coll, isPrimRT, MapNode, ModelNode, Node, sigOfNode } from './nodes'
import { canonNum, CRec, freezeScanned, jsonScan, jsonText, leafType, primVal, refNullable, RRec, sameLeaf } from './leaf'
import { dateFromForm } from './date'
import { fieldOfWire, itemOfWire, ROOT_PROP, rtOfWire, Waiting } from './infer'
import { epochOf } from './core'
import type { Core, ReadonlyBatch, ReadonlyPatch } from './core'

/**
 * Where the object that a `null` of an `add` waits for comes from (choice 59, rule 4): the moves out of the limbo, by
 * destination. Built on the first need of an observable() container.
 */
function waitingOf(patches: ReadonlyArray<ReadonlyPatch>, limbo: Map<string, { v: any }>): Waiting {
  let moveTo: Map<string, string> | null = null
  return {
    rtAt: (path: string): RT | null => {
      if (moveTo === null) {
        moveTo = new Map()
        for (const q of patches) if (q.op === 'move' && typeof q.from === 'string' && q.from.startsWith('/$limbo/')) moveTo.set(q.path, q.from.slice(8))
      }
      const slot = moveTo.get(path)
      const held = slot === undefined ? undefined : limbo.get(slot)
      return held !== undefined && held.v instanceof ModelNode ? sigOfNode(held.v) : null
    },
  }
}

const isIndex = (v: unknown): boolean => Number.isSafeInteger(v) && (v as number) >= 0

/** A batch that has `forkFrom` or `base` is a fork batch, well formed or `BAD_PATCH` (EP11). */
function checkForkBatch(batch: ReadonlyBatch, epoch: number): void {
  const base: any = batch.base
  if (!isIndex(batch.forkFrom) || batch.forkFrom !== batch.id) {
    throw new CrafterError('BAD_PATCH', 'the forkFrom of a fork batch is its id, a non-negative safe integer, and comes with a base')
  }
  if (base === null || typeof base !== 'object' || !isIndex(base.epoch) || !isIndex(base.id)) {
    throw new CrafterError('BAD_PATCH', 'the base of a fork batch is { epoch, id }, two non-negative safe integers')
  }
  if (!(epoch > base.epoch)) throw new CrafterError('BAD_PATCH', 'the epoch of a fork batch is above the epoch of its base')
}

export const ApplyOps = {
  // ---- replica: applying a received batch ---------------------------------------------------------

  applyBatch(this: Core, batch: ReadonlyBatch): void {
    if (this.waking) {
      this.queue.push(() => this.applyBatch(batch))
      return
    }
    if (this.depth > 0) throw new CrafterError('BAD_PATCH', 'a batch cannot be applied inside a step')
    if (!batch || typeof batch.id !== 'number' || !Array.isArray(batch.patches)) {
      throw new CrafterError('BAD_PATCH', 'a batch is { id, origin, patches }')
    }
    const epoch = batch.epoch === undefined ? 0 : epochOf(batch.epoch, 'a batch')
    const forkFrom = batch.forkFrom
    // the form is judged before the pair (EP11)
    if (forkFrom !== undefined || batch.base !== undefined) checkForkBatch(batch, epoch)
    const at = this.batchId
    const atEpoch = this.epoch
    // the expected pair (EP13): a fork batch is judged by its base, the other batches by their own pair
    const expected = forkFrom === undefined
      ? epoch === atEpoch && batch.id === at + 1
      : batch.base!.epoch === atEpoch && batch.base!.id === at
    if (!expected) {
      const base = forkFrom === undefined ? '' : ` on base (epoch ${batch.base!.epoch}, step ${batch.base!.id})`
      throw new CrafterError('BATCH_GAP', `the container is at (epoch ${atEpoch}, step ${at}), the batch is (epoch ${epoch}, step ${batch.id})${base}: it does not follow`)
    }
    try {
      if (forkFrom === undefined) this.rootStep(() => this.applyPatches(batch.patches), batch)
      else this.applyForkBatch(batch, epoch, forkFrom)
    } catch (e) {
      // the batch is acquired (the pair moved): what comes out is the error of an observer, as it is
      if (this.batchId !== at || this.epoch !== atEpoch) throw e
      if (e instanceof CrafterError && e.code === 'BAD_PATCH') throw e
      throw new CrafterError('BAD_PATCH', e instanceof Error ? e.message : String(e))
    }
  },

  /**
   * A received fork batch (EP14): the root step of any received batch, with the epoch and the fork step moved once the
   * commit cannot fail, before `seal` calls the listeners.
   */
  applyForkBatch(this: Core, batch: ReadonlyBatch, epoch: number, forkFrom: number): void {
    this.begin()
    try {
      this.applyPatches(batch.patches)
      if (this.doomed || this.rootDoomed) throw new CrafterError('TRANSACTION_DOOMED', 'a write failed in this transaction (or an object could not be given its state back): it is refused')
      this.prepare(batch)
    } catch (e) {
      this.rollback()
      throw e
    }
    this.epoch = epoch
    this.forkFrom = forkFrom
    this.seal(batch)
  },

  idsOfNode(this: Core, n: any, into: Set<string>): void {
    if (n instanceof ModelNode) {
      into.add(n.$id)
      for (const prop of n.$t.keys as string[]) this.idsOfNode(n.$v[prop], into)
    } else if (n instanceof Coll) {
      for (let t = n.$head; t; t = t.next) this.idsOfNode(t.v, into)
    }
  },

  applyPatches(this: Core, patches: ReadonlyArray<ReadonlyPatch>): void {
    const bad = (m: string): never => {
      throw new CrafterError('BAD_PATCH', m)
    }
    const limbo = new Map<string, { v: any }>()
    const removedIds = new Set<string>()
    const addedIds = new Set<string>()
    const addedPaths = new Set<string>()
    const carved = new Set<string>()

    const parse = (path: unknown): string[] => {
      if (typeof path !== 'string') return bad('a path must be a string')
      if (path === '') return []
      if (path[0] !== '/') return bad(`path must start with "/": ${path}`)
      const segs = path.slice(1).split('/').map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'))
      if (this.flat && !this.free && segs[0] !== '$limbo') segs.unshift(ROOT_PROP)
      return segs
    }
    const split = (path: unknown): { segs: string[]; parentSegs: string[]; seg: string; limbo: boolean } => {
      const segs = parse(path)
      if (segs.length === 0) bad('the root cannot be patched')
      if (segs[0] === '$limbo') {
        if (segs.length !== 2) bad(`bad limbo path ${path}`)
        return { segs, parentSegs: [], seg: segs[1], limbo: true }
      }
      return { segs, parentSegs: segs.slice(0, -1), seg: segs[segs.length - 1], limbo: false }
    }
    const hasField = (n: ModelNode, seg: string): boolean =>
      seg[0] !== '$' && Object.prototype.hasOwnProperty.call(n.$t.props, seg)
    const childOf = (p: Node, seg: string): any => {
      if (p instanceof ModelNode) {
        if (!hasField(p, seg)) bad(`no field "${seg}"`)
        return p.$v[seg]
      }
      if (p.$kind === 'set') return bad(`cannot descend into a set with "${seg}"`)
      const cell = p.$idx.get(seg)
      if (!cell) return bad(`no element "${seg}"`)
      return cell.v
    }
    const descend = (segs: string[]): Node => {
      let cur: Node = this.root
      for (const seg of segs) {
        const n = childOf(cur, seg)
        if (!(n instanceof ModelNode || n instanceof Coll)) return bad(`"${seg}" is not a node`)
        cur = n
      }
      return cur
    }
    const modelRT = (n: ModelNode, seg: string): RT | null => {
      if (!hasField(n, seg)) return bad(`no field "${seg}"`)
      const r = resolve(n.$t.props[seg])
      if (r.kind === 'model') return r
      if (r.kind === 'nullable' && resolve(r.inner).kind === 'model') return resolve(r.inner)
      return null
    }
    /**
     * Is the path at or under a node added by this batch (and not under a waiting node placed inside it)? The prefixes
     * of the path are tested from the longest, in a set: O(depth), whatever the size of the batch.
     */
    const underAdded = (path: string): boolean => {
      let carvedSeen = false
      for (let p = path; p.length > 0; p = p.slice(0, p.lastIndexOf('/'))) {
        if (!carvedSeen && addedPaths.has(p)) return true
        if (carved.has(p)) carvedSeen = true
      }
      return false
    }

    // created on the first need, in an observable() container only (nothing is allocated for a declared one)
    let wt: Waiting | null = null

    const build = (parent: Node, seg: string, wire: any, path: string): any => {
      if (parent instanceof ModelNode) {
        if (parent.$t.open === true) return this.openBuild(parent, seg, wire, (wt ||= waitingOf(patches, limbo)), path)
        const rr = modelRT(parent, seg)
        if (!rr) return bad(`only a node can be added to field "${seg}"`)
        return this.fromWire(rr, wire, this.stepNo)
      }
      const item = parent.$item
      if (item.kind === 'model') {
        if (!this.flat) return this.fromWire(item, wire, this.stepNo)
        const w = (wt ||= waitingOf(patches, limbo))
        return this.fromWire(item.dyn === true ? rtOfWire(wire, w, path) : item, wire, this.stepNo, w, path)
      }
      const pv = primVal(item, wire)
      if (pv !== undefined) return pv
      if (item.kind !== 'pending') return bad('invalid value')
      // the branch that refuses a declared collection: the first value of a collection whose type is pending fixes it
      if ((parent as any).$kp === true) this.fixKeys(parent, false)
      this.fixItem(parent, this.free ? this.freeWireItem(wire) : itemOfWire(wire, (wt ||= waitingOf(patches, limbo)), path))
      return build(parent, seg, wire, path)
    }

    const put = (parent: Node, seg: string, item: any, after: string | null | undefined): void => {
      if (parent instanceof ModelNode) {
        if (parent.$t.open === true) return this.openPut(parent, seg, item, after)
        const rr = modelRT(parent, seg)
        if (!rr) return bad(`only a node can be placed in field "${seg}"`)
        if (parent.$v[seg] !== null) bad(`field "${seg}" is not empty`)
        if (!(item instanceof ModelNode) || sigOfNode(item) !== rr) bad('wrong node type for this field')
        this.attach(item, parent, seg, parent)
        this.putSlot(parent, seg, item)
        return
      }
      if (parent.$kind === 'map' && (parent as MapNode).$num && !canonNum(seg)) bad(`"${seg}" is not the text of a finite number: a key of a number map`)
      if (parent.$idx.has(seg)) bad(`element "${seg}" already exists`)
      if (after === undefined) bad('"after" is required when inserting into a collection')
      let afterCell: Cell | null = null
      if (after !== null) {
        if (typeof after !== 'string') bad('bad "after"')
        afterCell = parent.$idx.get(after as string) ?? null
        if (!afterCell) bad(`"after" element "${after}" is not in the collection`)
      }
      if (parent.$item.kind === 'model') {
        if (!(item instanceof ModelNode) || (sigOfNode(item) !== parent.$item && parent.$item.dyn !== true)) bad('wrong node type for this collection')
        if (parent.$kind === 'list' && item.$id !== seg) bad(`id mismatch: path says "${seg}", node says "${item.$id}"`)
        this.attach(item, parent, seg, parent.$owner)
      } else {
        const pi = primVal(parent.$item, item)
        if (pi !== undefined) item = pi
        else {
          // the branch that refuses a declared collection: a node that arrives by a move types a pending collection (choice 59, rule 4)
          if (parent.$item.kind !== 'pending' || !(item instanceof ModelNode)) bad('invalid value')
          if ((parent as any).$kp === true) this.fixKeys(parent, false)
          this.fixItem(parent, sigOfNode(item))
          return put(parent, seg, item, after)
        }
        if (parent.$kind === 'set' && String(item) !== seg) bad('set value does not match its segment')
      }
      this.insertCell(parent, seg, item, afterCell)
    }

    const take = (parent: Node, seg: string): { v: any } => {
      if (parent instanceof ModelNode) {
        if (parent.$t.open === true) return this.openTake(parent, seg)
        if (!hasField(parent, seg)) bad(`no field "${seg}"`)
        const v = parent.$v[seg]
        if (!(v instanceof ModelNode)) return bad(`cannot remove or move "${seg}" (a leaf uses replace)`)
        this.setLink(v, null, null)
        this.putSlot(parent, seg, null)
        return { v }
      }
      const cell = parent.$idx.get(seg)
      if (!cell) return bad(`no element "${seg}"`)
      const v = cell.v
      this.removeCell(parent, cell)
      return { v }
    }

    const idsOfItem = (item: any): Set<string> => {
      const ids = new Set<string>()
      this.idsOfNode(item, ids)
      return ids
    }

    for (const p of patches) {
      const fromLimbo = p.op === 'move' && parse(p.from)[0] === '$limbo'
      for (const touched of p.op === 'move' ? (fromLimbo ? [p.from] : [p.from, p.path]) : [p.path]) {
        if (typeof touched === 'string' && underAdded(touched)) bad(`${p.op} at or under a node added by the same batch: ${touched}`)
      }
      switch (p.op) {
        case 'add': {
          const t = split(p.path)
          if (t.limbo) bad('add into the limbo')
          const parent = descend(t.parentSegs)
          if ((p as any).keys !== undefined) this.openKeysFlag(parent, (p as any).keys)
          const item = build(parent, t.seg, p.value, p.path)
          for (const id of idsOfItem(item)) {
            if (removedIds.has(id)) bad(`id "${id}" is removed and added again in one batch (use a move)`)
            addedIds.add(id)
          }
          put(parent, t.seg, item, p.after)
          addedPaths.add(p.path)
          break
        }
        case 'remove': {
          const t = split(p.path)
          if (t.limbo) bad('remove from the limbo')
          const taken = take(descend(t.parentSegs), t.seg)
          if (taken.v instanceof Coll) this.dropColl(taken.v)
          for (const id of idsOfItem(taken.v)) {
            if (addedIds.has(id)) bad(`id "${id}" is added and removed in one batch`)
            removedIds.add(id)
          }
          break
        }
        case 'move': {
          const f = split(p.from)
          const t = split(p.path)
          let taken: { v: any }
          if (f.limbo) {
            const slot = limbo.get(f.seg)
            if (!slot) return bad(`limbo slot ${f.seg} is empty`)
            limbo.delete(f.seg)
            taken = slot
          } else taken = take(descend(f.parentSegs), f.seg)
          if (t.limbo) {
            if (limbo.has(t.seg)) bad(`limbo slot ${t.seg} is already used`)
            if ((p as any).keys !== undefined) bad('"keys" is only for the patch that brings a key into a map')
            limbo.set(t.seg, taken)
          } else {
            const parent = descend(t.parentSegs)
            // the move that brings the first key of a map says it is a number map (choice 59, rule 5)
            if ((p as any).keys !== undefined) this.openKeysFlag(parent, (p as any).keys)
            put(parent, t.seg, taken.v, p.after)
          }
          if (fromLimbo) carved.add(p.path)
          break
        }
        case 'reorder': {
          const t = split(p.path)
          if (t.limbo) bad('reorder in the limbo')
          const target = descend(t.segs)
          if (target instanceof ModelNode && target.$t.open === true) {
            this.openReorder(target, p.order)
            break
          }
          if (!(target instanceof Coll)) return bad('reorder applies to a list, a map or a set')
          const order: unknown = p.order
          if (!Array.isArray(order) || order.length !== target.$len) bad('order must hold exactly the keys of the collection')
          const cells: Cell[] = new Array(target.$len)
          const seen = new Set<string>()
          for (let i = 0; i < cells.length; i++) {
            const k = (order as unknown[])[i]
            if (typeof k !== 'string' || seen.has(k)) bad('order must hold each key of the collection once')
            seen.add(k as string)
            const cell = target.$idx.get(k as string)
            if (!cell) bad(`order names "${k}", which is not in the collection`)
            cells[i] = cell!
          }
          this.reorder(target, cells)
          break
        }
        case 'replace': {
          const t = split(p.path)
          if (t.limbo) bad('replace in the limbo')
          const parent = descend(t.parentSegs)
          if (parent instanceof ModelNode && parent.$v[t.seg] instanceof ModelNode && hasField(parent, t.seg) && modelRT(parent, t.seg) !== null) {
            // a node replaces the node of a model field (choice 62, H16): the old node is dead at the end of the batch
            if (p.value === null || typeof p.value !== 'object') bad('a node field takes a node, or leaves by remove')
            const item = build(parent, t.seg, p.value, p.path)
            for (const id of idsOfItem(item)) {
              if (removedIds.has(id)) bad(`id "${id}" is removed and added again in one batch (use a move)`)
              addedIds.add(id)
            }
            const taken = take(parent, t.seg)
            for (const id of idsOfItem(taken.v)) {
              if (addedIds.has(id)) bad(`id "${id}" is added and removed in one batch`)
              removedIds.add(id)
            }
            put(parent, t.seg, item, undefined)
            addedPaths.add(p.path)
          } else if (parent instanceof ModelNode) {
            if (!hasField(parent, t.seg)) bad(`no field "${t.seg}"`)
            let r = resolve(parent.$t.props[t.seg])
            let inner = leafType(r)
            if (inner.kind === 'pending') {
              // (a null key of a free object changes kind by a remove and an add, never a replace)
              if (this.free) bad('a null key takes another value by a remove then an add')
              // a field created as null takes the type of the first value it gets
              if (p.value === null) break
              const rt = fieldOfWire(p.value)
              if (!(isPrimRT(rt) || rt.kind === 'date')) bad('replace does not apply to a node')
              this.fixField(parent, t.seg, rt)
              r = resolve(parent.$t.props[t.seg])
              inner = leafType(r)
            }
            if (inner.kind === 'reference') {
              const cur = parent.$v[t.seg]
              if (p.value === null) {
                if (!refNullable(r)) bad('null is not valid here')
                if (cur !== null) this.setRef(parent, t.seg, null)
              } else {
                if (typeof p.value !== 'object' || typeof p.value.$ref !== 'string') bad('invalid reference')
                if (!(cur instanceof RRec && cur.id === p.value.$ref)) this.setRefPending(parent, t.seg, p.value.$ref)
              }
            } else if (inner.kind === 'opaque') {
              // a marker makes the replica build its own value
              if (p.value !== null && !(typeof p.value === 'object' && p.value.$opaque === inner.name)) bad('invalid opaque marker')
              // the declared factory, else null for a nullable field, else the field keeps its local value
              if (p.value !== null && !inner.create && r.kind !== 'nullable') break
              const next = p.value === null || !inner.create ? null : inner.create()
              if (!Object.is(parent.$v[t.seg], next) || next !== null) this.putSlot(parent, t.seg, next)
            } else if (inner.kind === 'custom') {
              const cur = parent.$v[t.seg]
              if (p.value === null) {
                if (r.kind !== 'nullable') bad('null is not valid here')
                if (cur !== null) {
                  this.handOver(cur, null)
                  this.putSlot(parent, t.seg, null)
                }
              } else {
                if (typeof p.value !== 'object' || p.value.$custom !== inner.name) bad('invalid custom state')
                if (cur instanceof CRec) {
                  const js = jsonText(p.value.state)
                  if (js === null) throw bad('the state of a custom object must have a JSON text')
                  this.hydrate(cur.obj, JSON.parse(js))
                  if (cur.js !== js) {
                    const rec = new CRec(cur.obj, js)
                    this.handOver(cur, rec)
                    this.putSlot(parent, t.seg, rec)
                  }
                } else this.putSlot(parent, t.seg, this.makeCustom(parent, t.seg, inner, p.value.state, 'BAD_PATCH'))
              }
            } else if (inner.kind === 'date') {
              // a state received is a new object, never a `hydrate` of the one held; the same time is nothing
              const cur = parent.$v[t.seg]
              if (p.value === null) {
                if (r.kind !== 'nullable') bad('null is not valid here')
                if (cur !== null) this.putSlot(parent, t.seg, null)
              } else {
                const d = dateFromForm(p.value)
                if (d === null) bad('invalid date state')
                if (!sameLeaf(r, cur, d)) this.putSlot(parent, t.seg, d)
              }
            } else if (inner.kind === 'frozen') {
              const scan = jsonScan(p.value)
              if (scan === 0) throw bad('invalid value')
              if (!sameLeaf(r, parent.$v[t.seg], p.value)) this.putSlot(parent, t.seg, freezeScanned(p.value, scan))
            } else {
              if (!isPrimRT(inner)) bad(`replace does not apply to "${t.seg}"`)
              const pv = p.value === null && r.kind === 'nullable' ? null : primVal(inner, p.value)
              if (pv === undefined) bad('invalid value')
              if (!Object.is(parent.$v[t.seg], pv)) this.putSlot(parent, t.seg, pv)
            }
          } else {
            const cell = parent.$idx.get(t.seg)
            if (!cell) bad(`no element "${t.seg}"`)
            if (parent.$kind === 'set' || parent.$item.kind === 'model') bad('replace never applies to a node or a set value')
            const pv = primVal(parent.$item, p.value)
            if (pv === undefined) bad('invalid value')
            if (!Object.is(cell!.v, pv)) {
              this.noteAt(parent, cell!)
              this.touchCell(parent, cell!)
              cell!.v = pv
              this.bumpColl(parent, { key: t.seg, vals: true })
            }
          }
          break
        }
        default:
          bad(`unknown op ${(p as any).op}`)
      }
    }
    if (limbo.size > 0) bad(`limbo is not empty at the end of the batch: ${Array.from(limbo.keys()).join(', ')}`)
    this.resolveRefs(true)
  },
}
export type ApplyOps = typeof ApplyOps
