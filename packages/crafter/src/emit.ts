/**
 * Emission of patches: the net difference between two views (before / after) of the step, as a list of patches.
 * Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { resolve } from './schema'
import { ATOM_RT } from './atom'
import { Cell, Coll, isModel, MapNode, ModelNode, Node } from './nodes'
import { esc, leafWire, lis, sameLeaf, wlis } from './leaf'
import type { Core, Patch, View } from './core'

/**
 * Ratio of the `reorder` form (choice 52 of spec/API.md): a change of order takes the `reorder` patch when `m >= 3` and
 * `REORDER_RATIO * m > r` (`r` residents, `m` of them to move), the same rule for lists, maps and sets.
 * Decided by Daniel on 2026-12-19 from the threshold spike on GLaDOS (i5-3210M, Node 22.23.4; the `move` form and the
 * `reorder` form forced in turn on the same net change, r from 4 to 6 250, m from 1 to r, step with a subscriber,
 * `applyBatch` of the twin, bytes of the batch; section 6 of bench/results/glados/REORDER-PATCH.md). At r = 6 250 and
 * m = 384 (a list): the step goes from 5.48 to 3.82 ms, `applyBatch` from 4.44 to 2.57 ms, the batch grows by 32 %
 * (52 506 to 69 488 bytes). It was 8; 16 is the largest ratio at which no measured axis gets worse than about a third.
 */
export const REORDER_RATIO = 16

/**
 * The order after of a collection whose change of order is certain to take the `reorder` form (choice 52), or null.
 * Kept small and apart from `emit` on purpose: V8 optimizes a small function after a few calls, a large one only after
 * many, and a bulk change of order is one call that runs a loop over every cell.
 *
 * The form needs `m >= 3` and `REORDER_RATIO * m > r`. Only the touched residents can move, so
 * `m <= stays` (counted over the touched cells only): the collection is read, in the order after, only when `stays`
 * reaches the threshold (`r < REORDER_RATIO * stays`, so the read is O(m)). Taking one resident out removes at most
 * one descent of the ranks before read in the order after: `m >= d`, which is enough for a reverse or a sort.
 * Anything less sure (an exact `m` is then needed) is left to the caller.
 */
function bulkOrder(D: View, A: View, c: Coll, prim: boolean): Cell[] | null {
  if (c.$cells.length < 3) return null
  let stays = 0
  let arrivals = 0
  for (const t of c.$cells) {
    if (!A.live(t)) continue
    if (D.live(t) && (prim || D.val(t) === A.val(t))) stays++
    else arrivals++
  }
  if (stays < 3 || REORDER_RATIO * stays <= A.len(c) - arrivals) return null
  const order = A.cells(c)
  let r = 0
  let d = 0
  let last = 0
  for (const t of order) {
    if (!D.live(t) || !(prim || D.val(t) === A.val(t))) continue
    const o = D.ord(t)
    if (r > 0 && last > o) d++
    last = o
    r++
  }
  return d >= 3 && REORDER_RATIO * d > r ? order : null
}

