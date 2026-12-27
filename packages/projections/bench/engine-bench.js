'use strict';
// The bench of the projections engine (spec/VIEWS.md, section 18, ME0 to ME5). One side, one configuration per process,
// one JSON line on stdout.
//
//   node --expose-gc engine-bench.js --side <side> --crafter <build folder> [--engine <build folder of the engine>]
//        [--case <id>] [--n 50000] [--k 100] [--readers 1] [--per view|element] [--sort id|dist|none]
//        [--pick uniform|hot] [--player 0|1] [--terminal list|count|sum|group] [--decimals 0|1]
//        [--work moves|churn|swap-head|swap-terminal|probation] [--items leaves|nested] [--check 0|1]
//        [--budget 5] [--passes 5] [--fixed 0] [--seed 1]
//
// Sides:
//   T       the engine through attachContainer, fed by subscribe, flushed after each step        (needs lot L2b)
//   TS      the same with one `count` projection and no stage, the cheapest chain                (needs lot L2b)
//   copy    a side of measure 1: a bare core fed by subscribe, loaded by wireAt of the hydration, no flush (lot L2a)
//   P       the prototype's generic path, crafter-g of proto/fw-bench.js
//   PS      the prototype with its Count operator and no other
//   W       the writes alone with one subscriber, the floor
//   D       the prototype's recompute then reconcile (crafter-d), for orientation
//   source  a side of measure 1: the prototype's source alone, writes, then take() with the deltas dropped
//   js      plain objects (the oracle of verify). On a list with plain moves (fw-bench.js) the view is recomputed at every
//           step; on what is run here (other terminals, churn, nested items) only when it is checked, not at every step
//   verify  the sides of each variant (section 18, ME1, 6) on 5 000 units, 30 fixed steps: the same checksum, rows,
//           orders and readers woken
//
// P, PS, W, D, source and js on a list with plain moves are run by proto/fw-bench.js, as ported; what that driver has no
// mode for (the other terminals, churn, nested items) is here, on the same data, the same moves and the same passes.
// The data, the schedule and the protocol of the passes below are copies of fw-bench.js: both sides do the same work.
const path = require('path');
const Module = require('module');
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const SIDE = opt('--side', 'T');
const CASE = opt('--case', '');
const N = Number(opt('--n', SIDE === 'verify' ? 5000 : 50000));
const K = Number(opt('--k', SIDE === 'verify' ? 50 : 100));
const READERS = Number(opt('--readers', SIDE === 'verify' ? 2 : 1));
const SORT = opt('--sort', 'id');
const PICK = opt('--pick', 'uniform');
const PLAYER = Number(opt('--player', 0));
const PER = opt('--per', 'view');
const TERMINAL = opt('--terminal', 'list');
const DECIMALS = Number(opt('--decimals', 0));
const WORK = opt('--work', 'moves');
const ITEMS = opt('--items', 'leaves');
const CHECK = Number(opt('--check', 0));
const BUDGET = Number(opt('--budget', 5));
const PASSES = Number(opt('--passes', 5));
const FIXED = Number(opt('--fixed', SIDE === 'verify' ? 30 : 0));
const SEED = Number(opt('--seed', 1));
const CRAFTER = opt('--crafter', undefined);
const ENGINE = opt('--engine', undefined);

const REFUSED = 3; // exit code: the engine cannot run this side yet
function refuse(why) {
  process.stderr.write(`engine-bench: side ${SIDE} refused: ${why} Nothing was measured.\n`);
  process.exit(REFUSED);
}
if (CRAFTER === undefined) { process.stderr.write('engine-bench: --crafter <build folder> is required\n'); process.exit(2); }

const CONFIG = {
  case: CASE, n: N, k: K, readers: READERS, per: PER, sort: SORT, pick: PICK, player: PLAYER, terminal: TERMINAL,
  decimals: DECIMALS, work: WORK, items: ITEMS, check: CHECK,
};

