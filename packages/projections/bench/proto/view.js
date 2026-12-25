'use strict';
const { EMPTY } = require('./zset');

/** Terminal node: the view (ordered when cmp !== null; cmp must be total, ties broken by key) and its readers. */
class OrderedView {
  constructor(o) {
    this.cmp = o.cmp || null;
    this.keyOf = o.keyOf || ((r) => r.id);
    this.per = o.per || 'view';
    this.resortShare = o.resortShare === undefined ? 0.25 : o.resortShare;
    this.rows = new Map();
    this.order = this.cmp ? [] : null;
    this.viewReaders = [];
    this.elementReaders = new Map();
    this.viewWakes = 0;
    this.elementWakes = 0;
    this.patchCount = 0;
    this.stateful = true;
    this.usesParams = false;
    this.kind = 'ordered';
  }
  _lower(row) {
    const a = this.order, cmp = this.cmp;
    let lo = 0, hi = a.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cmp(a[mid], row) < 0) lo = mid + 1; else hi = mid;
    }
    return lo;
  }
  push(deltas) {
    const patches = [];
    const order = this.order, rows = this.rows;
    if (order !== null && deltas.length > this.resortShare * rows.size) {
      for (let i = 0; i < deltas.length; i++) {
        const d = deltas[i];
        if (d.cur === null) { rows.delete(d.key); patches.push({ op: 'remove', key: d.key }); } else {
          const had = rows.has(d.key);
          rows.set(d.key, d.cur);
          patches.push(had ? { op: 'replace', key: d.key, value: d.cur } : { op: 'add', key: d.key, value: d.cur });
        }
      }
      this.order = Array.from(rows.values()).sort(this.cmp);
      patches.push({ op: 'reorder' });
      return patches;
    }
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      const key = d.key;
      if (d.old === null) {
        rows.set(key, d.cur);
        if (order === null) { patches.push({ op: 'add', key, value: d.cur }); continue; }
        const pos = this._lower(d.cur);
        order.splice(pos, 0, d.cur);
        patches.push({ op: 'add', key, after: pos === 0 ? null : this.keyOf(order[pos - 1]), value: d.cur });
      } else if (d.cur === null) {
        const old = rows.get(key);
        rows.delete(key);
        if (order !== null) order.splice(this._lower(old), 1);
        patches.push({ op: 'remove', key });
      } else {
        const old = rows.get(key);
        rows.set(key, d.cur);
        if (order === null) { patches.push({ op: 'replace', key, value: d.cur }); continue; }
        const from = this._lower(old);
        if (this.cmp(old, d.cur) === 0) order[from] = d.cur;
        else {
          order.splice(from, 1);
          const to = this._lower(d.cur);
          order.splice(to, 0, d.cur);
          if (to !== from) patches.push({ op: 'move', key, after: to === 0 ? null : this.keyOf(order[to - 1]) });
        }
        patches.push({ op: 'replace', key, value: d.cur });
      }
    }
    return patches;
  }
  onView(fn) { this.viewReaders.push(fn); }
  onElement(key, fn) {
    const a = this.elementReaders.get(key);
    if (a === undefined) this.elementReaders.set(key, [fn]); else a.push(fn);
  }
  dispatch(patches) {
    if (patches.length === 0) return;
    this.patchCount += patches.length;
    const readers = this.viewReaders;
    if (this.per === 'view') {
      for (let i = 0; i < readers.length; i++) { this.viewWakes++; readers[i](patches); }
      return;
    }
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
  toArray() { return this.order !== null ? this.order.slice() : Array.from(this.rows.values()); }
  size() { return this.rows.size; }
}

/** Terminal node for a one-row stream (count, sum): keeps the value, wakes its readers when it changes. */
class ScalarView {
  constructor() {
    this.value = undefined;
    this.readers = [];
    this.viewWakes = 0;
    this.elementWakes = 0;
    this.patchCount = 0;
    this.stateful = true;
    this.usesParams = false;
    this.kind = 'scalar';
  }
  push(deltas) {
    let v = this.value;
    for (let i = 0; i < deltas.length; i++) v = deltas[i].cur === null ? undefined : deltas[i].cur.value;
    if (v === this.value) return EMPTY;
    this.value = v;
    return [{ op: 'replace', key: '*', value: v }];
  }
  onView(fn) { this.readers.push(fn); }
  dispatch(patches) {
    if (patches.length === 0) return;
    this.patchCount += patches.length;
    for (let i = 0; i < this.readers.length; i++) { this.viewWakes++; this.readers[i](patches); }
  }
  toArray() { return this.value === undefined ? [] : [this.value]; }
  size() { return 1; }
}

module.exports = { OrderedView, ScalarView };
