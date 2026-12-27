/**
 * Net change of channels, computed at commit. Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { Cell, Coll } from './nodes'
import { CRec, sameLeaf } from './leaf'
import { CrafterDate } from './date'
import type { Core } from './core'

export const ChangedOps = {
  // ---- net change of channels ------------------------------------------------------------------------

  computeChanged(this: Core): void {
    const changed = this.changed
    for (let m = 0; m < this.modelsN; m++) {
      const n = this.modelsTouched[m]
      const tl = n.$touched
      for (let i = 0; i < n.$tn; i += 2) {
        const prop: string = tl[i]
        const old = tl[i + 1]
        let cur = n.$v[prop]
        // (`typeof` first: a string, a number or a boolean, the common case, is no date and pays no `instanceof`)
        if (old !== cur && typeof cur === 'object' && cur instanceof CrafterDate && old instanceof CrafterDate && old.getTime() === cur.getTime()) {
          // a date back to the time it held (through other objects or not): the field keeps the object it held
          n.$v[prop] = cur = old
        }
        const ch = n.$chans?.get(prop)
        if (!ch) continue
        const rt = n.$t.props[prop]
        // (a key removed from an open object has no type any more: it changed if it held something)
        if (rt === undefined ? !Object.is(old, cur) : !sameLeaf(rt, old, cur)) changed.add(ch)
        else if (old !== cur && cur instanceof CRec && old instanceof CRec && old.obj !== cur.obj) {
          // a custom object replaced by one of the same state wakes nobody, but a computed must not keep the old one
          this.keepStamp.push(ch)
        }
      }
    }
    if (this.opn.length > 0) this.keysChanged()
    for (const c of this.collsTouched) {
      if (c.$kch) {
        // keyed channels: straight to the cells that were touched
        for (const t of c.$cells) {
          const ch = c.$kch.get(t.key)
          if (ch && (t.ol !== t.live || (t.ol && !Object.is(t.ov, t.v)))) changed.add(ch)
        }
      }
      if (c.$hch) {
        for (const t of c.$cells) {
          const ch = c.$hch.get(t.key)
          if (ch && t.ol !== t.live) changed.add(ch)
        }
      }
      if (c.$pch && c.$pch.size > 0) this.positionsChanged(c)
      if (!c.$chans) continue
      const isList = c.$kind === 'list'
      let orderDiff = false
      let valsDiff = false
      for (const t of c.$cells) {
        if (t.ol !== t.live) orderDiff = true
        else if (t.ol) {
          if (t.op !== t.prev || t.on !== t.next) orderDiff = true
          if (!Object.is(t.ov, t.v)) {
            valsDiff = true
            if (isList) orderDiff = true
          }
        }
      }
      if (orderDiff && c.$item.kind !== 'model' && c.$chans.has('order')) {
        // primitive items have no identity: the order is the sequence of what an iteration reads
        const byKey = c.$kind !== 'list'
        const a = this.beforeView.cells(c)
        const b = this.afterView.cells(c)
        orderDiff = a.length !== b.length || a.some((t, i) => {
          const u = b[i]
          return !Object.is(this.beforeView.val(t), this.afterView.val(u)) || (byKey && t.key !== u.key)
        })
      }
      for (const [name, ch] of c.$chans) {
        let diff = false
        if (name === 'len') diff = c.$olen !== c.$len
        else if (name === 'order') diff = orderDiff
        else if (name === 'vals') diff = valsDiff
        if (diff) changed.add(ch)
      }
    }
  },

  /**
   * Position channels of a list: only the positions the step touched are compared (the hull [$plo, $phi], walked from
   * the cell before it, in both views). The occupant of a position is the same instance, or the same primitive (a fresh
   * cell holding an equal primitive is no change).
   */
  positionsChanged(this: Core, c: Coll): void {
    const pm = c.$pch!
    const changed = this.changed
    const s = this.stepNo
    const differs = (a: Cell | null | undefined, b: Cell | null | undefined): boolean =>
      !a || !b ? a !== b : !Object.is(this.beforeView.val(a), this.afterView.val(b))
    if (c.$punt) {
      // a write of this step was not recorded (a channel appeared in the middle of it): compare the whole list
      const oldArr = this.beforeView.cells(c)
      const newArr = this.afterView.cells(c)
      for (const [i, ch] of pm) if (differs(oldArr[i], newArr[i])) changed.add(ch)
      return
    }
    const lo = c.$plo
    const top = Math.min(c.$phi, c.$pmax)
    if (top < lo) return
    let max = -1
    if (top - lo + 1 <= pm.size) {
      for (let i = lo; i <= top; i++) if (pm.has(i)) max = i
    } else {
      for (const i of pm.keys()) if (i >= lo && i <= top && i > max) max = i
    }
    if (max < 0) return
    const pre = c.$pre
    let nt: Cell | null = pre ? pre.next : c.$head
    let ot: Cell | null = pre ? (pre.cs === s ? pre.on : pre.next) : c.$hs === s ? c.$oh : c.$head
    for (let i = lo; i <= max && (nt || ot); i++) {
      const ch = pm.get(i)
      if (ch && differs(ot, nt)) changed.add(ch)
      if (nt) nt = nt.next
      if (ot) ot = ot.cs === s ? ot.on : ot.next
    }
  },
}
export type ChangedOps = typeof ChangedOps
