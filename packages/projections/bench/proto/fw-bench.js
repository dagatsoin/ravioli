'use strict';
// Case 1: a derived view of a large model. One path, one configuration per process.
//
//   node --expose-gc ivm-bench.js --path <path> --crafter <build folder> --mobx <mobx folder>
//        [--n 50000] [--k 100] [--readers 1] [--sort id|dist|none] [--pick uniform|hot] [--player 0|1]
//        [--readwork light|full] [--per view|element] [--dreader sub|autorun] [--dkey id|pos]
//        [--budget 5] [--passes 5] [--fixed 0] [--seed 1]
//
// Paths:
//   js-full     plain objects, the view fully recomputed at every step, every reader called (floor of a full recompute)
//   mobx-a      MobX computed (by reference)            mobx-b     MobX computed with comparer.structural (struct)
//   crafter-a   Crafter computed (by reference)         crafter-b  Crafter computed(fn, { compare: 'content' })
//   crafter-c   Crafter model, its batches (subscribe) feed the incremental operators of ivm.js
//   log-c       plain objects, a change log written by the mover feeds the same operators
//   crafter-d   Crafter model with a declared `view` list; the step recomputes the view and assigns it as an entry
//               (reconciliation, D7), which writes only what differs and emits patches
//   crafter-w0 / crafter-w1 / mobx-w / js-w   the writes alone (w1: with a batch subscriber), no view, no reader
//
// One step = k units move (x, y; one mover in ten also loses 1 hp), then everything that follows from it (commit,
// recompute or propagation, readers). The figure is the time of a pass divided by its number of steps.
//
// The sizing of the passes differs from the prototype's (spec/VIEWS.md, ME2, ruling B3): no cap of 5 000 steps, a
// warm-up bounded by time, a margin of 1.25 on the length of a pass. The port also adds the checks `verify` reads
// (rowsCheck, orderCheck, viewOrderCheck) and the size of the table from Crafter ids to row ids (feedTableMB). None of
// these changes what a step does.
const path = require('path');
const { IvmView } = require('./ivm');
const { Flow } = require('./flow');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const PATH = opt('--path', 'log-c');
const N = Number(opt('--n', 50000));
const K = Number(opt('--k', 100));
const READERS = Number(opt('--readers', 1));
const SORT = opt('--sort', 'id');
const PICK = opt('--pick', 'uniform');
const PLAYER = Number(opt('--player', 0));
const READWORK = opt('--readwork', 'light');
const PER = opt('--per', 'view');
const DREADER = opt('--dreader', 'sub');
const DKEY = opt('--dkey', 'id');
const BUDGET = Number(opt('--budget', 5));
const PASSES = Number(opt('--passes', 5));
const FIXED = Number(opt('--fixed', 0));
const SEED = Number(opt('--seed', 1));
const CRAFTER = opt('--crafter', undefined);
const MOBX = opt('--mobx', 'mobx');
const THETA = opt('--theta', 'inf');

const WORLD = 2000, PX = 1000, PY = 1000, RADIUS = 160, R2 = RADIUS * RADIUS; // about 2 % of the units are visible
const gc = typeof global.gc === 'function' ? () => global.gc() : () => {};
const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };
const now = () => Number(process.hrtime.bigint()) / 1e6; // ms
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let sink = 0;

