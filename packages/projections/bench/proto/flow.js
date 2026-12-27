'use strict';
const assert = require('node:assert');
const { EMPTY, diffByKey, applyToMap } = require('./zset');
const { IndexedSource } = require('./source');
const { Filter, MapOp, Count, Sum, GroupBy, Join, Free } = require('./operators');
const { OrderedView, ScalarView } = require('./view');

class Node {
  constructor(flow, op, inputs, kind) {
    this.flow = flow;
    this.op = op;
    this.inputs = inputs;
    this.kind = kind; // 'source' | 'op' | 'view'
    this.next = [];
    this.out = EMPTY;
    this.run = null; // the stateless run this node belongs to (see Flow._prepare)
    for (let i = 0; i < inputs.length; i++) inputs[i].next.push(this);
    flow.nodes.push(this);
  }
  _add(op, inputs, kind) {
    if (op.stateful && op.usesParams) throw new Error(`${op.constructor.name}: a stateful operator cannot read parameters`);
    return new Node(this.flow, op, inputs, kind || 'op');
  }
  filter(pred, o) { return this._add(new Filter(pred, o), [this]); }
  map(f, o) { return this._add(new MapOp(f, o), [this]); }
  count() { return this._add(new Count(), [this]); }
  sum(f) { return this._add(new Sum(f), [this]); }
  groupBy(keyFn, aggs) { return this._add(new GroupBy(keyFn, aggs), [this]); }
  join(right, o) { return this._add(new Join(o), [this, right]); }
  free(fn, o) { return this._add(new Free(fn, o), [this]); }
  orderedView(o) { return this._add(new OrderedView(o), [this], 'view'); }
  scalarView() { return this._add(new ScalarView(), [this], 'view'); }
  // source delegates
  writable(key) { return this.op.writable(key); }
  insert(row) { return this.op.insert(row); }
  remove(key) { return this.op.remove(key); }
  onView(fn) { this.op.onView(fn); }
  onElement(key, fn) { this.op.onElement(key, fn); }
  toArray() { return this.op.toArray(); }
  get rows() { return this.op.rows; }
}

