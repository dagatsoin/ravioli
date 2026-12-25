'use strict';
const { EMPTY, shallowSame, diffByKey, applyToMap } = require('./zset');

class Filter {
  constructor(pred, o) {
    this.pred = pred;
    this.usesParams = !!(o && o.params);
    this.stateful = false;
    this.kind = 'filter';
    this.same = (a, b) => a === b;
  }
  push(deltas, params) {
    const pred = this.pred;
    const out = [];
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      const o = d.old !== null && pred(d.old, params) ? d.old : null;
      const c = d.cur !== null && pred(d.cur, params) ? d.cur : null;
      if (o !== null || c !== null) out.push({ key: d.key, old: o, cur: c });
    }
    return out.length === 0 ? EMPTY : out;
  }
  full(rows, params) {
    const pred = this.pred, out = [];
    for (let i = 0; i < rows.length; i++) if (pred(rows[i], params)) out.push(rows[i]);
    return out;
  }
  size() { return 0; }
}

class MapOp {
  constructor(f, o) {
    this.f = f;
    this.same = (o && o.same) || shallowSame;
    this.usesParams = !!(o && o.params);
    this.stateful = false;
    this.kind = 'map';
  }
  push(deltas, params) {
    const f = this.f, same = this.same;
    const out = [];
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      const o = d.old !== null ? f(d.old, params) : null;
      const c = d.cur !== null ? f(d.cur, params) : null;
      if (o !== null && c !== null && same(o, c)) continue;
      out.push({ key: d.key, old: o, cur: c });
    }
    return out.length === 0 ? EMPTY : out;
  }
  full(rows, params) {
    const f = this.f, out = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) out[i] = f(rows[i], params);
    return out;
  }
  size() { return 0; }
}

// Aggregates for groupBy: { init, add(acc, row), sub(acc, row) }
const count = () => ({ init: 0, add: (a) => a + 1, sub: (a) => a - 1 });
const sum = (f) => ({ init: 0, add: (a, r) => a + f(r), sub: (a, r) => a - f(r), f });

class Count {
  constructor() { this.n = 0; this.row = null; this.stateful = true; this.usesParams = false; this.needsFirst = true; this.kind = 'count'; }
  push(deltas) {
    this.needsFirst = false;
    let n = this.n;
    for (let i = 0; i < deltas.length; i++) n += (deltas[i].cur !== null ? 1 : 0) - (deltas[i].old !== null ? 1 : 0);
    return this._emit(n);
  }
  _emit(n) {
    this.n = n;
    const old = this.row;
    if (old !== null && old.value === n) return EMPTY;
    const cur = { key: '*', value: n };
    this.row = cur;
    return [{ key: '*', old, cur }];
  }
  full(rows) { return [{ key: '*', value: rows.length }]; }
  size() { return 1; }
}

class Sum extends Count {
  constructor(f) { super(); this.f = f; this.kind = 'sum'; }
  push(deltas) {
    this.needsFirst = false;
    const f = this.f;
    let n = this.n;
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      if (d.cur !== null) n += f(d.cur);
      if (d.old !== null) n -= f(d.old);
    }
    if (!Number.isSafeInteger(n)) throw new Error(`sum: ${n} is not a safe integer (integer sums only)`);
    return this._emit(n);
  }
  full(rows) {
    const f = this.f;
    let n = 0;
    for (let i = 0; i < rows.length; i++) n += f(rows[i]);
    return [{ key: '*', value: n }];
  }
}

class GroupBy {
  constructor(keyFn, aggs) {
    this.keyFn = keyFn;
    this.names = Object.keys(aggs);
    this.aggs = this.names.map((n) => aggs[n]);
    this.groups = new Map(); // group -> { members, vals, pub }
    this.stateful = true;
    this.usesParams = false;
    this.kind = 'groupBy';
  }
  _row(g, members, vals) {
    const row = { key: g, $members: members };
    for (let j = 0; j < this.names.length; j++) row[this.names[j]] = vals[j];
    return row;
  }
  push(deltas) {
    const aggs = this.aggs, keyFn = this.keyFn, groups = this.groups;
    const touched = new Map();
    const get = (g) => {
      let s = groups.get(g);
      if (s === undefined) {
        const vals = new Array(aggs.length);
        for (let j = 0; j < aggs.length; j++) vals[j] = aggs[j].init;
        s = { members: 0, vals, pub: null };
        groups.set(g, s);
      }
      if (!touched.has(g)) touched.set(g, s.pub);
      return s;
    };
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i];
      if (d.old !== null) {
        const s = get(keyFn(d.old));
        s.members--;
        for (let j = 0; j < aggs.length; j++) s.vals[j] = aggs[j].sub(s.vals[j], d.old);
      }
      if (d.cur !== null) {
        const s = get(keyFn(d.cur));
        s.members++;
        for (let j = 0; j < aggs.length; j++) s.vals[j] = aggs[j].add(s.vals[j], d.cur);
      }
    }
    const out = [];
    for (const [g, prev] of touched) {
      const s = groups.get(g);
      if (s.members === 0) {
        groups.delete(g);
        if (prev !== null) out.push({ key: g, old: prev, cur: null });
        continue;
      }
      const row = this._row(g, s.members, s.vals);
      if (prev !== null && shallowSame(prev, row)) continue;
      s.pub = row;
      out.push({ key: g, old: prev, cur: row });
    }
    return out.length === 0 ? EMPTY : out;
  }
  full(rows) {
    const aggs = this.aggs, groups = new Map();
    for (let i = 0; i < rows.length; i++) {
      const g = this.keyFn(rows[i]);
      let s = groups.get(g);
      if (s === undefined) {
        const vals = new Array(aggs.length);
        for (let j = 0; j < aggs.length; j++) vals[j] = aggs[j].init;
        s = { members: 0, vals };
        groups.set(g, s);
      }
      s.members++;
      for (let j = 0; j < aggs.length; j++) s.vals[j] = aggs[j].add(s.vals[j], rows[i]);
    }
    const out = [];
    for (const [g, s] of groups) out.push(this._row(g, s.members, s.vals));
    return out;
  }
  size() { return this.groups.size; }
}

