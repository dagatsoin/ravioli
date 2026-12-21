// Computed values compared by content: cost of the comparison and saving downstream (spec/API.md section 5,
// "Compared by content"; `computed(fn, { compare: 'content' })`), against the default (by reference) and against
// MobX `computed.struct` (`comparer.structural`).
//
//   node --expose-gc bench/computed-content-bench.js --crafter <build folder or index.js> [--json out.json]
//        [--pass P] [--part A|B|AB] [--ns 100,2000,50000] [--scene-ns 2000,50000] [--window-ms 50] [--windows 5]
//
// One process = one pass. Run several processes (the shell loop of the report) and aggregate with
// bench/computed-content-agg.js. --pass rotates the order of the variants, so no variant is always first.
//
// Part A, cost of the comparison. A computed returns an array of n elements, rebuilt at every run, and is read by an
// autorun that reads its length; a step writes `tick`, so the computed runs again at every step. Elements: "plain"
// (objects of 3 fields, fresh at every run) or "nodes" (model nodes of a list of the container, compared by identity;
// the array is a copy of the same nodes). Cases: `equal` (same content at every run: the whole walk), `first` (the first
// element differs from the previous run), `last` (the last one differs), `length` (the length differs). Variants:
// crafter default (`ref`), crafter `content`, and for plain arrays MobX default and MobX `struct`. The figure is the
// time of one step (write, run of the computed, reader if woken), in ns; the delta between `content` and `ref` is the
// price of the comparison, minus what the reader's wake-up costs in `ref` when the content is equal.
//
// Part B, the saving downstream, a `visibleEnemies` scene: n enemies (x, y) in a list, `visible` = the enemies whose x
// is below V = n / 50 (a filter on position, rereads every x), read by an autorun that walks the visible ones and by a
// dependent computed (the sum of their x) that a second autorun reads. Steps: `invisible` (an invisible enemy moves:
// the content is equal), `toggle` (one enemy goes in or out of sight: the length changes), `swap` (an enemy in sight
// and one out of sight swap places: same length, one element differs, the walk stops at its place). Figure: ns per step,
// and per step the runs of the computed, of the dependent and of the two autoruns.
// Part C is part B with a heavy display reader (the first autorun serializes the visible enemies to JSON), to see what
// the saving is worth when the readers that are not woken cost something. --part takes any mix: A, B, C, AB, C...
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const CRAFTER_PATH = path.resolve(opt("--crafter", path.join(__dirname, ".build", "index.js")));
const JSON_OUT = opt("--json", undefined);
const PASS = Number(opt("--pass", 1));
const PART = opt("--part", "AB");
const NS = opt("--ns", "100,2000,50000").split(",").map(Number);
const SCENE_NS = opt("--scene-ns", "2000,50000").split(",").map(Number);
const WINDOW_MS = Number(opt("--window-ms", 50));
const WINDOWS = Number(opt("--windows", 5));
// --steps / --variants: restrict part B and C (default all; used to isolate one variant per process)
const STEPS = opt("--steps", "invisible,toggle,swap").split(",");
const VARIANTS = opt("--variants", "ref,content,mobx,mobxStruct").split(",");
const GC = typeof global.gc === "function" ? () => global.gc() : () => {};

const C = require(CRAFTER_PATH);
const mobx = require(path.resolve(opt("--mobx", path.resolve(__dirname, "../../../../node_modules/mobx"))));
const { createContainer, model, list, num } = C;

const now = () => Number(process.hrtime.bigint());
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Times op(s) (s = 0, 1, 2, ...): warm-up, then WINDOWS windows of about WINDOW_MS; returns ns per call
// (median of the windows, min, max) and the number of calls.
function time(op) {
  let s = 0;
  const w0 = now();
  let k = 0;
  while (k < 10 || now() - w0 < 150e6) { op(s++); k++; }
  const per = (now() - w0) / k;
  const calls = Math.max(3, Math.round((WINDOW_MS * 1e6) / per));
  const res = [];
  for (let w = 0; w < WINDOWS; w++) {
    GC();
    const t0 = now();
    for (let i = 0; i < calls; i++) op(s++);
    res.push((now() - t0) / calls);
  }
  return { ns: median(res), min: Math.min(...res), max: Math.max(...res), calls, total: s };
}

