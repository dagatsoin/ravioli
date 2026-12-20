/**
 * Collections: copy-on-write per cell and per header. Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { Cell, Coll, isModel } from './nodes'
import { GAP } from './leaf'
import type { Core } from './core'

export const CollOps = {
  // ---- collections: copy-on-write per cell and per header ------------------------------------------

  /** Keeps the old header (head, tail, length) at the first write of the step. */
  touchHead(this: Core, c: Coll): void {
    if (c.$hs === this.stepNo) {
      if (this.lv !== 0 && c.$lg !== this.lvSerial) this.logHead(c, false)
      return
    }
    c.$hs = this.stepNo
    c.$oh = c.$head
    c.$ot = c.$tail
    c.$olen = c.$len
    c.$plo = Infinity
    c.$phi = -1
    c.$pre = null
    c.$punt = false
    this.collsTouched.push(c)
    if (this.lv !== 0) this.logHead(c, true)
  },

  /** Keeps the old state of a cell at the first write of the step. */
  touchCell(this: Core, c: Coll, cell: Cell): void {
    this.touchHead(c)
    if (cell.cs === this.stepNo) {
      if (this.lv !== 0 && cell.lg !== this.lvSerial) this.logCell(c, cell, false)
      return
    }
    cell.cs = this.stepNo
    cell.op = cell.prev
    cell.on = cell.next
    cell.ov = cell.v
    cell.ol = cell.live
    cell.oo = cell.ord
    c.$cells.push(cell)
    if (this.lv !== 0) {
      // the entry of a first touch, in line (the hot loop of a reversal): see `logCell`
      cell.lg = this.lvSerial
      const t = this.cTop
      const log = this.cLog
      log[t] = c
      log[t + 1] = cell
      log[t + 2] = cell.prev
      log[t + 3] = cell.next
      log[t + 4] = cell.v
      log[t + 5] = cell.live
      log[t + 6] = cell.ord
      log[t + 7] = true
      this.cTop = t + 8
    }
  },

  /** Inside a nested transaction, once per level and header: its state (the hull of the changed positions included), for an abandon. */
  logHead(this: Core, c: Coll, first: boolean): void {
    c.$lg = this.lvSerial
    const t = this.hTop
    const log = this.hLog
    log[t] = c
    log[t + 1] = c.$head
    log[t + 2] = c.$tail
    log[t + 3] = c.$len
    log[t + 4] = c.$plo
    log[t + 5] = c.$phi
    log[t + 6] = c.$pre
    log[t + 7] = c.$punt
    log[t + 8] = first
    this.hTop = t + 9
  },

  /** Inside a nested transaction, once per level and cell: its state, for an abandon. */
  logCell(this: Core, c: Coll, cell: Cell, first: boolean): void {
    cell.lg = this.lvSerial
    const t = this.cTop
    const log = this.cLog
    log[t] = c
    log[t + 1] = cell
    log[t + 2] = cell.prev
    log[t + 3] = cell.next
    log[t + 4] = cell.v
    log[t + 5] = cell.live
    log[t + 6] = cell.ord
    log[t + 7] = first
    this.cTop = t + 8
  },

  posArr(this: Core, c: Coll): Cell[] {
    if (!c.$pos) {
      const a: Cell[] = new Array(c.$len)
      let i = 0
      for (let t = c.$head; t; t = t.next) a[i++] = t
      c.$pos = a
    }
    return c.$pos
  },

  /** The cell at a position: no walk near the ends, lazy position index otherwise. */
  cellAt(this: Core, c: Coll, i: number): Cell | undefined {
    if (!Number.isInteger(i) || i < 0 || i >= c.$len) return undefined
    if (c.$pos) return c.$pos[i]
    if (i < 8) {
      let t = c.$head!
      for (let k = 0; k < i; k++) t = t.next!
      return t
    }
    if (c.$len - 1 - i < 8) {
      let t = c.$tail!
      for (let k = c.$len - 1; k > i; k--) t = t.prev!
      return t
    }
    return this.posArr(c)[i]
  },

  /** Index of a live cell in the position index (binary search on the order labels, which grow along the list). */
  posIdx(this: Core, a: Cell[], cell: Cell): number {
    let lo = 0
    let hi = a.length - 1
    const o = cell.ord
    while (lo <= hi) {
      const m = (lo + hi) >> 1
      const x = a[m].ord
      if (x === o) return a[m] === cell ? m : -1
      if (x < o) lo = m + 1
      else hi = m - 1
    }
    return -1
  },

  posOf(this: Core, c: Coll, cell: Cell): number {
    return this.posIdx(this.posArr(c), cell)
  },

  /**
   * Records, for the commit, that the positions [lo, hi] of a list changed; `pre` is the cell at position lo - 1
   * (null when lo is 0), identical before and after. Only done while a position channel exists.
   */
  notePos(this: Core, c: Coll, lo: number, hi: number, pre: Cell | null): void {
    if (lo < c.$plo) {
      c.$plo = lo
      c.$pre = pre
    }
    if (hi > c.$phi) c.$phi = hi
    const m = c.$pch!
    if (lo > c.$pmax) return
    const top = Math.min(hi, c.$pmax)
    if (top - lo + 1 <= m.size) {
      for (let i = lo; i <= top; i++) {
        const ch = m.get(i)
        if (ch) this.bumpChan(ch)
      }
    } else {
      for (const [i, ch] of m) if (i >= lo && i <= top) this.bumpChan(ch)
    }
  },

  /** A write of the value of a live cell (position unchanged). */
  noteAt(this: Core, c: Coll, cell: Cell): void {
    this.touchHead(c)
    if (!c.$hasP) {
      c.$punt = true
      return
    }
    const i = this.posOf(c, cell)
    this.notePos(c, i, i, cell.prev)
  },

  unlinkCell(this: Core, c: Coll, cell: Cell): void {
    const p = cell.prev
    const n = cell.next
    if (c.$pos) {
      const i = this.posIdx(c.$pos, cell)
      if (i >= 0) c.$pos.splice(i, 1)
      else c.$pos = null
    }
    if (p) {
      this.touchCell(c, p)
      p.next = n
    } else c.$head = n
    if (n) {
      this.touchCell(c, n)
      n.prev = p
    } else c.$tail = p
    c.$len--
    cell.prev = null
    cell.next = null
  },

  /** `cell` must have been touched. */
  linkAfter(this: Core, c: Coll, cell: Cell, after: Cell | null): void {
    const next = after ? after.next : c.$head
    if (c.$pos) {
      const i = after ? this.posIdx(c.$pos, after) + 1 : 0
      if (i > 0 || !after) c.$pos.splice(i, 0, cell)
      else c.$pos = null
    }
    if (after) this.touchCell(c, after)
    if (next) this.touchCell(c, next)
    cell.prev = after
    cell.next = next
    if (after) after.next = cell
    else c.$head = cell
    if (next) next.prev = cell
    else c.$tail = cell
    cell.live = true
    c.$len++
    const lo = after ? after.ord : null
    const hi = next ? next.ord : null
    if (lo === null && hi === null) cell.ord = 0
    else if (lo === null) cell.ord = hi! - GAP
    else if (hi === null) cell.ord = lo + GAP
    else {
      const mid = Math.floor((lo + hi) / 2)
      if (mid > lo && mid < hi) cell.ord = mid
      else this.relabel(c, cell)
    }
  },

  /**
   * The gap between the labels around a new cell is used up: renumbers a window of cells around it, the smallest one
   * (doubling from 4 cells) where the labels have room to be spread again (O(window), journaled).
   */
  relabel(this: Core, c: Coll, cell: Cell): void {
    let l = cell
    let r = cell
    let count = 1
    let size = 4
    for (;;) {
      while (count < size && (l.prev || r.next)) {
        if (l.prev) {
          l = l.prev
          count++
        }
        if (count < size && r.next) {
          r = r.next
          count++
        }
      }
      const lf = l.prev ? l.prev.ord : null
      const rf = r.next ? r.next.ord : null
      let first: number
      let step = GAP
      if (lf !== null && rf !== null) {
        step = Math.floor((rf - lf) / (count + 1))
        if (step < GAP / 16) {
          size *= 2
          continue
        }
        first = lf + step
      } else if (lf !== null) first = lf + GAP
      else if (rf !== null) first = rf - GAP * count
      else first = 0
      let t: Cell | null = l
      for (let k = 0; k < count; k++, t = t!.next) {
        this.touchCell(c, t!)
        t!.ord = first + k * step
      }
      return
    }
  },

  /** Adds an element after `after` (null = at the head). A key removed earlier in the step takes its cell back. */
  insertCell(this: Core, c: Coll, key: string, v: any, after: Cell | null): Cell {
    this.touchHead(c)
    let cell = c.$gone.get(key)
    if (cell) c.$gone.delete(key)
    else cell = new Cell(key, v)
    this.touchCell(c, cell)
    cell.v = v
    c.$idx.set(key, cell)
    const hasP = c.$hasP
    const lo = hasP ? (after ? this.posOf(c, after) + 1 : 0) : 0
    this.linkAfter(c, cell, after)
    this.bumpColl(c, { key, len: true })
    if (hasP) this.notePos(c, lo, Infinity, after)
    else c.$punt = true
    return cell
  },

  removeCell(this: Core, c: Coll, cell: Cell): Cell {
    this.touchHead(c)
    const hasP = c.$hasP
    const lo = hasP ? this.posOf(c, cell) : 0
    const pre = cell.prev
    this.touchCell(c, cell)
    this.unlinkCell(c, cell)
    cell.live = false
    c.$idx.delete(cell.key)
    c.$gone.set(cell.key, cell)
    if (isModel(cell.v)) this.setLink(cell.v, null, null)
    this.bumpColl(c, { key: cell.key, len: true })
    if (hasP) this.notePos(c, lo, Infinity, pre)
    else c.$punt = true
    return cell
  },

  /** Moves a live cell after `after` (null = at the head). */
  relink(this: Core, c: Coll, cell: Cell, after: Cell | null): void {
    this.touchHead(c)
    const hasP = c.$hasP
    const p0 = hasP ? this.posOf(c, cell) : 0
    const pre = cell.prev
    this.touchCell(c, cell)
    this.unlinkCell(c, cell)
    this.linkAfter(c, cell, after)
    this.bumpColl(c, {})
    if (hasP) {
      const p1 = this.posOf(c, cell)
      this.notePos(c, Math.min(p0, p1), Math.max(p0, p1), p1 < p0 ? after : pre)
    } else c.$punt = true
  },

  /**
   * Puts the cells of a list in a new order, in one pass: `cells` is a permutation of the live cells. Each cell is
   * noted once (old state at the first write), the labels are redone (i * GAP), the position index is replaced, the
   * order channel is bumped once. Nothing is touched when the order is already the one asked for.
   */
  reorder(this: Core, c: Coll, cells: Cell[]): void {
    const n = cells.length
    let same = true
    let t = c.$head
    for (let i = 0; i < n; i++, t = t!.next) {
      if (t !== cells[i]) {
        same = false
        break
      }
    }
    if (same) return
    this.touchHead(c)
    for (let i = 0; i < n; i++) this.touchCell(c, cells[i])
    for (let i = 0; i < n; i++) {
      const x = cells[i]
      x.prev = i > 0 ? cells[i - 1] : null
      x.next = i < n - 1 ? cells[i + 1] : null
      x.ord = i * GAP
    }
    c.$head = cells[0]
    c.$tail = cells[n - 1]
    c.$pos = cells
    this.bumpColl(c, {})
    if (c.$hasP) this.notePos(c, 0, n - 1, null)
    else c.$punt = true
  },

  /** Stamps the named channels and the channel of the key of a collection after a write. */
  bumpColl(this: Core, c: Coll, o: { key?: string; len?: boolean; vals?: boolean }): void {
    this.bump(c, 'order')
    if (o.len) this.bump(c, 'len')
    if (o.vals) this.bump(c, 'vals')
    if (o.key !== undefined && c.$kch) {
      const ch = c.$kch.get(o.key)
      if (ch) this.bumpChan(ch)
    }
    if (o.key !== undefined && c.$hch) {
      const ch = c.$hch.get(o.key)
      if (ch) this.bumpChan(ch)
    }
  },
}
export type CollOps = typeof CollOps