// ---- the view, common to every path
const insideXY = (x, y, px, py) => { const dx = x - px, dy = y - py; return dx * dx + dy * dy <= R2; };
const shapeOf = (id, x, y, hp, px, py) => ({ id, screenX: Math.round(x - px) | 0, screenY: Math.round(y - py) | 0, bar: Math.ceil(hp / 10) });
const cmpId = (a, b) => a.id - b.id;
const cmpDist = (a, b) => (a.screenX * a.screenX + a.screenY * a.screenY) - (b.screenX * b.screenX + b.screenY * b.screenY) || a.id - b.id;
const CMP = SORT === 'id' ? cmpId : SORT === 'dist' ? cmpDist : null;
function fullView(units, px, py) {
  const out = [];
  for (const u of units) {
    const x = u.x, y = u.y;
    if (insideXY(x, y, px, py)) out.push(shapeOf(u.id, x, y, u.hp, px, py));
  }
  if (CMP !== null) out.sort(CMP);
  return out;
}
function checksum(arr) {
  let acc = 0;
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i];
    const v = (Math.imul(e.id, 31) + Math.imul(e.screenX, 7) + Math.imul(e.screenY, 3) + e.bar) | 0;
    acc = CMP !== null ? (Math.imul(acc, 16777619) ^ v) | 0 : (acc + Math.imul(v, 2654435761)) | 0;
  }
  return `${arr.length}:${acc >>> 0}`;
}
const readFull = (view) => { let s = 0; for (let i = 0; i < view.length; i++) { const e = view[i]; s += e.screenX + e.screenY + e.bar; } sink += s; };
const readView = READWORK === 'full' ? readFull : (view) => { sink += view.length; };
const readPatches = READWORK === 'full'
  ? (ps) => { let s = 0; for (let i = 0; i < ps.length; i++) { const v = ps[i].value; if (v !== undefined) s += v.screenX + v.screenY + v.bar; } sink += s; }
  : (ps) => { sink += ps.length; };

// ---- the data and the moves, the same for every path
function initialRows() {
  const rnd = rngOf(SEED);
  const ids = Array.from({ length: N }, (_, i) => i + 1);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; } // model order is not id order
  const rows = new Array(N);
  for (let i = 0; i < N; i++) rows[i] = { id: ids[i], x: rnd() * WORLD, y: rnd() * WORLD, hp: 1 + Math.floor(rnd() * 100) };
  return rows;
}
const ROWS = initialRows();
const HOT = [];
for (let i = 0; i < N; i++) if (insideXY(ROWS[i].x, ROWS[i].y, PX, PY)) HOT.push(i);
function schedule(pass, steps) {
  const rnd = rngOf(SEED * 7919 + pass * 104729 + 13);
  const n = steps * K;
  const idx = new Int32Array(n), dx = new Float32Array(n), dy = new Float32Array(n), hit = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    idx[i] = PICK === 'hot' ? HOT[Math.floor(rnd() * HOT.length)] : Math.floor(rnd() * N);
    dx[i] = (rnd() - 0.5) * 8; dy[i] = (rnd() - 0.5) * 8; hit[i] = rnd() < 0.1 ? 1 : 0;
  }
  return { idx, dx, dy, hit };
}
const clamp = (v) => (v < 0 ? 0 : v > WORLD ? WORLD : v);
/** The k moves of step s, written on `units` (plain objects, MobX objects or Crafter nodes alike). */
function moves(units, s, sc) {
  for (let i = s * K, end = i + K; i < end; i++) {
    const u = units[sc.idx[i]];
    u.x = clamp(u.x + sc.dx[i]);
    u.y = clamp(u.y + sc.dy[i]);
    if (sc.hit[i] === 1 && u.hp > 1) u.hp = u.hp - 1;
  }
}
const playerAt = (s) => (PLAYER ? PX + ((s % 21) - 10) : PX);
const copyRows = () => ROWS.map((r) => ({ id: r.id, x: r.x, y: r.y, hp: r.hp }));

// ---- the checks of verify (ME1, 6): read from what a side holds
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
/** Every row, in any order: (id, x, y, hp), the numbers by their 64 bits. */
function rowsCheck(rows) {
  let acc = 0, n = 0;
  const mix = (h, v) => { f64[0] = v; const a = Math.imul(h ^ u32[0], 0x01000193); const b = Math.imul(a ^ u32[1], 0x01000193); return b ^ (b >>> 15); };
  for (const r of rows) {
    let h = Math.imul(r.id ^ 0x9e3779b9, 0x85ebca6b);
    h = mix(mix(mix(h, r.x), r.y), r.hp);
    acc = (acc + Math.imul(h ^ (h >>> 16), 2654435761)) | 0;
    n++;
  }
  return `${n}:${acc >>> 0}`;
}
/** The ids in the order held. */
function orderCheck(rows) {
  let acc = 0, n = 0;
  for (const r of rows) { acc = (Math.imul(acc, 16777619) ^ r.id) | 0; n++; }
  return `${n}:${acc >>> 0}`;
}