// ---- copied from proto/fw-bench.js: the view, the data, the moves ----------------------------------------------------
const WORLD = 2000, PX = 1000, PY = 1000, RADIUS = 160, R2 = RADIUS * RADIUS;
const gc = typeof global.gc === 'function' ? () => global.gc() : () => {};
const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };
const now = () => Number(process.hrtime.bigint()) / 1e6; // ms
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let sink = 0;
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
const readPatches = (ps) => { sink += ps.length; };
// ---- the checks of verify (ME1, 6): read from what a side holds; the same text as proto/fw-bench.js, and the tags
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
/** The tags of a row: a plain array, a `$list` wire, or a Crafter list. */
const tagsOf = (tags) => (Array.isArray(tags) ? tags : tags.$list !== undefined ? tags.$list.map((e) => e.value) : tags.toArray());
/** Every row, in any order: (id, x, y, hp), the numbers by their 64 bits. */
function rowsCheck(rows) {
  let acc = 0, n = 0;
  const mix = (h, v) => { f64[0] = v; const a = Math.imul(h ^ u32[0], 0x01000193); const b = Math.imul(a ^ u32[1], 0x01000193); return b ^ (b >>> 15); };
  for (const r of rows) {
    let h = Math.imul(r.id ^ 0x9e3779b9, 0x85ebca6b);
    h = mix(mix(mix(h, r.x), r.y), r.hp);
    if (ITEMS === 'nested') for (const t of tagsOf(r.tags)) h = mix(h, t.n);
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
function initialRows() {
  const rnd = rngOf(SEED);
  const ids = Array.from({ length: N }, (_, i) => i + 1);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
  const rows = new Array(N);
  for (let i = 0; i < N; i++) rows[i] = { id: ids[i], x: rnd() * WORLD, y: rnd() * WORLD, hp: 1 + Math.floor(rnd() * 100) };
  return rows;
}
const ROWS = SIDE === 'verify' ? [] : initialRows();
const HOT = [];
for (let i = 0; i < ROWS.length; i++) if (insideXY(ROWS[i].x, ROWS[i].y, PX, PY)) HOT.push(i);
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

// ---- one build of Crafter for every side -------------------------------------------------------------------------------
const crafterEntry = path.join(path.resolve(CRAFTER), 'index.js');
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return resolveFilename.call(this, request === '@warfog/crafter' ? crafterEntry : request, ...rest);
};
// every module is loaded before the first reading of the heap, on every side (ME3)
const Crafter = require(crafterEntry);
const { Flow } = require('./proto/flow');
const { count, sum } = require('./proto/operators');

// ---- the engine, and what it can do ------------------------------------------------------------------------------------
function loadEngine() {
  if (ENGINE === undefined) refuse('no --engine <build folder>.');
  const dir = path.resolve(ENGINE);
  return { core: require(path.join(dir, 'core', 'index.js')), adapter: require(path.join(dir, 'adapters', 'container.js')), dir };
}
/** 0: the inert stub; 1: the copy (lot L2a); 2: a flush builds a projection (lot L2b). Behaviour only, no name. */
function engineLevel(core) {
  const engine = core.createEngine({ check: 0, probation: 0 });
  let assigned = false;
  engine.define('/a', { head: [], terminal: { kind: 'count' } }, { assign() { assigned = true; }, patch() {} });
  engine.load('/a', { $list: [{ $id: '1', value: { $id: '1' } }] });
  if (engine.sourceState('/a') !== 'present') return 0;
  engine.flush();
  return assigned ? 2 : 1;
}

// ---- the Crafter model and the writes ----------------------------------------------------------------------------------
function crafterWorld() {
  const C = Crafter;
  const fields = { id: C.num, x: C.num, y: C.num, hp: C.num };
  if (ITEMS === 'nested') fields.tags = C.list(C.model('Tag', { n: C.num }));
  const Unit = C.model('Unit', fields);
  const World = C.model('World', { px: C.num, py: C.num, units: C.list(Unit) });
  const rows = copyRows();
  if (ITEMS === 'nested') for (const r of rows) r.tags = [{ n: 1 }, { n: 2 }, { n: 3 }];
  const c = C.createContainer(World, { input: { px: PX, py: PY, units: rows } });
  const root = c.root;
  const nodes = root.units.toArray();
  let nextId = N;
  // churn (ME5, point 4): k units leave from the middle half of the list and k new ones take their places
  const churn = (s, sc) => {
    for (let i = s * K, end = i + K; i < end; i++) {
      const unit = { id: ++nextId, x: ((sc.dx[i] + 4) / 8) * WORLD, y: ((sc.dy[i] + 4) / 8) * WORLD, hp: 1 + 50 * sc.hit[i] };
      if (ITEMS === 'nested') unit.tags = [{ n: 1 }, { n: 2 }, { n: 3 }];
      root.units.splice((N >> 2) + (sc.idx[i] >> 1), 1, unit);
    }
  };
  const write = (s, sc) => {
    if (WORK === 'churn') churn(s, sc); else moves(nodes, s, sc);
    if (PLAYER) root.px = playerAt(s);
  };
  const units = () => (WORK === 'churn' ? root.units.toArray() : nodes);
  return { C, c, root, nodes, write, units };
}

// ---- the chains of the engine side -------------------------------------------------------------------------------------
const inside = (u, ctx) => insideXY(u.x, u.y, ctx.px, ctx.py);
const cellOf = (u) => ((u.x / 200) | 0) + 10 * ((u.y / 200) | 0);
const distKey = (r) => (r.screenX * r.screenX + r.screenY * r.screenY) * 1e7 + r.id; // cmpDist as one number
function listTerminal(dir) {
  if (SORT === 'none') return { kind: 'list' };
  const sortKey = SORT === 'dist' ? distKey : (r) => r.id;
  return dir === undefined ? { kind: 'list', sortKey } : { kind: 'list', sortKey, dir };
}
function chainOf(radius2, dir) {
  if (SIDE === 'TS' || SIDE === 'copy') return { head: [], terminal: { kind: 'count' } };
  const keep = { kind: 'keep', fn: radius2 === undefined ? inside : (u, ctx) => { const x = u.x - ctx.px, y = u.y - ctx.py; return x * x + y * y <= radius2; } };
  if (TERMINAL === 'count') return { head: [keep], terminal: { kind: 'count' } };
  if (TERMINAL === 'sum') return { head: [keep], terminal: { kind: 'sum', of: DECIMALS ? (u) => u.hp / 100 : (u) => u.hp } };
  if (TERMINAL === 'group') return { head: [], terminal: { kind: 'group', by: cellOf, aggs: [{ kind: 'count' }, { kind: 'sum', of: (u) => u.hp }] } };
  const shape = { kind: 'shape', fn: (u, ctx) => shapeOf(u.id, u.x, u.y, u.hp, ctx.px, ctx.py) };
  return { head: [keep, shape], terminal: listTerminal(dir) };
}

/** The sink of T (ME1, 3): counts the patches, wakes the reader stand-ins as the prototype's view does, applies nothing. */
function readerSink() {
  const s = { patchCount: 0, viewWakes: 0, elementWakes: 0, assigns: 0 };
  const elementReaders = new Map();
  const onElement = (p) => { sink += p.value.screenX; };
  const addReader = (key) => { const a = elementReaders.get(key); if (a === undefined) elementReaders.set(key, [onElement]); else a.push(onElement); };
  const byElement = PER === 'element' && TERMINAL === 'list';
  s.assign = (state) => {
    s.assigns++;
    if (byElement && typeof state !== 'number') for (let r = 0; r < READERS; r++) for (const e of state.$list) addReader(e.$id);
  };
  s.patch = (patches) => {
    s.patchCount += patches.length;
    if (!byElement) {
      for (let r = 0; r < READERS; r++) { s.viewWakes++; readPatches(patches); }
      return;
    }
    let structural = null;
    for (let i = 0; i < patches.length; i++) {
      const p = patches[i];
      if (p.op === 'replace') {
        const a = elementReaders.get(p.path.slice(1));
        if (a !== undefined) for (let j = 0; j < a.length; j++) { s.elementWakes++; a[j](p); }
      } else {
        if (p.op === 'remove') elementReaders.delete(p.path.slice(1));
        (structural || (structural = [])).push(p);
      }
    }
    if (structural !== null) {
      for (let r = 0; r < READERS; r++) {
        s.viewWakes++;
        for (let i = 0; i < structural.length; i++) if (structural[i].op === 'add') addReader(structural[i].path.slice(1));
        readPatches(structural);
      }
    }
  };
  return s;
}

const groupSum = (rows) => {
  let acc = 0;
  for (const [key, n, hp] of rows) acc = (acc + Math.imul((Math.imul(Number(key), 31) + Math.imul(n, 7) + hp) | 0, 2654435761)) | 0;
  return `${rows.length}:${acc >>> 0}`;
};

/** The final content of a projection, as a checksum comparable with the prototype's. */
function checksumOfContent(content) {
  if (content.kind === 'scalar') return `v:${content.value}`;
  if (TERMINAL === 'group') return groupSum(content.entries.map((e) => [e.key, e.row[0], e.row[1]]));
  return checksum(content.entries.map((e) => e.row));
}

// ---- adapters: { step(s, sc), check(), rows(), order()?, viewOrder()?, visible(), reset(), counts(), loadMs?,
//      feedTableBytes? } ---------------------------------------------------------------------------------------------
function engineAdapter() {
  const { core, adapter } = loadedEngine;
  if (engineLevel(core) < 2) refuse(`the engine at ${loadedEngine.dir} does not build a projection (the inert stub, or the copy alone). T and TS need the engine of lot L2b.`);
  const w = crafterWorld();
  const faults = [];
  const feed = adapter.attachContainer(w.c, { check: CHECK, probation: 0, onFault: (f) => faults.push(f) });
  const out = readerSink();
  const chain = chainOf();
  // TS reads no context (ME1, 4): it is defined without one, and setContext is never called on it
  const view = SIDE === 'TS' ? feed.define(w.root.units, chain, out) : feed.define(w.root.units, chain, out, { px: PX, py: PY });
  let modelPatches = 0;
  w.c.subscribe((b) => { modelPatches += b.patches.length; feed.feed(b); });
  const tLoad = now();
  feed.flush();
  const loadMs = now() - tLoad;
  if (view.state !== 'live' || out.assigns !== 1) refuse(`the adapter at ${loadedEngine.dir} did not build the projection (state ${view.state}). T and TS need the engine of lot L2b.`);

  const flush = () => {
    const report = feed.flush();
    if (report.faults.length > 0 || faults.length > 0) throw new Error(`fault: ${(report.faults[0] || faults[0]).kind} ${String((report.faults[0] || faults[0]).error)}`);
    return report;
  };

  // S1, S2: one swap per step, between two chains that differ by the head (the radius) or by the terminal (the direction)
  let chains = null;
  if (WORK === 'swap-head' || WORK === 'swap-terminal') {
    chains = [chain, WORK === 'swap-head' ? chainOf(R2 * 0.81) : chainOf(undefined, -1)];
    view.rechain(chains[1]);
    const report = flush();
    if (!report.projections.some((p) => p.projection === view && p.path === 'swap')) refuse('rechain() did nothing: S1 and S2 need the engine of lot L2c.');
    view.rechain(chains[0]);
    flush();
  }
  // K1: the check at rate 1 must run, or the figure is that of T
  let checkSeen = CHECK === 0;
  if (!checkSeen) view.setProbe((e) => { if (e.check !== null && e.check.ran) checkSeen = true; });
  let proved = checkSeen;
  let steps = 0;

  const held = () => feed.engine.sourceWire(view.path).$list.map((e) => e.value);
  return {
    loadMs,
    step(s, sc) {
      w.c.transaction(() => w.write(s, sc));
      if (PLAYER && SIDE !== 'TS') view.setContext({ px: w.root.px, py: PY });
      if (chains !== null) view.rechain(chains[++steps & 1]);
      flush();
      if (!proved) {
        if (!checkSeen) refuse('the check did not run at rate 1: K1 needs the engine of lot L2c.');
        proved = true;
        view.setProbe(null);
      }
    },
    check() {
      const content = view.content();
      if (SIDE !== 'TS') return checksumOfContent(content);
      if (content.value !== N) throw new Error(`TS holds ${content.value}, not ${N}`);
      return checksum(fullView(held(), w.root.px, w.root.py));
    },
    rows: held,
    order: held,
    viewOrder: SORT === 'none' && SIDE === 'T' && TERMINAL === 'list' ? () => view.content().entries.map((e) => e.row) : undefined,
    visible: () => view.held,
    reset() { out.patchCount = 0; out.viewWakes = 0; out.elementWakes = 0; modelPatches = 0; },
    counts: () => ({ wakes: out.viewWakes + out.elementWakes, patches: out.patchCount, modelPatches }),
  };
}

function copyAdapter() {
  const { core } = loadedEngine;
  if (engineLevel(core) < 1) refuse(`the engine at ${loadedEngine.dir} keeps no copy (the inert stub). The side copy needs the engine of lot L2a.`);
  const w = crafterWorld();
  const engine = core.createEngine({ check: 0, probation: 0 });
  engine.define('/units', chainOf(), { assign() {}, patch() {} });
  let t = now();
  const hydration = w.c.getHydration();
  const wire = core.wireAt(hydration.state, '/units');
  const hydrationMs = now() - t;
  t = now();
  engine.load('/units', wire);
  const loadMs = now() - t;
  let modelPatches = 0;
  w.c.subscribe((b) => { modelPatches += b.patches.length; engine.feed(b); });
  const rows = () => {
    if (engine.sourceState('/units') !== 'present') throw new Error(`the copy is ${engine.sourceState('/units')}`);
    return engine.sourceWire('/units').$list.map((e) => e.value);
  };
  return {
    loadMs, hydrationMs,
    step(s, sc) { w.c.transaction(() => w.write(s, sc)); },
    check: () => checksum(fullView(rows(), w.root.px, w.root.py)),
    rows,
    order: rows,
    visible: () => 0,
    reset() { modelPatches = 0; },
    counts: () => ({ wakes: 0, patches: 0, modelPatches }),
  };
}

/** W for churn and nested items, which fw-bench has no model for. */
function writesAdapter() {
  const w = crafterWorld();
  let modelPatches = 0;
  w.c.subscribe((b) => { modelPatches += b.patches.length; });
  return {
    step(s, sc) { w.c.transaction(() => w.write(s, sc)); },
    check: () => checksum(fullView(w.units(), w.root.px, w.root.py)),
    rows: () => w.units(),
    order: () => w.root.units.toArray(),
    viewOrder: SORT === 'none' ? () => fullView(w.root.units.toArray(), w.root.px, w.root.py) : undefined,
    visible: () => 0,
    reset() { modelPatches = 0; },
    counts: () => ({ wakes: 0, patches: 0, modelPatches }),
  };
}

/** The oracle for what fw-bench has no mode for: plain rows, the same moves or the same splices, recomputed at check(). */
function jsAdapter() {
  const units = copyRows();
  if (ITEMS === 'nested') for (const r of units) r.tags = [{ n: 1 }, { n: 2 }, { n: 3 }];
  let nextId = N, px = PX;
  const churn = (s, sc) => {
    for (let i = s * K, end = i + K; i < end; i++) {
      const unit = { id: ++nextId, x: ((sc.dx[i] + 4) / 8) * WORLD, y: ((sc.dy[i] + 4) / 8) * WORLD, hp: 1 + 50 * sc.hit[i] };
      if (ITEMS === 'nested') unit.tags = [{ n: 1 }, { n: 2 }, { n: 3 }];
      units.splice((N >> 2) + (sc.idx[i] >> 1), 1, unit);
    }
  };
  const visible = () => fullView(units, px, PY);
  return {
    step(s, sc) {
      if (WORK === 'churn') churn(s, sc); else moves(units, s, sc);
      px = playerAt(s);
    },
    check() {
      if (TERMINAL === 'count') return `v:${visible().length}`;
      if (TERMINAL === 'sum') {
        let total = 0;
        for (const u of units) if (insideXY(u.x, u.y, px, PY)) total += DECIMALS ? u.hp / 100 : u.hp;
        return `v:${total}`;
      }
      if (TERMINAL === 'group') {
        const groups = new Map();
        for (const u of units) {
          const key = cellOf(u);
          const g = groups.get(key);
          if (g === undefined) groups.set(key, [key, 1, u.hp]); else { g[1]++; g[2] += u.hp; }
        }
        return groupSum(Array.from(groups.values()));
      }
      return checksum(visible());
    },
    rows: () => units,
    order: () => units,
    viewOrder: SORT === 'none' && TERMINAL === 'list' ? visible : undefined,
    visible: () => 0,
    reset() {},
    counts: () => ({ wakes: 0, patches: 0, modelPatches: 0 }),
  };
}

/** The prototype's source alone and its operators under the same Crafter feed, for what fw-bench has no mode for. */
function protoAdapter() {
  const w = crafterWorld();
  const flow = new Flow({ fullThreshold: Infinity });
  flow.setParams({ px: PX, py: PY });
  const source = flow.source({ keyOf: (r) => r.id, clone: (r) => ({ id: r.id, x: r.x, y: r.y, hp: r.hp }) });
  const here = () => source.filter((r) => insideXY(r.x, r.y, PX, PY));
  let view = null;
  if (SIDE === 'P') {
    if (PLAYER) throw new Error('the other terminals of P take no moving player');
    if (TERMINAL === 'count') view = here().count().scalarView();
    else if (TERMINAL === 'sum') view = here().sum((r) => r.hp).scalarView();
    else if (TERMINAL === 'group') view = source.groupBy(cellOf, { n: count(), hp: sum((r) => r.hp) }).orderedView({ cmp: null, keyOf: (r) => r.key });
    else throw new Error(`P: no terminal ${TERMINAL} here`);
  }
  // PS: the Count operator and no other
  if (SIDE === 'PS') view = source.count().scalarView();
  flow.load(source, ROWS);
  if (view !== null) for (let r = 0; r < READERS; r++) view.onView(readPatches);
  const beforeTable = heap();
  const idByNode = new Map();
  for (let i = 0; i < w.nodes.length; i++) idByNode.set(w.C.idOf(w.nodes[i]), w.nodes[i].id);
  const feedTableBytes = heap() - beforeTable;
  let modelPatches = 0;
  const rows = () => source.op.rows.values();
  w.c.subscribe((b) => {
    const ps = b.patches;
    modelPatches += ps.length;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i].path;
      if (p.charCodeAt(1) !== 117 /* u */) continue;
      const cut = p.lastIndexOf('/');
      if (cut > 6) { source.writable(idByNode.get(p.slice(7, cut)))[p.slice(cut + 1)] = ps[i].value; continue; }
      const key = p.slice(7);
      if (ps[i].op === 'add') {
        const v = ps[i].value;
        source.insert({ id: v.id, x: v.x, y: v.y, hp: v.hp });
        idByNode.set(key, v.id);
      } else if (ps[i].op === 'remove') {
        source.remove(idByNode.get(key));
        idByNode.delete(key);
      } else throw new Error(`the feed of the source knows no ${ps[i].op} of ${p}`);
    }
    if (view !== null) flow.flush();
    else source.op.take();
  });
  return {
    step(s, sc) { w.c.transaction(() => w.write(s, sc)); },
    feedTableBytes,
    rows,
    check() {
      if (SIDE === 'PS' && view.toArray()[0] !== N) throw new Error(`PS holds ${view.toArray()[0]}, not ${N}`);
      if (view === null || SIDE === 'PS') return checksum(fullView(Array.from(rows()), w.root.px, w.root.py));
      if (TERMINAL === 'group') return groupSum(view.toArray().map((r) => [r.key, r.n, r.hp]));
      return `v:${view.toArray()[0]}`;
    },
    visible: () => (SIDE === 'P' && TERMINAL === 'group' ? view.toArray().length : 0),
    reset() { modelPatches = 0; if (view !== null) { view.op.viewWakes = 0; view.op.patchCount = 0; } },
    counts: () => ({ wakes: view !== null ? view.op.viewWakes : 0, patches: view !== null ? view.op.patchCount : 0, modelPatches }),
  };
}

