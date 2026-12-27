'use strict';
// Incremental view maintenance, DBSP / Materialize style, reduced to what the spike needs.
//
// A delta is { id, old, cur }: the Z-set { (old, -1), (cur, +1) } for one key. old === null is an insertion,
// cur === null a retraction. Every operator takes deltas and gives deltas; only the last one (OrderedView) keeps the
// view and turns deltas into output patches: { op: 'add' | 'remove' | 'replace' | 'move', key, after?, value? }.
//
//   InputIndex  (state: N rows)   field changes -> row deltas. The retraction needs the old row, so the input keeps
//                                 the last row of every id (the "integral" of the input stream).
//   filterDelta (stateless)       a row delta -> the delta of the rows that pass the predicate.
//   mapDelta    (stateless)       f on both sides, then consolidation: equal old and new outputs cancel.
//   OrderedView (state: m rows)   the view: a Map key -> row, plus a sorted array when a sort is asked.
//
// Parameters (the player position) are not a Z-set here: a change of parameter re-evaluates every row of the input
// (O(N)), which is what a join with a one-row relation costs without a spatial index.

class InputIndex {
  constructor() {
    this.rows = new Map(); // id -> current row (immutable between batches)
    this.stagedOld = new Map(); // id -> row before the batch, for the ids touched by the batch
  }
  load(rows) {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      this.rows.set(r.id, { id: r.id, x: r.x, y: r.y, hp: r.hp });
    }
  }
  /** The row of `id`, writable for this batch (a fresh copy at the first touch of the batch). */
  writable(id) {
    const cur = this.rows.get(id);
    if (this.stagedOld.has(id)) return cur;
    this.stagedOld.set(id, cur);
    const next = { id: cur.id, x: cur.x, y: cur.y, hp: cur.hp };
    this.rows.set(id, next);
    return next;
  }
  /** The deltas of the batch, cost O(touched rows). */
  take() {
    const out = [];
    for (const [id, old] of this.stagedOld) out.push({ id, old, cur: this.rows.get(id) });
    this.stagedOld.clear();
    return out;
  }
  /** The deltas of the batch when a parameter changed: every row is a candidate, cost O(N). */
  takeAll() {
    const out = [];
    for (const [id, cur] of this.rows) {
      const old = this.stagedOld.get(id);
      out.push({ id, old: old === undefined ? cur : old, cur });
    }
    this.stagedOld.clear();
    return out;
  }
}

/** predOld judges the old side (old parameters), predCur the new side. */
function filterDelta(deltas, predOld, predCur) {
  const out = [];
  for (let i = 0; i < deltas.length; i++) {
    const d = deltas[i];
    const o = d.old !== null && predOld(d.old) ? d.old : null;
    const c = d.cur !== null && predCur(d.cur) ? d.cur : null;
    if (o !== null || c !== null) out.push({ id: d.id, old: o, cur: c });
  }
  return out;
}

/** fOld maps the old side, fCur the new side; `same` consolidates (equal outputs cancel). */
function mapDelta(deltas, fOld, fCur, same) {
  const out = [];
  for (let i = 0; i < deltas.length; i++) {
    const d = deltas[i];
    const o = d.old !== null ? fOld(d.old) : null;
    const c = d.cur !== null ? fCur(d.cur) : null;
    if (o !== null && c !== null && same(o, c)) continue;
    out.push({ id: d.id, old: o, cur: c });
  }
  return out;
}

class OrderedView {
  /** cmp === null: no order, the view is a keyed set. cmp must be total (ties broken by id). */
  constructor(cmp) {
    this.cmp = cmp;
    this.rows = new Map(); // key -> output row
    this.order = cmp ? [] : null; // output rows, sorted
  }
  lowerBound(row) {
    const a = this.order, cmp = this.cmp;
    let lo = 0, hi = a.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cmp(a[mid], row) < 0) lo = mid + 1; else hi = mid;
    }
    return lo;
  }
  /** Deltas -> output patches. Cost per delta: O(1) without order; O(log m) search + O(m) array shift with one. */
  apply(deltas, patches) {
    const order = this.order;
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      const key = d.id;
      if (d.old === null) {
        this.rows.set(key, d.cur);
        if (order === null) { patches.push({ op: 'add', key, value: d.cur }); continue; }
        const pos = this.lowerBound(d.cur);
        order.splice(pos, 0, d.cur);
        patches.push({ op: 'add', key, after: pos === 0 ? null : order[pos - 1].id, value: d.cur });
      } else if (d.cur === null) {
        this.rows.delete(key);
        if (order !== null) order.splice(this.lowerBound(d.old), 1);
        patches.push({ op: 'remove', key });
      } else {
        this.rows.set(key, d.cur);
        if (order === null) { patches.push({ op: 'replace', key, value: d.cur }); continue; }
        const from = this.lowerBound(d.old);
        if (this.cmp(d.old, d.cur) === 0) {
          order[from] = d.cur;
        } else {
          order.splice(from, 1);
          const to = this.lowerBound(d.cur);
          order.splice(to, 0, d.cur);
          if (to !== from) patches.push({ op: 'move', key, after: to === 0 ? null : order[to - 1].id });
        }
        patches.push({ op: 'replace', key, value: d.cur });
      }
    }
    return patches;
  }
  toArray() { return this.order !== null ? this.order.slice() : Array.from(this.rows.values()); }
}

