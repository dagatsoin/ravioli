'use strict';
// The indexed source: keeps the last row of every key (the integral of its input) and turns writes into deltas.

const defaultClone = (r) => Object.assign({}, r);

class IndexedSource {
  constructor(o) {
    this.keyOf = o.keyOf;
    this.clone = o.clone || defaultClone;
    this.rows = new Map(); // key -> current row (immutable once emitted)
    this.stagedOld = new Map(); // key -> row before the batch (null: inserted in the batch)
    this.stateful = true;
    this.usesParams = false;
  }
  get staged() { return this.stagedOld.size; }
  load(rows) {
    for (let i = 0; i < rows.length; i++) this.rows.set(this.keyOf(rows[i]), this.clone(rows[i]));
  }
  /** The row of `key`, writable for this batch (a fresh copy at the first touch of the batch). */
  writable(key) {
    const cur = this.rows.get(key);
    if (this.stagedOld.has(key)) return cur;
    this.stagedOld.set(key, cur);
    const next = this.clone(cur);
    this.rows.set(key, next);
    return next;
  }
  insert(row) {
    const key = this.keyOf(row);
    if (!this.stagedOld.has(key)) this.stagedOld.set(key, this.rows.has(key) ? this.rows.get(key) : null);
    this.rows.set(key, this.clone(row));
  }
  remove(key) {
    if (!this.stagedOld.has(key)) this.stagedOld.set(key, this.rows.get(key));
    this.rows.delete(key);
  }
  /** One delta per touched key, O(touched keys). */
  take() {
    const out = [];
    for (const [key, old] of this.stagedOld) {
      const c = this.rows.get(key);
      const cur = c === undefined ? null : c;
      if (old === null && cur === null) continue;
      out.push({ key, old, cur });
    }
    this.stagedOld.clear();
    return out;
  }
  size() { return this.rows.size; }
}

module.exports = { IndexedSource };