// ---- adapters: { step(s, sc), view(), wakes(), reset(), extra(), rows(), order()?, feedTableBytes? }
function jsAdapter(withView) {
  const units = copyRows();
  let px = PX, view = [], wakes = 0;
  return {
    step(s, sc) {
      moves(units, s, sc); px = playerAt(s);
      if (!withView) return;
      view = fullView(units, px, PY);
      for (let r = 0; r < READERS; r++) { wakes++; readView(view); }
    },
    view: () => fullView(units, px, PY), wakes: () => wakes, reset() { wakes = 0; },
    rows: () => units, order: () => units,
  };
}

function mobxAdapter(kind) {
  const M = require(MOBX);
  M.configure({ enforceActions: 'never' });
  const units = copyRows().map((r) => M.observable(r));
  const player = M.observable({ px: PX, py: PY });
  let wakes = 0;
  let view;
  if (kind !== 'w') {
    const fn = () => fullView(units, player.px, player.py);
    view = kind === 'b' ? M.computed(fn, { equals: M.comparer.structural }) : M.computed(fn);
    for (let r = 0; r < READERS; r++) M.autorun(() => { wakes++; readView(view.get()); });
  }
  return {
    step(s, sc) { M.runInAction(() => { moves(units, s, sc); if (PLAYER) player.px = playerAt(s); }); },
    view: () => fullView(units, player.px, player.py), wakes: () => wakes, reset() { wakes = 0; },
    version: () => require(path.join(MOBX, 'package.json')).version,
  };
}

