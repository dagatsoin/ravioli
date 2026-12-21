// observable() against MobX, and against the same model declared by a schema (open-shape lot c2f15bd).
//
//   node --expose-gc bench/observable-bench.js --crafter <build folder> --variant mobx|observable|declared
//        --nodes 2000 --readers 0|1 [--reps 7] [--drop 2] [--ops 3000] [--json file] [--only "a,b"]
//
// One variant, one n, one reader mode per process (the JIT profile of one library cannot change another's).
// A "world" of n objects { id, name, n, v: null, tags: [], m: Map } is rebuilt for each rep; the first --drop reps
// are warm-up and dropped, the figure is the median of the others, in ns per operation.
// Readers = 1: one autorun / reaction per object that reads n, v, extra (absent until it is added), tags.length,
// m.get("k0") and keys(o).length (declared: n, v, tags.length, m.get("k0")), so every write below wakes one reader.
// Every write is one update (MobX: one action; declared: one container.step).
//
// Cases:
//   create                 n objects created one by one from a plain object (observable(): each is a step of its own;
//                          MobX: observable(plain); declared: a step that pushes c.create(Obj, plain)). Never with readers.
//   read field             o.n over the n objects
//   write field            o.n = x in an update
//   push / pop             o.tags.push(x) then o.tags.pop() in two updates (figure = per update)
//   map set                o.m.set("k0", x) in an update (the key exists)
//   pending first write    o.v = x on a field created as null, the first time on each object (type fixed). Not declared.
//   add key                o.extra = x, a key that is not in the layout, the first time on each object. Not declared.
//   read added key         o.extra over the n objects. Not declared.
//   keys(obj)              keys(o).length over the n objects. Not declared.
//   remove key             remove(o, "extra") in an update. Not declared.
const path = require("path");
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const VARIANT = opt("--variant", "observable");
const N = Number(opt("--nodes", 2000));
const READERS = Number(opt("--readers", 0));
const REPS = Number(opt("--reps", 7));
const DROP = Number(opt("--drop", 2));
const OPS = Number(opt("--ops", 3000));
const SUB = Number(opt("--sub", 0)); // 1: one batch subscriber on the container (observable and declared only); 0 = none = the "count" mode of emit
const JSON_OUT = opt("--json", undefined);
const ONLY = opt("--only", undefined) ? opt("--only").split(",").map((s) => s.trim()) : undefined;
const CRAFTER = path.resolve(opt("--crafter", path.join(__dirname, ".build", "index.js")));
const GC = typeof global.gc === "function" ? () => global.gc() : () => {};
const now = () => Number(process.hrtime.bigint());
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const wants = (name) => !ONLY || ONLY.includes(name);
let sink = 0;
const plain = (i) => ({ id: i, name: `n${i}`, n: i, v: null, tags: [], m: new Map() });
const plainDeclared = (i) => ({ id: i, name: `n${i}`, n: i, v: 0, tags: [], m: {} });

// ---- adapters: each returns { create(n), objs, step(fn), autorun(fn), keys, remove, dispose }
function mobxAdapter() {
  const M = require("mobx");
  M.configure({ enforceActions: "never" });
  return {
    pending: true,
    build(n) {
      const objs = new Array(n);
      for (let i = 0; i < n; i++) objs[i] = M.observable(plain(i));
      return { objs };
    },
    create(n) { const out = new Array(n); for (let i = 0; i < n; i++) out[i] = M.observable(plain(i)); return out; },
    act: (fn) => M.action(fn),
    autorun: (fn) => M.autorun(fn),
    keys: (o) => M.keys(o),
    remove: (o, k) => M.remove(o, k),
    tags: (o) => o.tags, map: (o) => o.m,
  };
}
function observableAdapter() {
  const C = require(CRAFTER);
  C.resetShared({});
  return {
    pending: true,
    build(n) {
      const cont = C.resetShared({});
      if (SUB) cont.subscribe((b) => { sink += b.patches.length; });
      const objs = new Array(n);
      C.update(() => { for (let i = 0; i < n; i++) objs[i] = C.observable(plain(i)); })();
      return { objs };
    },
    create(n) { C.resetShared({}); const out = new Array(n); for (let i = 0; i < n; i++) out[i] = C.observable(plain(i)); return out; },
    act: (fn) => C.update(fn),
    autorun: (fn) => C.autorun(fn),
    keys: (o) => C.keys(o),
    remove: (o, k) => C.remove(o, k),
  };
}
function declaredAdapter() {
  const C = require(CRAFTER);
  const { createContainer, model, list, map, num, str } = C;
  const Obj = model("Obj", { id: num, name: str, n: num, v: num, tags: list(num), m: map(num) });
  const Root = model("Root", { items: list(Obj) });
  let c = null;
  return {
    pending: false,
    build(n) {
      c = createContainer(Root, { input: { items: Array.from({ length: n }, (_, i) => plainDeclared(i)) } });
      if (SUB) c.subscribe((b) => { sink += b.patches.length; });
      return { objs: c.root.items.toArray() };
    },
    create(n) {
      c = createContainer(Root, { input: { items: [] } });
      for (let i = 0; i < n; i++) c.step((r) => { r.items.push(c.create(Obj, plainDeclared(i))); });
      return c.root.items.toArray();
    },
    act: (fn) => (...a) => c.step(() => fn(...a)),
    autorun: (fn) => c.autorun(fn),
  };
}