/**
 * The pipeline input -> filter -> map -> ordered view, with its readers.
 * options: { inside(row, px, py), shape(row, px, py), same(a, b), cmp | null, px, py, per: 'view' | 'element' }
 */
class IvmView {
  constructor(options) {
    this.o = options;
    this.px = options.px;
    this.py = options.py;
    this.nextPx = this.px;
    this.nextPy = this.py;
    this.input = new InputIndex();
    this.view = new OrderedView(options.cmp);
    this.viewReaders = [];
    this.elementReaders = new Map(); // key -> array of functions
    this.per = options.per || 'view';
    this.viewWakes = 0;
    this.elementWakes = 0;
    this.patchCount = 0;
  }
  /** Initial load: every row goes through the operators as an insertion (O(N)); no reader is called. */
  load(rows) {
    this.input.load(rows);
    const deltas = [];
    for (const row of this.input.rows.values()) deltas.push({ id: row.id, old: null, cur: row });
    const patches = this.run(deltas, this.px, this.py, this.px, this.py);
    return patches.length;
  }
  touch(id, x, y, hp) {
    const r = this.input.writable(id);
    r.x = x; r.y = y; r.hp = hp;
  }
  touchField(id, field, value) { this.input.writable(id)[field] = value; }
  setPlayer(px, py) { this.nextPx = px; this.nextPy = py; }
  run(deltas, opx, opy, npx, npy) {
    const { inside, shape, same } = this.o;
    const d2 = filterDelta(deltas, (r) => inside(r, opx, opy), (r) => inside(r, npx, npy));
    const d3 = mapDelta(d2, (r) => shape(r, opx, opy), (r) => shape(r, npx, npy), same);
    return this.view.apply(d3, []);
  }
  /** End of the batch: the staged changes go through the operators, the output patches go to the readers. */
  flush() {
    const moved = this.nextPx !== this.px || this.nextPy !== this.py;
    const deltas = moved ? this.input.takeAll() : this.input.take();
    const patches = this.run(deltas, this.px, this.py, this.nextPx, this.nextPy);
    this.px = this.nextPx;
    this.py = this.nextPy;
    if (patches.length > 0) this.dispatch(patches);
    return patches;
  }
  onView(fn) { this.viewReaders.push(fn); }
  onElement(key, fn) {
    const a = this.elementReaders.get(key);
    if (a === undefined) this.elementReaders.set(key, [fn]); else a.push(fn);
  }
  dispatch(patches) {
    this.patchCount += patches.length;
    const readers = this.viewReaders;
    if (this.per === 'view') {
      for (let i = 0; i < readers.length; i++) { this.viewWakes++; readers[i](patches); }
      return;
    }
    // per element: a `replace` wakes the readers of its element only; the readers of the view are woken by the
    // patches that change the membership or the order (add, remove, move).
    let structural = null;
    for (let i = 0; i < patches.length; i++) {
      const p = patches[i];
      if (p.op === 'replace') {
        const a = this.elementReaders.get(p.key);
        if (a !== undefined) for (let j = 0; j < a.length; j++) { this.elementWakes++; a[j](p); }
      } else {
        if (p.op === 'remove') this.elementReaders.delete(p.key);
        (structural || (structural = [])).push(p);
      }
    }
    if (structural !== null) for (let i = 0; i < readers.length; i++) { this.viewWakes++; readers[i](structural); }
  }
  toArray() { return this.view.toArray(); }
}

module.exports = { InputIndex, filterDelta, mapDelta, OrderedView, IvmView };