class Join {
  constructor(o) {
    this.fk = o.fk;
    this.combine = o.combine;
    this.inner = !!o.inner;
    this.same = o.same || shallowSame;
    this.rightKey = o.rightKey || ((r) => r.id);
    this.L = new Map();
    this.R = new Map();
    this.byFk = new Map();
    this.stateful = true;
    this.usesParams = false;
    this.kind = 'join';
  }
  _comb(l, r) { return this.inner && r === null ? null : this.combine(l, r); }
  push(dL, params, dR) {
    const L = this.L, R = this.R, byFk = this.byFk, fk = this.fk;
    let changedR = null;
    if (dR !== undefined) {
      for (let i = 0; i < dR.length; i++) {
        const d = dR[i];
        if (changedR === null) changedR = new Map();
        if (!changedR.has(d.key)) { const o = R.get(d.key); changedR.set(d.key, o === undefined ? null : o); }
        if (d.cur === null) R.delete(d.key); else R.set(d.key, d.cur);
      }
    }
    const out = [];
    const done = changedR === null ? null : new Set();
    for (let i = 0; i < dL.length; i++) {
      const d = dL[i];
      let oldOut = null;
      if (d.old !== null) {
        const l = L.get(d.key);
        const rk = fk(l);
        let rOld;
        if (changedR !== null && changedR.has(rk)) rOld = changedR.get(rk);
        else { const x = R.get(rk); rOld = x === undefined ? null : x; }
        oldOut = this._comb(l, rOld);
        const set = byFk.get(rk);
        if (set !== undefined) { set.delete(d.key); if (set.size === 0) byFk.delete(rk); }
      }
      let curOut = null;
      if (d.cur !== null) {
        L.set(d.key, d.cur);
        const rk = fk(d.cur);
        let set = byFk.get(rk);
        if (set === undefined) { set = new Set(); byFk.set(rk, set); }
        set.add(d.key);
        const x = R.get(rk);
        curOut = this._comb(d.cur, x === undefined ? null : x);
      } else L.delete(d.key);
      if (done !== null) done.add(d.key);
      if (oldOut === null && curOut === null) continue;
      if (oldOut !== null && curOut !== null && this.same(oldOut, curOut)) continue;
      out.push({ key: d.key, old: oldOut, cur: curOut });
    }
    if (changedR !== null) {
      for (const [rk, oldR] of changedR) {
        const set = byFk.get(rk);
        if (set === undefined) continue;
        const x = R.get(rk);
        const curR = x === undefined ? null : x;
        for (const lk of set) {
          if (done.has(lk)) continue;
          const l = L.get(lk);
          const o = this._comb(l, oldR), c = this._comb(l, curR);
          if (o === null && c === null) continue;
          if (o !== null && c !== null && this.same(o, c)) continue;
          out.push({ key: lk, old: o, cur: c });
        }
      }
    }
    return out.length === 0 ? EMPTY : out;
  }
  full(rowsL, params, rowsR) {
    const R = new Map();
    for (let i = 0; i < rowsR.length; i++) R.set(this.rightKey(rowsR[i]), rowsR[i]);
    const out = [];
    for (let i = 0; i < rowsL.length; i++) {
      const x = R.get(this.fk(rowsL[i]));
      const row = this._comb(rowsL[i], x === undefined ? null : x);
      if (row !== null) out.push(row);
    }
    return out;
  }
  size() { return this.L.size + this.R.size + this.byFk.size; }
}

class Free {
  constructor(fn, o) {
    this.fn = fn;
    this.keyOf = (o && o.keyOf) || ((r) => r.id);
    this.same = (o && o.same) || shallowSame;
    this.input = new Map();
    this.prev = new Map();
    this.stateful = true;
    this.usesParams = !!(o && o.params);
    this.kind = 'free';
  }
  push(deltas, params) {
    if (deltas.length === 0) return EMPTY;
    applyToMap(this.input, deltas);
    const out = this.fn(Array.from(this.input.values()), params);
    const r = diffByKey(this.prev, out, this.keyOf, this.same);
    this.prev = r.next;
    return r.deltas.length === 0 ? EMPTY : r.deltas;
  }
  full(rows, params) { return this.fn(rows, params); }
  size() { return this.input.size + this.prev.size; }
}

module.exports = { Filter, MapOp, Count, Sum, GroupBy, Join, Free, count, sum };