// ---- run: the protocol of the passes is fw-bench's ----------------------------------------------------------------------
const mb = (b) => Math.round((b / 1048576) * 10) / 10;
const emit = (o) => console.log(JSON.stringify({ path: SIDE, ...CONFIG, ...o, node: process.version }));

function measure(build) {
  const h0 = heap();
  const tBuild = now();
  const ad = build();
  const buildMs = now() - tBuild;
  const visible = ad.visible();
  let steps, passes = PASSES;
  const TARGET_MS = Math.max(1000, (BUDGET * 1000) / PASSES);
  const maxSteps = Math.max(10, Math.floor(2e6 / Math.max(1, K))); // the tables of a pass: 2e6 moves, or 2e6 steps at k = 0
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
    // the first probe runs cold: at least one warm probe follows it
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
  const counts = ad.counts();
  emit({
    visible, steps, passes, cappedByTables: steps === maxSteps, buildMs: Math.round(buildMs), loadMs: ad.loadMs, hydrationMs: ad.hydrationMs,
    msMedian: median(perStep), msMin: Math.min(...perStep), msMax: Math.max(...perStep),
    wakesPerStep: counts.wakes / total, patchesPerStep: counts.patches / total, modelPatchesPerStep: counts.modelPatches / total,
    heapMB: mb(h1 - h0), heapWarmMB: mb(h1),
    feedTableMB: ad.feedTableBytes !== undefined ? mb(ad.feedTableBytes) : undefined,
    checksum: ad.check(),
    rowsCheck: ad.rows ? rowsCheck(ad.rows()) : undefined,
    orderCheck: ad.order ? orderCheck(ad.order()) : undefined,
    viewOrderCheck: ad.viewOrder ? orderCheck(ad.viewOrder()) : undefined,
    sink: sink % 1000,
  });
}