function crafterAdapter(kind) {
  const C = require(path.resolve(CRAFTER));
  const Unit = C.model('Unit', { id: C.num, x: C.num, y: C.num, hp: C.num });
  const VItem = C.model('VItem', { id: C.num, screenX: C.num, screenY: C.num, bar: C.num });
  const World = kind === 'd'
    ? C.model('World', { px: C.num, py: C.num, units: C.list(Unit), view: C.list(VItem) })
    : C.model('World', { px: C.num, py: C.num, units: C.list(Unit) });
  const input = { px: PX, py: PY, units: copyRows() };
  if (kind === 'd') input.view = [];
  const c = C.createContainer(World, { input });
  const root = c.root;
  const nodes = root.units.toArray();
  let wakes = 0, patches = 0, viewPatches = 0;
  const write = (s, sc) => { moves(nodes, s, sc); if (PLAYER) root.px = playerAt(s); };
  const base = {
    view: () => fullView(nodes, root.px, root.py), wakes: () => wakes, reset() { wakes = 0; patches = 0; viewPatches = 0; },
    extra: () => ({ patches, viewPatches }),
    rows: () => nodes,
  };
  if (kind === 'w0') return { ...base, step(s, sc) { c.transaction(() => write(s, sc)); }, order: () => root.units.toArray() };
  if (kind === 'w1') {
    c.subscribe((b) => { patches += b.patches.length; });
    return { ...base, step(s, sc) { c.transaction(() => write(s, sc)); }, order: () => root.units.toArray() };
  }
  if (kind === 'a' || kind === 'b') {
    const fn = () => fullView(root.units, root.px, root.py);
    const view = kind === 'b' ? c.computed(fn, { compare: 'content' }) : c.computed(fn);
    for (let r = 0; r < READERS; r++) c.autorun(() => { wakes++; readView(view.get()); });
    return { ...base, step(s, sc) { c.transaction(() => write(s, sc)); }, view: () => view.get() };
  }
  if (kind === 'g') {
    const fw = makeFw();
    const beforeTable = heap();
    const idByNode = new Map();
    for (let i = 0; i < nodes.length; i++) idByNode.set(C.idOf(nodes[i]), nodes[i].id);
    const feedTableBytes = heap() - beforeTable;
    c.subscribe((b) => {
      const ps = b.patches;
      patches += ps.length;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i].path;
        if (p.charCodeAt(1) === 117 /* u */) {
          const cut = p.lastIndexOf('/');
          fw.units.writable(idByNode.get(p.slice(7, cut)))[p.slice(cut + 1)] = ps[i].value;
        } else if (p === '/px') fw.flow.setParams({ px: ps[i].value, py: PY });
      }
      fw.flow.flush();
    });
    return {
      ...base, step(s, sc) { c.transaction(() => write(s, sc)); }, view: () => fw.view.toArray(),
      rows: () => fw.units.op.rows.values(), feedTableBytes,
      wakes: () => fw.view.op.viewWakes + fw.view.op.elementWakes,
      reset() { fw.view.op.viewWakes = 0; fw.view.op.elementWakes = 0; fw.view.op.patchCount = 0; fw.flow.fullFlushes = 0; patches = 0; },
      extra: () => ({ patches, viewPatches: fw.view.op.patchCount, viewWakes: fw.view.op.viewWakes, elementWakes: fw.view.op.elementWakes, fullFlushes: fw.flow.fullFlushes }),
    };
  }
  // added by the port (ME1): PS, `crafter-g` with its `Count` operator and no other; source alone, the same feed into
  // the source, then take() with the deltas dropped (measure 1). view() reads the rows of the source, so the checksum
  // says that the feed kept them right.
  if (kind === 'ps' || kind === 'src') {
    const flow = new Flow({ fullThreshold: THETA === 'inf' ? Infinity : Number(THETA) });
    flow.setParams({ px: PX, py: PY });
    const source = flow.source({ keyOf: (r) => r.id, clone: (r) => ({ id: r.id, x: r.x, y: r.y, hp: r.hp }) });
    const count = kind === 'ps' ? source.count().scalarView() : null;
    flow.load(source, ROWS);
    if (count !== null) for (let r = 0; r < READERS; r++) count.onView(readPatches);
    const beforeTable = heap();
    const idByNode = new Map();
    for (let i = 0; i < nodes.length; i++) idByNode.set(C.idOf(nodes[i]), nodes[i].id);
    const feedTableBytes = heap() - beforeTable;
    c.subscribe((b) => {
      const ps = b.patches;
      patches += ps.length;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i].path;
        if (p.charCodeAt(1) === 117 /* u */) {
          const cut = p.lastIndexOf('/');
          source.writable(idByNode.get(p.slice(7, cut)))[p.slice(cut + 1)] = ps[i].value;
        } else if (p === '/px') flow.setParams({ px: ps[i].value, py: PY });
      }
      if (count !== null) flow.flush();
      else source.op.take();
    });
    return {
      ...base, step(s, sc) { c.transaction(() => write(s, sc)); },
      view: () => {
        if (count !== null && count.toArray()[0] !== N) throw new Error(`crafter-ps holds ${count.toArray()[0]}, not ${N}`);
        return fullView(Array.from(source.op.rows.values()), root.px, root.py);
      },
      rows: () => source.op.rows.values(), feedTableBytes,
      wakes: () => (count !== null ? count.op.viewWakes : 0),
      reset() { if (count !== null) { count.op.viewWakes = 0; count.op.patchCount = 0; } patches = 0; },
      extra: () => ({ patches, viewPatches: count !== null ? count.op.patchCount : 0 }),
    };
  }
  if (kind === 'gn') {
    // no subscriber: the bench notes the nodes it writes, then reads their fields on the Crafter nodes
    const fw = makeFw();
    const touched = [];
    return {
      ...base,
      step(s, sc) {
        c.transaction(() => {
          for (let i = s * K, end = i + K; i < end; i++) {
            const idx = sc.idx[i];
            const u = nodes[idx];
            u.x = clamp(u.x + sc.dx[i]);
            u.y = clamp(u.y + sc.dy[i]);
            if (sc.hit[i] === 1 && u.hp > 1) u.hp = u.hp - 1;
            touched.push(idx);
          }
          if (PLAYER) root.px = playerAt(s);
        });
        for (let i = 0; i < touched.length; i++) {
          const idx = touched[i];
          const n = nodes[idx];
          const r = fw.units.writable(ROWS[idx].id);
          r.x = n.x; r.y = n.y; r.hp = n.hp;
        }
        touched.length = 0;
        if (PLAYER) fw.flow.setParams({ px: root.px, py: PY });
        fw.flow.flush();
      },
      view: () => fw.view.toArray(),
      wakes: () => fw.view.op.viewWakes + fw.view.op.elementWakes,
      reset() { fw.view.op.viewWakes = 0; fw.view.op.elementWakes = 0; fw.view.op.patchCount = 0; fw.flow.fullFlushes = 0; },
      extra: () => ({ viewPatches: fw.view.op.patchCount, viewWakes: fw.view.op.viewWakes, elementWakes: fw.view.op.elementWakes, fullFlushes: fw.flow.fullFlushes }),
    };
  }
  if (kind === 'c') {
    const ivm = makeIvm();
    const idByNode = new Map(); // Crafter id of the unit -> id of the row
    for (let i = 0; i < nodes.length; i++) idByNode.set(C.idOf(nodes[i]), nodes[i].id);
    // a patch of this model is `replace /units/<id of the unit>/<field>` or `replace /px`
    c.subscribe((b) => {
      const ps = b.patches;
      patches += ps.length;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i].path;
        if (p.charCodeAt(1) === 117 /* u */) {
          const cut = p.lastIndexOf('/');
          ivm.touchField(idByNode.get(p.slice(7, cut)), p.slice(cut + 1), ps[i].value);
        } else if (p === '/px') ivm.setPlayer(ps[i].value, ivm.nextPy);
      }
      ivm.flush();
    });
    return {
      ...base, step(s, sc) { c.transaction(() => write(s, sc)); }, view: () => ivm.toArray(),
      wakes: () => ivm.viewWakes + ivm.elementWakes,
      reset() { ivm.viewWakes = 0; ivm.elementWakes = 0; ivm.patchCount = 0; patches = 0; },
      extra: () => ({ patches, viewPatches: ivm.patchCount, viewWakes: ivm.viewWakes, elementWakes: ivm.elementWakes }),
    };
  }
  // d: full recompute inside the step, then the assignment of an entry, reconciled with the list in place
  const entry = (r) => {
    const v = fullView(r.units, r.px, r.py);
    if (DKEY === 'id') for (let i = 0; i < v.length; i++) v[i] = { $id: `v${v[i].id}`, id: v[i].id, screenX: v[i].screenX, screenY: v[i].screenY, bar: v[i].bar };
    return v;
  };
  c.transaction((r) => { r.view = entry(r); });
  if (DREADER === 'autorun') {
    for (let r = 0; r < READERS; r++) c.autorun(() => { wakes++; let s = 0; for (const e of root.view) s += e.screenX + e.screenY + e.bar; sink += s; });
  } else {
    c.subscribe((b) => {
      const ps = b.patches;
      patches += ps.length;
      let n = 0;
      for (let i = 0; i < ps.length; i++) if (ps[i].path.charCodeAt(1) === 118 /* v */) n++;
      if (n === 0) return;
      viewPatches += n;
      for (let r = 0; r < READERS; r++) { wakes++; sink += n; }
    });
  }
  return {
    ...base, step(s, sc) { c.transaction((r) => { write(s, sc); r.view = entry(r); }); },
    view: () => root.view.toArray().map((e) => ({ id: e.id, screenX: e.screenX, screenY: e.screenY, bar: e.bar })),
  };
}