const results = { A: {}, B: {}, C: {} };

// ---------------------------------------------------------------------------------------------------------------
// Part A

const PLAIN_STR = Array.from({ length: 16 }, (_, i) => `k${i}`);
function plainArray(n, tick, which) {
  const p = tick & 1;
  const len = which === "length" ? n - p : n;
  const out = new Array(len);
  for (let i = 0; i < len; i++) {
    const bump = (which === "first" && i === 0) || (which === "last" && i === len - 1) ? p : 0;
    out[i] = { a: i + bump, b: i * 2, c: PLAIN_STR[i & 15] };
  }
  return out;
}

function caseA(variant, kind, n, which) {
  if (variant === "mobx" || variant === "mobxStruct") {
    const state = mobx.observable({ tick: 0 }, {}, { deep: false });
    const comp = mobx.computed(() => plainArray(n, state.tick, which), variant === "mobxStruct" ? { equals: mobx.comparer.structural } : undefined);
    let acc = 0, wakes = 0;
    const stop = mobx.autorun(() => { acc += comp.get().length; wakes++; });
    const r = time((s) => mobx.runInAction(() => { state.tick = s + 1; }));
    stop();
    r.wakesPerStep = (wakes - 1) / r.total;
    return r;
  }
  const Node = model("CcNode", { x: num, y: num, z: num });
  const World = model("CcWorld", { tick: num, nodes: list(Node) });
  const input = { tick: 0, nodes: kind === "nodes" ? Array.from({ length: n + 1 }, (_, i) => ({ x: i, y: 0, z: 0 })) : [] };
  const c = createContainer(World, { input });
  const root = c.root;
  let nodes, alt;
  if (kind === "nodes") { const all = root.nodes.toArray(); nodes = all.slice(0, n); alt = all[n]; }
  const build = (tick) => {
    if (kind === "plain") return plainArray(n, tick, which);
    const p = tick & 1;
    const out = nodes.slice();
    if (which === "first" && p) out[0] = alt;
    else if (which === "last" && p) out[n - 1] = alt;
    else if (which === "length" && p) out.pop();
    return out;
  };
  const comp = variant === "content" ? c.computed(() => build(root.tick), { compare: "content" }) : c.computed(() => build(root.tick), { compare: "reference" }); // explicit: the default is content since f17b3c8
  let acc = 0, wakes = 0;
  c.autorun(() => { acc += comp.get().length; wakes++; });
  const r = time((s) => c.transaction((w) => { w.tick = s + 1; }));
  r.wakesPerStep = (wakes - 1) / r.total;
  return r;
}