const A = VARIANT === "mobx" ? mobxAdapter() : VARIANT === "observable" ? observableAdapter() : declaredAdapter();
const OPEN = A.pending;

function timed(ops, fn) { // ns per op over `ops` calls fn(s)
  GC();
  const t = now();
  for (let s = 0; s < ops; s++) fn(s);
  return (now() - t) / ops;
}

function oneRep(results, keep) {
  const put = (name, v) => { if (keep) (results[name] ||= []).push(v); };
  if (wants("create")) {
    GC();
    const t = now();
    A.create(N);
    put("create", (now() - t) / N);
  }
  const { objs } = A.build(N);
  const stops = [];
  if (READERS) {
    for (let i = 0; i < N; i++) {
      const o = objs[i];
      if (OPEN) stops.push(A.autorun(() => { sink += o.n + (o.v | 0) + (o.extra | 0) + o.tags.length + (o.m.get("k0") | 0) + A.keys(o).length; }));
      else stops.push(A.autorun(() => { sink += o.n + o.v + o.tags.length + (o.m.get("k0") | 0); }));
    }
  }
  const reads = Math.max(1, Math.ceil(OPS / N)); // passes over the n objects, at least OPS reads
  const sweep = (fn) => { let a = 0; for (let p = 0; p < reads; p++) for (let i = 0; i < N; i++) a += fn(objs[i]); sink += a; return reads * N; };
  const loop = (name, fn) => { // warm-up then measure of a loop that runs fn over all objects, ns per call
    if (!wants(name)) return;
    sweep(fn);
    GC();
    const t = now();
    const calls = sweep(fn);
    put(name, (now() - t) / calls);
  };
  const op = (name, fn) => { // OPS warm-up ops then OPS measured ops
    if (!wants(name)) return;
    for (let s = 0; s < OPS; s++) fn(s);
    put(name, timed(OPS, (s) => fn(s + OPS)));
  };
  loop("read field", (o) => o.n);
  const wf = A.act((o, v) => { o.n = v; });
  op("write field", (s) => wf(objs[s % N], s + 1e6));
  // push / pop and map set: type fixed on every object first (pending list and map), so the figure is the steady one
  const prep = A.act((o) => { o.tags.push(0); o.tags.pop(); o.m.set("k0", 0); });
  for (let i = 0; i < N; i++) prep(objs[i]);
  const pp = A.act((o, push) => { if (push) o.tags.push(1); else o.tags.pop(); });
  op("push / pop", (s) => pp(objs[(s >> 1) % N], (s & 1) === 0));
  const ms = A.act((o, v) => { o.m.set("k0", v); });
  op("map set", (s) => ms(objs[s % N], s + 1));
  if (OPEN) {
    if (wants("pending first write")) {
      const pw = A.act((o, v) => { o.v = v; });
      GC();
      const t = now();
      for (let i = 0; i < N; i++) pw(objs[i], i + 1);
      put("pending first write", (now() - t) / N);
    } else { const pw = A.act((o, v) => { o.v = v; }); for (let i = 0; i < N; i++) pw(objs[i], i + 1); }
    const ak = A.act((o, v) => { o.extra = v; });
    if (wants("add key")) {
      GC();
      const t = now();
      for (let i = 0; i < N; i++) ak(objs[i], i + 1);
      put("add key", (now() - t) / N);
    } else for (let i = 0; i < N; i++) ak(objs[i], i + 1);
    loop("read added key", (o) => o.extra);
    if (wants("add + remove key, same step")) { // net nothing: with no subscriber the step still goes through emit (count mode)
      const churn = A.act((o, v) => { o.tmp = v; A.remove(o, "tmp"); });
      op("add + remove key, same step", (s) => churn(objs[s % N], s + 1));
    }
    if (wants("add key then remove, two steps")) { // a step that adds a key and a step that removes it (per step)
      const ad = A.act((o, v) => { o.tmp2 = v; });
      const rm = A.act((o) => { A.remove(o, "tmp2"); });
      op("add key then remove, two steps", (s) => ((s & 1) === 0 ? ad(objs[(s >> 1) % N], s + 1) : rm(objs[(s >> 1) % N])));
    }
    loop("keys(obj)", (o) => A.keys(o).length);
    if (wants("remove key")) {
      const rk = A.act((o) => { A.remove(o, "extra"); });
      GC();
      const t = now();
      for (let i = 0; i < N; i++) rk(objs[i]);
      put("remove key", (now() - t) / N);
    }
  }
  for (const s of stops) s();
}

const raw = {};
for (let r = 0; r < REPS + DROP; r++) oneRep(raw, r >= DROP);
const cases = {};
for (const [k, v] of Object.entries(raw)) cases[k] = { ns: median(v), min: Math.min(...v), max: Math.max(...v), reps: v };
const out = { variant: VARIANT, nodes: N, readers: READERS, sub: SUB, node: process.version, reps: REPS, drop: DROP, ops: OPS, sink: sink > 0, cases };
if (JSON_OUT) require("fs").writeFileSync(JSON_OUT, JSON.stringify(out));
console.log(`${VARIANT} n=${N} readers=${READERS}`);
for (const [k, v] of Object.entries(cases)) console.log(`  ${k.padEnd(22)} ${v.ns.toFixed(0).padStart(8)} ns  [${v.min.toFixed(0)}..${v.max.toFixed(0)}]`);