function makeIvm() {
  const ivm = new IvmView({
    inside: (r, px, py) => insideXY(r.x, r.y, px, py),
    shape: (r, px, py) => shapeOf(r.id, r.x, r.y, r.hp, px, py),
    same: (a, b) => a.screenX === b.screenX && a.screenY === b.screenY && a.bar === b.bar,
    cmp: CMP, px: PX, py: PY, per: PER,
  });
  ivm.load(ROWS);
  for (let r = 0; r < READERS; r++) {
    if (PER === 'element') {
      const onElement = (p) => { sink += p.value.screenX; };
      for (const row of ivm.toArray()) ivm.onElement(row.id, onElement);
      ivm.onView((ps) => { for (let i = 0; i < ps.length; i++) if (ps[i].op === 'add') ivm.onElement(ps[i].key, onElement); readPatches(ps); });
    } else ivm.onView(readPatches);
  }
  return ivm;
}

/** The generic graph: source -> filter -> map -> orderedView, parameters { px, py }; readers as in makeIvm. */
function makeFw() {
  const flow = new Flow({ fullThreshold: THETA === 'inf' ? Infinity : Number(THETA) });
  flow.setParams({ px: PX, py: PY });
  const units = flow.source({ keyOf: (r) => r.id, clone: (r) => ({ id: r.id, x: r.x, y: r.y, hp: r.hp }) });
  const visible = units
    .filter((r, p) => insideXY(r.x, r.y, p.px, p.py), { params: true })
    .map((r, p) => shapeOf(r.id, r.x, r.y, r.hp, p.px, p.py), { params: true, same: (a, b) => a.screenX === b.screenX && a.screenY === b.screenY && a.bar === b.bar });
  const view = visible.orderedView({ cmp: CMP, keyOf: (r) => r.id, per: PER });
  flow.load(units, ROWS);
  for (let r = 0; r < READERS; r++) {
    if (PER === 'element') {
      const onElement = (p) => { sink += p.value.screenX; };
      for (const row of view.toArray()) view.onElement(row.id, onElement);
      view.onView((ps) => { for (let i = 0; i < ps.length; i++) if (ps[i].op === 'add') view.onElement(ps[i].key, onElement); readPatches(ps); });
    } else view.onView(readPatches);
  }
  return { flow, units, view };
}