/** K2 (RC10): the first three changing flushes of a new projection, and the fourth, which is checked no more. */
function probation() {
  const { core, adapter } = loadedEngine;
  if (engineLevel(core) < 2) refuse('K2 needs the engine of lot L2c.');
  const w = crafterWorld();
  const feed = adapter.attachContainer(w.c, { check: 0, probation: 3 });
  w.c.subscribe((b) => feed.feed(b));
  const reps = 20;
  const ms = [[], [], [], []];
  for (let rep = 1; rep <= reps; rep++) {
    const view = feed.define(w.root.units, chainOf(), readerSink(), { px: PX, py: PY });
    feed.flush();
    if (view.probation !== 3) refuse(`a new projection owes ${view.probation} checked flushes, not 3: K2 needs the engine of lot L2c.`);
    const sc = schedule(rep, 4);
    gc();
    for (let s = 0; s < 4; s++) {
      const t0 = now();
      w.c.transaction(() => w.write(s, sc));
      feed.flush();
      ms[s].push(now() - t0);
    }
    if (view.probation !== 0) refuse(`the probation did not end (${view.probation} owed): K2 needs the engine of lot L2c.`);
    view.dispose();
  }
  const first3 = [].concat(ms[0], ms[1], ms[2]);
  emit({ steps: 4, passes: reps, msMedian: median(first3), msMin: Math.min(...first3), msMax: Math.max(...first3), flushMs: ms.map(median) });
}