export const EmitOps = {
  // ---- emission of patches ---------------------------------------------------------------------------

  pub(this: Core, v: View, n: Node): boolean {
    let cur: Node | null = n
    while (cur) {
      if (cur === this.root) return true
      cur = v.link(cur).p
    }
    return false
  },

  /**
   * `pub`, for the emission of a step that dropped collections (observable() only): what hangs under a collection that
   * left its slot is not in the tree after the step, whatever its links say (rule 7). Only the after view is concerned.
   */
  pubN(this: Core, v: View, n: Node): boolean {
    if (this.droppedColls.length === 0 || v !== this.afterView) return this.pub(v, n)
    // one walk: reaching the root and no collection out of its slot on the way
    let cur: Node | null = n
    while (cur) {
      if (cur === this.root) return true
      if (cur instanceof Coll && cur.$owner.$v[cur.$prop] !== cur) return false
      cur = v.link(cur).p
    }
    return false
  },

  /** Are the keys of a map numbers in this view? (before the step: as they were when the step began) */
  numIn(this: Core, v: View, c: Coll): boolean {
    // after the step: a map emptied in the step that fixed its keys goes back to pending keys at the commit
    // (`restoreColls(true)`), so it is wired as the source holds it, without `$keys` (choice 59, rules 5 and 11)
    if (v === this.beforeView || ((c as any).$fixK === this.stepNo && c.$len === 0)) {
      const k = this.typedColls
      if (k.length === 0) return (c as MapNode).$num === true
      // first entry of each collection = its state before the step; indexed once per count of entries (not quadratic)
      let ix = this.numIx
      if (ix === null || this.numIxN !== k.length) {
        ix = this.numIx = new Map()
        for (let i = 0; i < k.length; i += 4) if (!ix.has(k[i])) ix.set(k[i], k[i + 2] === true)
        this.numIxN = k.length
      }
      const r = ix.get(c)
      if (r !== undefined) return r
    }
    return (c as MapNode).$num === true
  },

  path(this: Core, v: View, n: Node): string {
    let s = ''
    let cur: Node = n
    while (cur !== this.root) {
      const l = v.link(cur)
      if (!this.flat || l.p !== this.root || this.free) s = '/' + esc(l.k!) + s
      cur = l.p!
    }
    return s
  },

  depthOf(this: Core, v: View, n: Node): number {
    let d = 0
    let cur: Node = n
    while (cur !== this.root) {
      cur = v.link(cur).p!
      d++
    }
    return d
  },

  /**
   * "Count" mode of the emission, used when nobody subscribes: true as soon as the step has a net change, which is
   * exactly when `emit` would return at least one patch (same cases, no strings, no objects).
   */
  hasNet(this: Core, D: View, A: View): boolean {
    // keys added or removed, collections put in or taken out of a slot (open objects): the patches say
    if (this.opn.length > 0) return this.emit(D, A).length > 0
    if (this.linkTouched.length > 0) {
      for (const m of this.linkTouched) {
        const pd = this.pub(D, m)
        const pa = this.pub(A, m)
        if (pd) {
          // out of the tree: a removal (its own or an ancestor's, one patch at least); still in it: a move if it changed place
          if (!pa) return true
          const ld = D.link(m)
          const la = A.link(m)
          if (ld.p !== la.p || ld.k !== la.k) return true
        } else if (pa) {
          const p = A.link(m).p
          const own = p instanceof ModelNode ? p : (p as Coll).$owner
          if (this.pub(D, own)) return true
        }
      }
    }
    for (const c of this.collsTouched) {
      if (c.$bs === this.stepNo || !this.pub(D, c) || !this.pub(A, c)) continue
      const prim = c.$item.kind !== 'model'
      for (const t of c.$cells) {
        const inD = D.live(t)
        const inA = A.live(t)
        if (prim && inD !== inA) return true
        if (inD && inA && (prim || D.val(t) === A.val(t))) {
          if (prim && c.$kind !== 'set' && !Object.is(D.val(t), A.val(t))) return true
          // a move exists as soon as a cell that stays has another left neighbour among the cells that stay
          // (an untouched cell keeps its neighbour, so only touched cells can differ)
          let pd = D.prev(t)
          while (pd !== null && !(D.live(pd) && A.live(pd) && (prim || D.val(pd) === A.val(pd)))) pd = D.prev(pd)
          let pa = A.prev(t)
          while (pa !== null && !(D.live(pa) && A.live(pa) && (prim || D.val(pa) === A.val(pa)))) pa = A.prev(pa)
          if (pd !== pa) return true
        }
      }
    }
    // leaves only (no link, no collection touched): every touched model is in the tree before and after the step, and a
    // model-typed field cannot have changed (that would have touched a link), so nothing to look up
    const leaves = this.linkTouched.length === 0 && this.collsTouched.length === 0
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      const props = n.$t.props
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const ov = D.leaf(n, prop)
        const nv = A.leaf(n, prop)
        if (Object.is(ov, nv)) continue
        if (!leaves) {
          if (!this.pub(D, n) || !this.pub(A, n)) break
          const r = this.fieldOf(n, prop)
          if ((r.kind === 'nullable' ? resolve(r.inner).kind : r.kind) === 'model') continue
        }
        // (a collection slot of an open object: `opn` answered above)
        // (an atom is no net change, AT6: its node is the only one of this layout)
        if (!sameLeaf(props[prop], ov, nv) && n.$t !== ATOM_RT) return true
      }
    }
    return false
  },

  emit(this: Core, D: View, A: View): Patch[] {
    return this.linkTouched.length === 0 && this.collsTouched.length === 0 && this.opn.length === 0 ? this.emitLeaves(D, A) : this.emitTree(D, A)
  },

  /**
   * Leaves only (no link, no collection touched): a model is in the tree before iff after, so only `replace` patches, in
   * the order of the touched models; no closure, no Map, no sort. Apart from `emitTree` on purpose: a function whose inner
   * closures capture its variables allocates their context on entry, even for a step that never reaches them.
   */
  emitLeaves(this: Core, D: View, A: View): Patch[] {
    const out: Patch[] = []
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      if (!this.pub(A, n)) continue
      let base: string | null = null
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const r = this.fieldOf(n, prop)
        if ((r.kind === 'nullable' ? resolve(r.inner).kind : r.kind) === 'model') continue
        const ov = D.leaf(n, prop)
        const nv = A.leaf(n, prop)
        if (sameLeaf(n.$t.props[prop], ov, nv)) continue
        if (base === null) base = this.path(A, n)
        out.push({ op: 'replace', path: base + '/' + esc(prop), value: leafWire(n.$t.props[prop], nv) })
      }
    }
    return out
  },

  emitTree(this: Core, D: View, A: View): Patch[] {
    interface Item { depth: number; coll: number; ord: number; patch: () => Patch }
    const detach: Item[] = []
    const attach: Item[] = []
    const values: Patch[] = []
    let cellValues: Patch[] | null = null
    let reorders: Patch[] | null = null
    let limbo = 0
    const collIds = new Map<any, number>()
    // the first `add` of a map whose keys became numbers in this step says so (`keys: 'number'`, choice 57)
    let flagged: Set<Coll> | null = null
    const numFlag = (c: Coll, p: any): void => {
      if ((c as MapNode).$num && (c as any).$fixK === this.stepNo && !(flagged ||= new Set()).has(c)) {
        flagged.add(c)
        p.keys = 'number'
      }
    }
    const collId = (c: any): number => {
      if (!c) return 0
      let id = collIds.get(c)
      if (id === undefined) collIds.set(c, (id = collIds.size + 1))
      return id
    }
    const cellIn = (c: Coll, key: string): Cell | undefined => c.$idx.get(key) ?? c.$gone.get(key)
    const ordIn = (c: Coll, key: string): number => {
      const t = cellIn(c, key)
      return t ? A.ord(t) : 0
    }
    const afterOf = (c: Coll, key: string): string | null => {
      const t = cellIn(c, key)
      const p = t ? A.prev(t) : null
      return p ? p.key : null
    }
    const wireColl = (v: Coll): any => {
      const cs = A.cells(v)
      const waiting = (t: Cell): boolean => isModel(A.val(t)) && this.pubN(D, A.val(t))
      if (v.$kind === 'list') {
        return { $list: cs.filter(t => !waiting(t)).map(t => ({ $id: t.key, value: isModel(A.val(t)) ? wire(A.val(t)) : A.val(t) })) }
      } else if (v.$kind === 'map') {
        const entries = cs.filter(t => !waiting(t)).map(t => ({ $key: t.key, value: isModel(A.val(t)) ? wire(A.val(t)) : A.val(t) }))
        // the kind of the keys in this view: for the inverse, the one before the step (choice 59, rule 11)
        return this.numIn(A, v) ? { $map: entries, $keys: 'number' } : { $map: entries }
      }
      return { $set: cs.map(t => A.val(t)) }
    }
    const wire = (n: ModelNode): any => {
      const o: any = { $id: n.$id }
      // the object as the view sees it: for the inverse, its layout before the step (choice 59, rule 11); observable() only
      const t = this.flat ? this.layoutIn(A, n) : n.$t
      for (const prop of t.keys as string[]) {
        const v = A.leaf(n, prop)
        if (v instanceof Coll) o[prop] = wireColl(v)
        else if (v instanceof ModelNode) o[prop] = this.pubN(D, v) ? null : wire(v)
        else o[prop] = leafWire(t.props[prop], v)
      }
      return t.open === true ? this.openTail(t, o) : o
    }
    // an object that is added at a key of an open object says where: after the key at its left (fields never count)
    const keyPlace = (lp: any, k: string): { coll: number; ord: number; after: string | null } | null => {
      if (!(lp instanceof ModelNode) || lp.$t.open !== true) return null
      const i = this.addedIndex(A, lp, k)
      return i < 0 ? null : { coll: collId(lp), ord: i, after: this.addedAfter(A, lp, k) }
    }
    const ownerOf = (n: Node): ModelNode => {
      const p = A.link(n).p
      return p instanceof ModelNode ? p : (p as Coll).$owner
    }

    // a model field whose node leaves for good and that holds, after, a node that was not in the tree before: one `replace`
    // (choice 62, H15), at the point where the `add` would be, and no `remove`
    const replaced = (p: Node | null, k: string | null): boolean => {
      if (!(p instanceof ModelNode) || k === null || keyPlace(p, k) !== null) return false
      const o = D.leaf(p, k)
      const x = A.leaf(p, k)
      return (
        o instanceof ModelNode && x instanceof ModelNode && o !== x && this.pubN(D, o) && !this.pubN(A, o) && !this.pubN(D, x) &&
        this.pubN(A, x) && this.pubN(D, p) && this.pubN(A, p)
      )
    }
    for (const m of this.linkTouched) {
      const pd = this.pubN(D, m)
      const pa = this.pubN(A, m)
      const ld = D.link(m)
      const la = A.link(m)
      const changed = ld.p !== la.p || ld.k !== la.k
      if (pd && (changed || !pa)) {
        if (pa) {
          const slot = limbo++
          detach.push({ depth: this.depthOf(D, m), coll: 0, ord: 0, patch: () => ({ op: 'move', from: this.path(D, m), path: `/$limbo/${slot}` }) })
          const lp = la.p
          const kp = keyPlace(lp, la.k!)
          attach.push({
            depth: this.depthOf(A, m),
            coll: kp !== null ? kp.coll : collId(lp instanceof Coll ? lp : null),
            ord: kp !== null ? kp.ord : lp instanceof Coll ? ordIn(lp, la.k!) : 0,
            patch: () => {
              const p: any = { op: 'move', from: `/$limbo/${slot}`, path: this.path(A, m) }
              if (lp instanceof Coll) {
                p.after = afterOf(lp, la.k!)
                // the move that brings the first number key into a map says so (choice 59, rule 5); observable() only
                if (this.flat && (lp as MapNode).$num) numFlag(lp, p)
              } else if (kp !== null) p.after = kp.after
              return p
            },
          })
        } else {
          // implied by the removal of its parent; if the parent stays in the tree (even moved), the removal is its own
          // (or by the removal of its collection, which leaves its slot in this step: one patch for the collection, choice 59)
          // (in the inverse too: the collection that this step brought is removed as a whole, without a `droppedColls` guard)
          const gone = (ld.p !== null && !this.pubN(A, ld.p)) || (this.flat && ld.p instanceof Coll && ld.p.$bs === this.stepNo)
          if (!gone && !replaced(ld.p, ld.k)) detach.push({ depth: this.depthOf(D, m), coll: 0, ord: 0, patch: () => ({ op: 'remove', path: this.path(D, m) }) })
        }
      } else if (pa && !pd) {
        const own = ownerOf(m)
        // (an item of a collection that comes in this step is carried by the wire form of its slot: one patch, choice 59)
        if (this.pubN(D, own) && !(this.flat && la.p instanceof Coll && la.p.$bs === this.stepNo)) {
          const lp = la.p
          const kp = keyPlace(lp, la.k!)
          attach.push({
            depth: this.depthOf(A, m),
            coll: kp !== null ? kp.coll : collId(lp instanceof Coll ? lp : null),
            ord: kp !== null ? kp.ord : lp instanceof Coll ? ordIn(lp, la.k!) : 0,
            patch: () => {
              if (replaced(lp, la.k)) return { op: 'replace', path: this.path(A, m), value: wire(m) }
              const p: any = { op: 'add', path: this.path(A, m), value: wire(m) }
              if (lp instanceof Coll) {
                p.after = afterOf(lp, la.k!)
                if ((lp as MapNode).$num) numFlag(lp, p)
              } else if (kp !== null) p.after = kp.after
              return p
            },
          })
        }
      }
    }

    for (const c of this.collsTouched) {
      if (c.$bs === this.stepNo || !this.pubN(D, c) || !this.pubN(A, c)) continue
      const prim = c.$item.kind !== 'model'
      const base = this.path(D, c)
      const baseA = this.path(A, c)
      const dc = this.depthOf(D, c) + 1
      const ac = this.depthOf(A, c) + 1
      // A bulk change of order (reverse, sort...) is decided by a small function first: no patch of its own for the
      // cells of a collection of models (their arrivals and leavers come from the links), and nothing else to decide.
      const bulk = bulkOrder(D, A, c, prim)
      if (bulk) (reorders || (reorders = [])).push({ op: 'reorder', path: baseA, order: bulk.map(t => t.key) })
      if (bulk && !prim) continue
      const stays: Cell[] = []
      let replaced: Cell[] | null = null
      for (const t of c.$cells) {
        const inD = D.live(t)
        const inA = A.live(t)
        if (prim && inD && !inA) {
          detach.push({ depth: dc, coll: 0, ord: 0, patch: () => ({ op: 'remove', path: `${base}/${esc(t.key)}` }) })
        } else if (prim && !inD && inA) {
          const value = A.val(t)
          attach.push({
            depth: ac,
            coll: collId(c),
            ord: A.ord(t),
            patch: () => {
              const p: any = { op: 'add', path: `${baseA}/${esc(t.key)}`, value, after: afterOf(c, t.key) }
              if ((c as MapNode).$num) numFlag(c, p)
              return p
            },
          })
        } else if (inD && inA && (prim || D.val(t) === A.val(t))) {
          stays.push(t)
          if (prim && c.$kind !== 'set' && !Object.is(D.val(t), A.val(t))) {
            (cellValues || (cellValues = [])).push({ op: 'replace', path: `${baseA}/${esc(t.key)}`, value: A.val(t) })
          }
        } else if (inD && inA) (replaced || (replaced = [])).push(t)
      }
      if (bulk) continue
      // One touched resident alone moves nothing (push/pop keep the short path); a replaced cell counts as a touched
      // one that stays in the collection, so a resident next to it can still move relative to the untouched runs.
      if (stays.length + (replaced ? replaced.length : 0) > 1) {
        // Untouched cells never change relative order, and each run of them is glued in both views. A run starts after a
        // touched cell that stays in the collection (a resident or not: a model replaced by another one at a key counts)
        // or at the head: one cell of each run joins the order, with a weight that forces it to be kept.
        const reps = new Set<Cell>()
        for (const t of stays) if (t.next && t.next.cs !== this.stepNo) reps.add(t.next)
        if (replaced) for (const t of replaced) if (t.next && t.next.cs !== this.stepNo) reps.add(t.next)
        if (c.$head && c.$head.cs !== this.stepNo) reps.add(c.$head)
        const all = reps.size ? stays.concat(Array.from(reps)) : stays
        const dRank = new Map<Cell, number>()
        all.slice().sort((x, y) => D.ord(x) - D.ord(y)).forEach((t, i) => dRank.set(t, i))
        const byA = all.slice().sort((x, y) => A.ord(x) - A.ord(y))
        const keep = wlis(byA.map(t => dRank.get(t)!), byA.map(t => (reps.has(t) ? stays.length + 1 : 1)))
        const movers: Cell[] = []
        byA.forEach((t, i) => {
          if (!keep.has(i) && !reps.has(t)) movers.push(t)
        })
        // `movers.length` is at least `m` (the untouched cells kept in place and the kept ones form a common subsequence
        // of the residents): the exact `m` (r - k, longest increasing subsequence of the ranks) is only computed when
        // this count reaches the threshold of the `reorder` form (`m >= 3` and `REORDER_RATIO * m > r`).
        const n = movers.length
        let order: Cell[] | null = null
        let arrivals = 0
        if (n >= 3) for (const t of c.$cells) if (A.live(t) && !(D.live(t) && (prim || D.val(t) === A.val(t)))) arrivals++
        if (n >= 3 && REORDER_RATIO * n > A.len(c) - arrivals) {
          order = A.cells(c)
          const seq: number[] = []
          for (const t of order) if (D.live(t) && (prim || D.val(t) === A.val(t))) seq.push(D.ord(t))
          const m = seq.length - lis(seq).size
          if (m < 3 || REORDER_RATIO * m <= seq.length) order = null
        }
        if (order) {
          (reorders || (reorders = [])).push({ op: 'reorder', path: baseA, order: order.map(t => t.key) })
        } else {
          for (const t of movers) {
            const slot = limbo++
            detach.push({ depth: dc, coll: 0, ord: 0, patch: () => ({ op: 'move', from: `${base}/${esc(t.key)}`, path: `/$limbo/${slot}` }) })
            attach.push({
              depth: ac,
              coll: collId(c),
              ord: A.ord(t),
              patch: () => ({ op: 'move', from: `/$limbo/${slot}`, path: `${baseA}/${esc(t.key)}`, after: afterOf(c, t.key) }),
            })
          }
        }
      }
    }

    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      if (!this.pubN(D, n) || !this.pubN(A, n)) continue
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const r = this.fieldOf(n, prop)
        const k = r.kind === 'nullable' ? resolve(r.inner).kind : r.kind
        if (k === 'model' || k === 'list' || k === 'map' || k === 'set') continue
        const ov = D.leaf(n, prop)
        const nv = A.leaf(n, prop)
        if (!sameLeaf(n.$t.props[prop], ov, nv)) {
          values.push({ op: 'replace', path: `${this.path(A, n)}/${esc(prop)}`, value: leafWire(n.$t.props[prop], nv) })
        }
      }
    }

    // open objects: keys added, removed or reordered, collections put in or taken out of a slot
    let keep = values
    if (this.opn.length > 0) {
      const o = this.emitOpen(D, A, collId, wireColl, REORDER_RATIO)
      for (const i of o.det) detach.push(i)
      for (const i of o.att) attach.push(i)
      for (const p of o.reo) (reorders || (reorders = [])).push(p)
      if (o.skip.size > 0) keep = values.filter(p => !(p.op === 'replace' && o.skip.has(p.path)))
    }

    detach.sort((a, b) => b.depth - a.depth)
    attach.sort((a, b) => a.depth - b.depth || a.coll - b.coll || a.ord - b.ord)
    const out: Patch[] = []
    for (const i of detach) out.push(i.patch())
    for (const i of attach) out.push(i.patch())
    if (reorders) for (const p of reorders) out.push(p)
    for (const p of keep) out.push(p)
    if (cellValues) for (const p of cellValues) out.push(p)
    return out
  },
}
export type EmitOps = typeof EmitOps