function logGAdapter() {
  const units = copyRows();
  const fw = makeFw();
  return {
    step(s, sc) {
      for (let i = s * K, end = i + K; i < end; i++) {
        const u = units[sc.idx[i]];
        u.x = clamp(u.x + sc.dx[i]);
        u.y = clamp(u.y + sc.dy[i]);
        if (sc.hit[i] === 1 && u.hp > 1) u.hp = u.hp - 1;
        const r = fw.units.writable(u.id);
        r.x = u.x; r.y = u.y; r.hp = u.hp;
      }
      if (PLAYER) fw.flow.setParams({ px: playerAt(s), py: PY });
      fw.flow.flush();
    },
    view: () => fw.view.toArray(), wakes: () => fw.view.op.viewWakes + fw.view.op.elementWakes,
    reset() { fw.view.op.viewWakes = 0; fw.view.op.elementWakes = 0; fw.view.op.patchCount = 0; fw.flow.fullFlushes = 0; },
    extra: () => ({ viewPatches: fw.view.op.patchCount, viewWakes: fw.view.op.viewWakes, elementWakes: fw.view.op.elementWakes, fullFlushes: fw.flow.fullFlushes }),
  };
}

function logAdapter() {
  const units = copyRows();
  const ivm = makeIvm();
  return {
    step(s, sc) {
      for (let i = s * K, end = i + K; i < end; i++) {
        const u = units[sc.idx[i]];
        u.x = clamp(u.x + sc.dx[i]);
        u.y = clamp(u.y + sc.dy[i]);
        if (sc.hit[i] === 1 && u.hp > 1) u.hp = u.hp - 1;
        ivm.touch(u.id, u.x, u.y, u.hp); // the change log: one entry per write
      }
      if (PLAYER) ivm.setPlayer(playerAt(s), PY);
      ivm.flush();
    },
    view: () => ivm.toArray(), wakes: () => ivm.viewWakes + ivm.elementWakes,
    reset() { ivm.viewWakes = 0; ivm.elementWakes = 0; ivm.patchCount = 0; },
    extra: () => ({ viewPatches: ivm.patchCount, viewWakes: ivm.viewWakes, elementWakes: ivm.elementWakes }),
  };
}

function build() {
  if (PATH === 'js-full') return jsAdapter(true);
  if (PATH === 'js-w') return jsAdapter(false);
  if (PATH === 'log-c') return logAdapter();
  if (PATH === 'log-g') return logGAdapter();
  if (PATH.startsWith('mobx-')) return mobxAdapter(PATH.slice(5));
  if (PATH.startsWith('crafter-')) return crafterAdapter(PATH.slice(8));
  throw new Error(`unknown path ${PATH}`);
}

// ---- run
// every module is loaded before the first reading of the heap (ME3)
if (PATH.startsWith('crafter-')) require(path.resolve(CRAFTER));
const h0 = heap();
const tBuild = now();
const ad = build();
const buildMs = now() - tBuild;
const visible = ad.view().length;