// ---- the prototype's driver ----------------------------------------------------------------------------------------------
const FW_PATH = { js: 'js-full', P: 'crafter-g', PS: 'crafter-ps', W: 'crafter-w1', D: 'crafter-d', source: 'crafter-src' };
const child = (argv) => spawnSync(process.execPath, ['--expose-gc', '--max-old-space-size=3072', ...argv], { encoding: 'utf8', maxBuffer: 1 << 26 });

function fwBench() {
  const argv = [path.join(__dirname, 'proto', 'fw-bench.js'), '--path', FW_PATH[SIDE], '--crafter', path.resolve(CRAFTER),
    '--n', N, '--k', K, '--readers', READERS, '--per', PER, '--sort', SORT, '--pick', PICK, '--player', PLAYER,
    '--budget', BUDGET, '--passes', PASSES, '--fixed', FIXED, '--seed', SEED].map(String);
  const r = child(argv);
  if (r.status !== 0) { process.stderr.write(r.stderr || String(r.error)); process.exit(1); }
  const o = JSON.parse(r.stdout.trim().split('\n').pop());
  emit({
    driver: `proto/fw-bench.js ${o.path}`, visible: o.visible, steps: o.steps, passes: o.passes, cappedByTables: o.cappedByTables, buildMs: o.buildMs,
    msMedian: o.msMedian, msMin: o.msMin, msMax: o.msMax, wakesPerStep: o.wakesPerStep,
    patchesPerStep: o.viewPatchesPerStep || 0, modelPatchesPerStep: o.patchesPerStep,
    heapMB: o.retainedMB, heapWarmMB: o.heapWarmMB, feedTableMB: o.feedTableMB, checksum: o.check,
    rowsCheck: o.rowsCheck, orderCheck: o.orderCheck, viewOrderCheck: o.viewOrderCheck,
  });
}