function partA() {
  for (const kind of ["plain", "nodes"]) {
    for (const n of NS) {
      for (const which of ["equal", "first", "last", "length"]) {
        const variants = kind === "plain" ? ["ref", "content", "mobx", "mobxStruct"] : ["ref", "content"];
        const rot = (PASS - 1) % variants.length;
        for (let i = 0; i < variants.length; i++) {
          const v = variants[(i + rot) % variants.length];
          const key = `${kind} n=${n} ${which} ${v}`;
          results.A[key] = caseA(v, kind, n, which);
          console.log(key, results.A[key].ns.toFixed(0), "ns", `wakes/step ${results.A[key].wakesPerStep.toFixed(2)}`);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Part B

// Part C is part B with a heavy display reader: the first autorun serializes the visible enemies (a render stand-in).
const heavyRead = (list) => JSON.stringify(list.map((e) => ({ x: e.x, y: e.y }))).length;

function sceneCrafter(variant, n, step, heavy) {
  const V = Math.floor(n / 50);
  const Enemy = model("CcEnemy", { x: num, y: num });
  const World = model("CcScene", { hero: num, enemies: list(Enemy) });
  const c = createContainer(World, { input: { hero: 0, enemies: Array.from({ length: n }, (_, i) => ({ x: i, y: 0 })) } });
  const root = c.root;
  const cnt = { visible: 0, dep: 0, readerA: 0, readerB: 0 };
  const opts = variant === "content" ? { compare: "content" } : { compare: "reference" };
  const visible = c.computed(() => { cnt.visible++; const h = root.hero; return root.enemies.toArray().filter((e) => Math.abs(e.x - h) < V); }, opts);
  const dep = c.computed(() => { cnt.dep++; let a = 0; for (const e of visible.get()) a += e.x; return a; });
  let acc = 0;
  c.autorun(() => { cnt.readerA++; if (heavy) acc += heavyRead(visible.get()); else for (const e of visible.get()) acc += e.y; });
  c.autorun(() => { cnt.readerB++; acc += dep.get(); });
  const enemies = root.enemies.toArray();
  const ops = {
    invisible: (s) => c.transaction(() => { enemies[V + (s % (n - V))].x = n + s; }),
    toggle: (s) => c.transaction(() => { const j = s % V; enemies[j].x = ((s / V) | 0) % 2 === 0 ? n + j : j; }),
    swap: (s) => c.transaction(() => { const i = s % V; const a = enemies[i], b = enemies[V + i]; const t = a.x; a.x = b.x; b.x = t; }),
  };
  return { op: ops[step], cnt };
}

function sceneMobx(variant, n, step, heavy) {
  const V = Math.floor(n / 50);
  const state = mobx.observable({ hero: 0, enemies: Array.from({ length: n }, (_, i) => ({ x: i, y: 0 })) });
  const cnt = { visible: 0, dep: 0, readerA: 0, readerB: 0 };
  const visible = mobx.computed(() => { cnt.visible++; const h = state.hero; return state.enemies.filter((e) => Math.abs(e.x - h) < V); },
    variant === "mobxStruct" ? { equals: mobx.comparer.structural } : undefined);
  const dep = mobx.computed(() => { cnt.dep++; let a = 0; for (const e of visible.get()) a += e.x; return a; });
  let acc = 0;
  mobx.autorun(() => { cnt.readerA++; if (heavy) acc += heavyRead(visible.get()); else for (const e of visible.get()) acc += e.y; });
  mobx.autorun(() => { cnt.readerB++; acc += dep.get(); });
  const enemies = state.enemies.slice();
  const ops = {
    invisible: (s) => mobx.runInAction(() => { enemies[V + (s % (n - V))].x = n + s; }),
    toggle: (s) => mobx.runInAction(() => { const j = s % V; enemies[j].x = ((s / V) | 0) % 2 === 0 ? n + j : j; }),
    swap: (s) => mobx.runInAction(() => { const i = s % V; const a = enemies[i], b = enemies[V + i]; const t = a.x; a.x = b.x; b.x = t; }),
  };
  return { op: ops[step], cnt };
}

function partB(heavy) {
  const out = heavy ? results.C : results.B;
  for (const n of SCENE_NS) {
    for (const step of STEPS) {
      const variants = VARIANTS;
      const rot = (PASS - 1) % variants.length;
      for (let i = 0; i < variants.length; i++) {
        const v = variants[(i + rot) % variants.length];
        const { op, cnt } = v.startsWith("mobx") ? sceneMobx(v, n, step, heavy) : sceneCrafter(v, n, step, heavy);
        let calls = 0;
        const counted = (s) => { op(s); calls++; };
        const r = time(counted);
        r.runsPerStep = { visible: cnt.visible / calls, dep: cnt.dep / calls, readerA: cnt.readerA / calls, readerB: cnt.readerB / calls };
        const key = `scene n=${n} ${step} ${v}`;
        out[key] = r;
        console.log(key, (r.ns / 1000).toFixed(1), "us", JSON.stringify(r.runsPerStep));
      }
    }
  }
}

if (PART.includes("A")) partA();
if (PART.includes("B")) partB(false);
if (PART.includes("C")) partB(true);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ node: process.version, crafter: CRAFTER_PATH, pass: PASS, results }, null, 1));