// warm-up, which also sizes the passes: a pass lasts budget / passes seconds, one second at least, with a margin of 1.25.
// The warm-up is bounded by time (600 ms at least, the last probe 200 ms at least, on warm code; at least one probe after
// the cold first one, 8 probes at most); only the tables of a pass stay bounded (2e6 moves, or 2e6 steps at k = 0).
let steps, passes = PASSES;
const TARGET_MS = Math.max(1000, (BUDGET * 1000) / PASSES);
const maxSteps = Math.max(10, Math.floor(2e6 / Math.max(1, K)));
if (FIXED > 0) {
  steps = FIXED; passes = 1;
  const sc = schedule(0, steps);
  for (let s = 0; s < steps; s++) ad.step(s, sc);
} else {
  const probe = Math.min(maxSteps, 200);
  const sc = schedule(0, probe);
  gc();
  const t0 = now();
  let done = 0;
  while (done < probe && (done < 5 || now() - t0 < 600)) ad.step(done++, sc);
  let lastMs = now() - t0, warmMs = lastMs, stepMs = Math.max(lastMs / done, 1e-6);
  for (let i = 1; i < 8 && (i === 1 || warmMs < 600 || lastMs < 200); i++) {
    const n = Math.min(maxSteps, Math.max(5, Math.ceil(300 / stepMs)));
    const next = schedule(-i, n);
    gc();
    const t = now();
    for (let s = 0; s < n; s++) ad.step(s, next);
    lastMs = now() - t;
    warmMs += lastMs;
    stepMs = Math.max(lastMs / n, 1e-6);
  }
  steps = Math.min(maxSteps, Math.max(10, Math.ceil((1.25 * TARGET_MS) / stepMs)));
}
const h1 = heap();
ad.reset();
const perStep = [];
let total = 0;
for (let p = 1; p <= passes; p++) {
  const sc = schedule(p, steps);
  gc();
  const t0 = now();
  for (let s = 0; s < steps; s++) ad.step(s, sc);
  perStep.push((now() - t0) / steps);
  total += steps;
}
const wakes = ad.wakes();
const extra = ad.extra ? ad.extra() : {};
const check = checksum(ad.view());
const rows = ad.rows ? rowsCheck(ad.rows()) : undefined;
const order = ad.order ? orderCheck(ad.order()) : undefined;
const viewOrder = ad.order && SORT === 'none' ? orderCheck(ad.view()) : undefined;
const h2 = heap();
const mb = (b) => Math.round((b / 1048576) * 10) / 10;
const out = {
  path: PATH, n: N, k: K, readers: READERS, sort: SORT, pick: PICK, player: PLAYER, readwork: READWORK, per: PER,
  dreader: PATH === 'crafter-d' ? DREADER : undefined, dkey: PATH === 'crafter-d' ? DKEY : undefined,
  visible, steps, passes, cappedByTables: steps === maxSteps, buildMs: Math.round(buildMs),
  msMedian: median(perStep), msMin: Math.min(...perStep), msMax: Math.max(...perStep),
  wakesPerStep: wakes / total, wakesPerStepPerReader: READERS ? wakes / total / READERS : 0,
  patchesPerStep: extra.patches !== undefined ? extra.patches / total : undefined,
  viewPatchesPerStep: extra.viewPatches !== undefined ? extra.viewPatches / total : undefined,
  theta: PATH.endsWith('-g') || PATH.endsWith('-gn') ? THETA : undefined,
  fullFlushesPerStep: extra.fullFlushes !== undefined ? extra.fullFlushes / total : undefined,
  viewWakesPerStep: extra.viewWakes !== undefined ? extra.viewWakes / total : undefined,
  elementWakesPerStep: extra.elementWakes !== undefined ? extra.elementWakes / total : undefined,
  heapStartMB: mb(h0), heapWarmMB: mb(h1), heapEndMB: mb(h2), retainedMB: mb(h1 - h0),
  feedTableMB: ad.feedTableBytes !== undefined ? mb(ad.feedTableBytes) : undefined,
  check, rowsCheck: rows, orderCheck: order, viewOrderCheck: viewOrder, sink: sink % 1000, node: process.version,
};
console.log(JSON.stringify(out));