// ---- verify: every side a case times, on that case's work (ME1, 6; run-fw.js:36) -----------------------------------------
const ALL = ['js', 'P', 'PS', 'W', 'D', 'source', 'copy', 'TS', 'T'];
const VARIANTS = [
  { sides: ALL, sort: 'id' },
  { sides: ALL, sort: 'dist' },
  { sides: ALL, sort: 'none' },
  { sides: ALL, sort: 'id', player: 1 },
  { sides: ALL, sort: 'dist', pick: 'hot' },
  { sides: ['js', 'P', 'T'], terminal: 'count' },
  { sides: ['js', 'P', 'T'], terminal: 'sum' },
  { sides: ['js', 'P', 'T'], terminal: 'group' },
  { sides: ['js', 'T'], terminal: 'sum', decimals: 1 },
  { sides: ['js', 'W', 'source', 'PS', 'copy', 'TS', 'T'], work: 'churn', sort: 'none' },
  { sides: ['js', 'W', 'copy', 'TS', 'T'], items: 'nested' },
];
// the field of a child's line, and the field of the verify line that holds it, by side
const FIELDS = { checksum: 'checks', rowsCheck: 'rowsChecks', orderCheck: 'orderChecks', viewOrderCheck: 'viewOrderChecks' };

function verify() {
  const refused = new Set();
  let bad = 0;
  for (const v of VARIANTS) {
    const { sides, ...flags } = v;
    const o = { sort: 'id', pick: 'uniform', player: 0, terminal: 'list', decimals: 0, work: 'moves', items: 'leaves', ...flags };
    const got = { checks: {}, rowsChecks: {}, orderChecks: {}, viewOrderChecks: {} };
    const wakes = {};
    let failed = false;
    for (const side of sides) {
      if (refused.has(side)) continue;
      const argv = [__filename, '--side', side, '--crafter', CRAFTER, '--n', N, '--k', K, '--readers', READERS, '--fixed', FIXED,
        '--seed', SEED, '--sort', o.sort, '--pick', o.pick, '--player', o.player, '--terminal', o.terminal, '--decimals', o.decimals,
        '--work', o.work, '--items', o.items].map(String);
      if (ENGINE !== undefined) argv.push('--engine', ENGINE);
      const r = child(argv);
      if (r.status === REFUSED) { refused.add(side); process.stderr.write(r.stderr); continue; }
      if (r.status !== 0) { got.checks[side] = `ERROR ${(r.stderr || String(r.error)).trim().split('\n').slice(-6).join(' | ')}`; failed = true; continue; }
      const line = JSON.parse(r.stdout.trim().split('\n').pop());
      for (const [from, to] of Object.entries(FIELDS)) if (line[from] !== undefined) got[to][side] = line[from];
      wakes[side] = line.wakesPerStep;
    }
    // a sum on decimals is compared with the plain total within 1e-9, relative: its exactness is the tests' (OP-S3)
    const near = (a, b) => { const x = Number(a.slice(2)), y = Number(b.slice(2)); return Math.abs(x - y) <= 1e-9 * Math.max(Math.abs(x), Math.abs(y)); };
    const differ = [];
    for (const [from, to] of Object.entries(FIELDS)) {
      const values = Object.values(got[to]);
      const same = from === 'checksum' && o.decimals ? values.every((x) => near(x, values[0])) : new Set(values).size <= 1;
      if (!same) differ.push(from);
    }
    for (const [a, b] of [['T', 'P'], ['TS', 'PS']]) {
      if (wakes[a] !== undefined && wakes[b] !== undefined && wakes[a] !== wakes[b]) differ.push(`wakesPerStep ${a}/${b}`);
    }
    const ok = !failed && differ.length === 0;
    if (!ok) bad++;
    const label = [`sort ${o.sort}`, `pick ${o.pick}`, `player ${o.player}`, o.terminal !== 'list' ? `terminal ${o.terminal}` : '',
      o.decimals ? 'decimals' : '', o.work !== 'moves' ? o.work : '', o.items !== 'leaves' ? `items ${o.items}` : ''].filter(Boolean).join(', ');
    console.log(JSON.stringify({
      path: 'verify', variant: label, n: N, k: K, readers: READERS, steps: FIXED,
      ok, differ, ...got, wakesPerStep: wakes, refused: sides.filter((s) => refused.has(s)), node: process.version,
    }));
  }
  process.exit(bad === 0 ? 0 : 1);
}

let loadedEngine;
if (SIDE === 'verify') verify();
else if (FW_PATH[SIDE] !== undefined) {
  const own = TERMINAL !== 'list' || WORK === 'churn' || ITEMS === 'nested';
  if (!own) fwBench();
  else if (SIDE === 'js') measure(jsAdapter);
  else if (SIDE === 'W') measure(writesAdapter);
  else if (SIDE === 'source' || SIDE === 'PS' || (SIDE === 'P' && TERMINAL !== 'list')) measure(protoAdapter);
  else { process.stderr.write(`engine-bench: no ${SIDE} for terminal ${TERMINAL}, work ${WORK}, items ${ITEMS}\n`); process.exit(2); }
} else if (SIDE === 'T' || SIDE === 'TS' || SIDE === 'copy') {
  loadedEngine = loadEngine();
  if (SIDE === 'copy') measure(copyAdapter);
  else if (WORK === 'probation') probation();
  else measure(engineAdapter);
} else { process.stderr.write(`engine-bench: unknown side ${SIDE}\n`); process.exit(2); }