class Flow {
  constructor(o) {
    o = o || {};
    this.fullThreshold = o.fullThreshold === undefined ? 0.05 : o.fullThreshold;
    this.checkEvery = o.checkEvery || 0;
    this.nodes = [];
    this.sources = [];
    this.runs = [];
    this.params = {};
    this.paramsDirty = false;
    this.prepared = false;
    this.batches = 0;
    this.fullFlushes = 0;
    this.lastBatchLog = null; // when set to an array, every node output of a flush is pushed there (tests)
  }
  setParams(obj) {
    let dirty = false;
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) if (!Object.is(this.params[keys[i]], obj[keys[i]])) { dirty = true; break; }
    if (!dirty) {
      for (const k of Object.keys(this.params)) if (!(k in obj)) { dirty = true; break; }
    }
    if (dirty) { this.params = obj; this.paramsDirty = true; }
  }
  source(o) {
    const s = new Node(this, new IndexedSource(o), [], 'source');
    this.sources.push(s);
    return s;
  }
  /** Cut points: for each source, each maximal run of stateless single-input nodes. */
  _prepare() {
    if (this.prepared) return;
    this.prepared = true;
    const stateless = (n) => n.kind === 'op' && !n.op.stateful && n.inputs.length === 1;
    for (const s of this.sources) {
      for (const first of s.next) {
        if (!stateless(first)) continue;
        const nodes = [first];
        let cur = first;
        while (cur.next.length === 1 && stateless(cur.next[0])) { cur = cur.next[0]; nodes.push(cur); }
        const cut = cur;
        const run = { source: s, nodes, cut, usesParams: nodes.some((n) => n.op.usesParams), integral: null, prev: null, full: false };
        const succ = cut.next.length === 1 ? cut.next[0] : null;
        if (succ !== null && succ.kind === 'view' && succ.op.kind === 'ordered') run.prev = succ.op.rows;
        else { run.integral = new Map(); run.prev = run.integral; }
        for (const n of nodes) n.run = run;
        this.runs.push(run);
      }
    }
    for (const n of this.nodes) {
      if (n.kind === 'op' && n.op.usesParams && n.run === null) throw new Error('a parameter-reading operator must sit in a stateless run from a source');
    }
  }
  load(src, rows) {
    this._prepare();
    src.op.load(rows);
    const ins = [];
    for (const [key, cur] of src.op.rows) ins.push({ key, old: null, cur });
    this._propagate(src, ins, false);
    this.paramsDirty = false; // the load already used the declared parameters
  }
  flush() {
    this._prepare();
    return this._propagate(null, null, true);
  }
  _propagate(loadSrc, loadDeltas, live) {
    const params = this.params;
    let anyFull = false, inDeltas = 0, patches = 0;
    if (live) {
      for (let i = 0; i < this.runs.length; i++) {
        const r = this.runs[i];
        r.full = (this.paramsDirty && r.usesParams) || r.source.op.staged > this.fullThreshold * r.source.op.rows.size;
        if (r.full) anyFull = true;
      }
    }
    const nodes = this.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.kind === 'source') {
        if (live) n.out = n.op.take();
        else n.out = n === loadSrc ? loadDeltas : EMPTY;
        inDeltas += n.out.length;
        continue;
      }
      const run = n.run;
      if (live && run !== null && run.full) {
        n.out = n === run.cut ? this._fullRun(run) : EMPTY;
        continue;
      }
      const ins = n.inputs;
      const a = ins[0].out, b = ins.length > 1 ? ins[1].out : EMPTY;
      if (a.length === 0 && b.length === 0 && !(n.op.needsFirst === true)) { n.out = EMPTY; continue; }
      const out = n.op.push(a, params, ins.length > 1 ? b : undefined);
      n.out = out;
      if (n.kind === 'view') {
        if (live) { patches += out.length; n.op.dispatch(out); }
      } else if (run !== null && n === run.cut && run.integral !== null) applyToMap(run.integral, out);
    }
    if (live) {
      this.paramsDirty = false;
      this.batches++;
      if (anyFull) this.fullFlushes++;
      if (this.checkEvery > 0 && this.batches % this.checkEvery === 0) this.check();
    }
    return { mode: anyFull ? 'full' : 'delta', inDeltas, patches };
  }
  _fullRun(run) {
    const src = run.source.op;
    let rows = Array.from(src.rows.values());
    const params = this.params;
    for (let i = 0; i < run.nodes.length; i++) rows = run.nodes[i].op.full(rows, params);
    const r = diffByKey(run.prev, rows, src.keyOf, run.cut.op.same, false);
    if (run.integral !== null) applyToMap(run.integral, r.deltas);
    return r.deltas.length === 0 ? EMPTY : r.deltas;
  }
  /** Rows of a node, recomputed from the sources with the stateless `full` forms (the oracle). */
  _rows(n) {
    if (n.kind === 'source') return Array.from(n.op.rows.values());
    const params = this.params;
    if (n.kind === 'view') return this._rows(n.inputs[0]);
    if (n.inputs.length === 2) return n.op.full(this._rows(n.inputs[0]), params, this._rows(n.inputs[1]));
    return n.op.full(this._rows(n.inputs[0]), params);
  }
  /** The view `viewNode` recomputed without any state: an array (ordered views: in order). */
  recompute(viewNode) {
    const rows = this._rows(viewNode);
    const v = viewNode.op;
    if (v.kind === 'scalar') return rows.length === 0 ? [] : [rows[0].value];
    return v.cmp !== null ? rows.sort(v.cmp) : rows;
  }
  /** The oracle: every view equals its recomputation; an error gives the first key that differs. */
  check() {
    for (const n of this.nodes) {
      if (n.kind !== 'view') continue;
      const v = n.op;
      let held = v.toArray();
      let exp = this.recompute(n);
      if (v.kind === 'ordered' && v.cmp === null) {
        const byKey = (a, b) => { const x = v.keyOf(a), y = v.keyOf(b); return x < y ? -1 : x > y ? 1 : 0; };
        held = held.sort(byKey);
        exp = exp.slice().sort(byKey);
      }
      try {
        assert.deepStrictEqual(held, exp);
      } catch (e) {
        let at = '?';
        if (v.kind === 'scalar') at = '*';
        else {
          const m = Math.max(held.length, exp.length);
          for (let i = 0; i < m; i++) {
            try { assert.deepStrictEqual(held[i], exp[i]); } catch (e2) { at = String(v.keyOf(held[i] || exp[i])); break; }
          }
        }
        const err = new Error(`oracle: the held view differs from its recomputation at key ${at}: held ${JSON.stringify(held.find((r) => v.kind === 'scalar' || String(v.keyOf(r)) === at))} expected ${JSON.stringify(exp.find((r) => v.kind === 'scalar' || String(v.keyOf(r)) === at))}`);
        err.oracle = true;
        throw err;
      }
    }
    return true;
  }
  /** Rows kept by every operator, for the memory report. */
  stateSize() {
    let t = 0;
    for (const n of this.nodes) t += n.op.size ? n.op.size() : 0;
    return t;
  }
}

module.exports = { Flow, Node };
