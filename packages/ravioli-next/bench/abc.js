// Cases B (steps with a transformation) and C (jumps) of A2-G5, written here because packages/ravioli-next/bench/gate.js
// holds case A only (the R5 gate scripts were never committed). A small stand-in, same API on both builds (alpha.1, alpha.2):
//   node abc.js --pkg <build folder of ravioli-next> --nodes 2000 --json out.json [--steps 200] [--warm 20] [--windows 5]
// Model: counter, note, items = list of nodes/4 items { id, name, done }. Representation (B): count + the list mirrored with $id.
// Figures: us per step (or per jump), median of the windows, written as ms in the json (the unit of gate-agg: results in ms).
// --only: many case names hold commas. A SINGLE name is passed as "<case>|" (a list with a "|" is split on "|" only). The bench
// fails when --only matches no case.
//
// Time travel, lot 1 (TT-LOT1-GOFF 3.2, B2):
//   --history <true|N>  every instance is created with `history`; without the flag no option is given
//   --only "name|name"  as gate.js has it (split on "|" when there is one, otherwise on ","); creations always run
//   --bytes             the figure is bytes allocated per step or jump (run node with --expose-gc); creations go to `creationMs`
//   --slots             no timing: per case, `slots` (patches per call) and `stepsPerOp` (move of stepId per call), over 20 calls
// Each step case checks, once after its warm-up, the status of `lastProposal`: the bench fails when it is not the expected one.
//
// TT-LOT1-SITTING1-RULING 5.1:
//   --jump-warm N       warm-up of each jump case, in jumps (default 3)
//   --jump-x K          multiplies the repetitions of the jump cases (default 1)
//   With --bytes the JSON also holds `windows` (per case, the figure of each kept window, in order) and `young` (per case, the
//   median over the kept windows of the bytes allocated in the young generation per operation). Neither feeds a verdict.
//
// Time travel, lot 2 (TIME-TRAVEL.md "The bench commit of lot 2", TIME-TRAVEL-VIEWS.md TV24; bench/README.md):
//   cases "C <label>: restore, nothing differs"  run after all the others, each on its own instance
//   cases "B <label>: push alone", "B <label>: pop alone"  run last, on one instance of its own per label
//   case "C <label>: restore, one leaf differs"  its counter no longer restarts at each window (it wrote the values held)
//   --epoch 1           one landing after the creation of each rig and before its warm-up (a `restore` of its own state with the
//                       history off, a `fork()` with it on); fails when `hero.epoch` is not 1 then, or the build has no `fork()`
//   --view              G2-view-3 alone: the case "restore, one leaf differs", history off, with one view of the list, timed
//                       around `restore` alone (times only: no --history, --bytes, --slots); no other case runs
const path = require("path");
const fs = require("fs");
const v8 = require("v8");
const args = process.argv.slice(2);
const opt = (n, f) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : f; };
const PKG = path.resolve(opt("--pkg"));
const NODES = Number(opt("--nodes", 2000));
const STEPS = Number(opt("--steps", 200));
const WARM = Number(opt("--warm", 20));
const WINDOWS = Number(opt("--windows", 5));
const JUMP_WARM = Number(opt("--jump-warm", 3));
const JUMP_X = Number(opt("--jump-x", 1));
const JSON_OUT = opt("--json");
const ONLY = opt("--only", undefined) ? opt("--only").split(opt("--only").includes("|") ? "|" : ",") : undefined;
const HISTORY_ARG = opt("--history", undefined);
const HISTORY = HISTORY_ARG === undefined ? undefined : HISTORY_ARG === "true" ? true : Number(HISTORY_ARG);
const BYTES = args.includes("--bytes");
const SLOTS = args.includes("--slots");
if (BYTES && typeof global.gc !== "function") throw new Error("--bytes needs node --expose-gc");
const VIEW = args.includes("--view");
const EPOCH = args.includes("--epoch");
if (EPOCH && opt("--epoch") !== "1") throw new Error("--epoch 1");
if (VIEW && (HISTORY !== undefined || BYTES || SLOTS)) throw new Error("--view times one case with the history off: no --history, --bytes, --slots");
const MAX_WINDOW_BYTES = 96 * 1048576;
const SLOT_CALLS = 20;
const R = require(PKG);
const C = require(require.resolve("@warfog/crafter", { paths: [PKG] }));
const { model, list, num, str, bool, getSnapshot } = C;
const Item = model("Item", { id: num, name: str, done: bool });
const Root = model("Root", { counter: num, note: str, items: list(Item) });
const N = Math.max(2, Math.floor(NODES / 4));
const M = Math.min(100, N);
const input = () => ({ counter: 0, note: "", items: Array.from({ length: N }, (_, id) => ({ id, name: "n" + id, done: false })) });
const show = ({ data }) => ({ count: data.counter, items: data.items.toArray().map((t) => ({ $id: "i" + t.id, name: t.name, done: t.done })) });
const now = () => Number(process.hrtime.bigint()) / 1e6;
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const results = {};
const creations = {};
const stepsUsed = {};
const gcTainted = {}; // per case, the bytes windows run again because a GC ran inside them
const windows = {}; // per case, the bytes figure of each kept window
const young = {}; // per case, the median of the young-generation bytes per operation; no verdict reads it
const youngUsed = () => v8.getHeapSpaceStatistics()
  .reduce((sum, s) => (s.space_name === "new_space" || s.space_name === "new_large_object_space" ? sum + s.space_used_size : sum), 0);
if (BYTES && typeof v8.GCProfiler !== "function") throw new Error("--bytes needs v8.GCProfiler (node 18.15 or later)");
// cases that --only selected (the two creations always run)
let ran = ONLY && ["B creation, no transformation", "B creation, with transformation"].some((n) => ONLY.includes(n)) ? 1 : 0;
// the creation of an instance, with the history of the flag, and the check that the arm is the one asked for
function create(f, options) {
  const given = HISTORY === undefined ? options : { ...options, history: HISTORY };
  const hero = given === undefined ? f.create(input()) : f.create(input(), given);
  if ((HISTORY !== undefined) !== (hero.history !== undefined)) throw new Error("history arm mismatch");
  return hero;
}
const shownWith = (f, withRep) => (withRep ? f.setRepresentation(show) : f);
function make(withRep) {
  const f = R.createContainer(Root)
    .addAcceptor("counter", { mutator: (d, n) => { d.counter = n; } })
    .addAcceptor("same", { mutator: (d) => { d.counter = d.counter; } })
    .addAcceptor("note", { mutator: (d, n) => { d.note = n; } })
    .addAcceptor("one", { mutator: (d, n) => { d.items.at(n % M).name = "x" + n; } })
    .addAcceptor("few", { mutator: (d, n) => { for (let i = 0; i < 10; i++) d.items.at(i).name = "y" + n; } })
    .addAcceptor("toggle", { mutator: (d, n) => { const t = d.items.at(n % M); t.done = !t.done; } })
    .addAcceptor("pushpop", { mutator: (d, n) => { if (n % 2) d.items.pop(); else d.items.push({ id: 1e6 + n, name: "new", done: false }); } })
    .addAcceptor("refused", { condition: () => false, mutator: (d, n) => { d.counter = n; } })
    .addAcceptor("all", { mutator: (d, n) => { const l = d.items; for (let i = 0; i < l.length; i++) l.at(i).name = "a" + n; } })
    .addAcceptor("reverse", { mutator: (d) => { d.items.reverse(); } })
    .addActions({
      counter: (n) => [{ type: "counter", payload: n }],
      same: (n) => [{ type: "same", payload: n }],
      note: (n) => [{ type: "note", payload: "z" + n }],
      one: (n) => [{ type: "one", payload: n }],
      few: (n) => [{ type: "few", payload: n }],
      toggle: (n) => [{ type: "toggle", payload: n }],
      pushpop: (n) => [{ type: "pushpop", payload: n }],
      refused: (n) => [{ type: "refused", payload: n }],
      all: (n) => [{ type: "all", payload: n }],
      reverse: (n) => [{ type: "reverse", payload: n }],
    })
    .addStepReaction({ do: () => {} });
  return create(shownWith(f, withRep));
}
const counterOnly = () => R.createContainer(Root)
  .addAcceptor("counter", { mutator: (d, n) => { d.counter = n; } });
// three steps per call: counter = 3(n+1), then the reaction goes on while the value is not 2 modulo 3
function makeChain3(withRep) {
  const f = counterOnly()
    .addActions({
      go: (n) => [{ type: "counter", payload: 3 * (n + 1) }],
      next: (v) => [{ type: "counter", payload: v }],
    })
    .addStepReaction({ do: ({ data, actions }) => { if (data.counter % 3 !== 2) actions.next(data.counter + 1); } });
  return create(shownWith(f, withRep));
}
function makeAwaited(withRep) {
  const f = counterOnly()
    .addActions({ go: (n) => [{ type: "counter", payload: n + 1 }] })
    .addStepReaction({ awaited: true, runOnInit: false, do: () => Promise.resolve() });
  return create(shownWith(f, withRep));
}
function makeUndone(withRep) {
  const failure = new Error("save failed");
  const f = counterOnly()
    .addActions({ go: (n) => [{ type: "counter", payload: n + 1 }] })
    .addStepReaction({ awaited: true, runOnInit: false, do: () => Promise.reject(failure) });
  return create(shownWith(f, withRep), { journal: () => {}, onError: () => {} });
}
const selected = (name) => !ONLY || ONLY.includes(name);
function expectStatus(name, hero, status) {
  const got = hero.lastProposal && hero.lastProposal.status;
  if (got !== status) throw new Error(`case "${name}": the last proposal is ${got}, expected ${status}`);
}
// --bytes, one window: `run(n)` runs n operations. A window whose difference is negative or above 96 MB, or inside which a GC ran
// (v8.GCProfiler), is thrown away and run again with half the operations, down to one.
function startProfiler() {
  const profiler = new v8.GCProfiler();
  profiler.start(); // after the forced gc: only what runs inside the window is counted
  return profiler;
}
// true when the window is kept; a GC inside it is counted in `gcTainted`
function kept(name, profiler, delta, n) {
  const tainted = profiler.stop().statistics.length > 0;
  if (tainted) gcTainted[name] = (gcTainted[name] || 0) + 1;
  if (!tainted && delta >= 0 && delta <= MAX_WINDOW_BYTES) return true;
  if (n === 1) throw new Error(`case "${name}": a window of one operation gives ${delta} bytes${tainted ? " with a GC inside" : ""}, no figure`);
  return false;
}
async function bytesWindow(name, run, count) {
  let n = count;
  for (;;) {
    global.gc();
    const profiler = startProfiler();
    const y0 = youngUsed();
    const h0 = process.memoryUsage().heapUsed;
    await run(n);
    const delta = process.memoryUsage().heapUsed - h0;
    const y1 = youngUsed();
    if (kept(name, profiler, delta, n)) return { bytes: delta / n, n, young: (y1 - y0) / n };
    n = Math.floor(n / 2);
  }
}
// The same for a jump, which is synchronous: no promise inside the window.
function bytesWindowSync(name, run, count) {
  let n = count;
  for (;;) {
    global.gc();
    const profiler = startProfiler();
    const y0 = youngUsed();
    const h0 = process.memoryUsage().heapUsed;
    run(n);
    const delta = process.memoryUsage().heapUsed - h0;
    const y1 = youngUsed();
    if (kept(name, profiler, delta, n)) return { bytes: delta / n, n, young: (y1 - y0) / n };
    n = Math.floor(n / 2);
  }
}
function sayBytes(name, ws, used, ys) {
  results[name] = med(ws);
  windows[name] = ws;
  young[name] = med(ys);
  stepsUsed[name] = Math.min(...used); // the smallest of the windows
  console.log(name, results[name].toFixed(0), "B", `(${stepsUsed[name]} per window)`);
}
function saySlots(name, patches, moved) {
  results[name] = { slots: patches / SLOT_CALLS, stepsPerOp: moved / SLOT_CALLS };
  console.log(name, "slots", results[name].slots, "stepsPerOp", results[name].stepsPerOp);
}
async function step(name, hero, act, steps = STEPS, status = "stepped") {
  if (!selected(name)) return;
  ran++;
  for (let i = 0; i < WARM; i++) await hero.actions[act](i);
  expectStatus(name, hero, status);
  if (SLOTS) {
    let patches = 0;
    const off = hero.container.subscribe((b) => { patches += b.patches.length; });
    const before = hero.stepId;
    for (let i = 0; i < SLOT_CALLS; i++) await hero.actions[act](WARM + i);
    off();
    saySlots(name, patches, hero.stepId - before);
    return;
  }
  const ws = [];
  if (BYTES) {
    const used = [], ys = [];
    let next = WARM;
    const run = async (n) => { for (const end = next + n; next < end; next++) await hero.actions[act](next); };
    for (let w = 0; w < WINDOWS; w++) {
      const r = await bytesWindow(name, run, steps);
      ws.push(r.bytes);
      used.push(r.n);
      ys.push(r.young);
    }
    sayBytes(name, ws, used, ys);
    return;
  }
  for (let w = 0; w < WINDOWS; w++) {
    if (global.gc) global.gc();
    const t = now();
    for (let i = 0; i < steps; i++) await hero.actions[act](WARM + i + w * steps);
    ws.push((now() - t) / steps);
  }
  results[name] = med(ws);
  console.log(name, (results[name] * 1000).toFixed(1), "us");
}
function jump(name, hero, fn, reps) {
  if (!selected(name)) return;
  ran++;
  for (let i = 0; i < JUMP_WARM; i++) fn(i);
  if (SLOTS) {
    let patches = 0;
    const off = hero.container.subscribe((b) => { patches += b.patches.length; });
    const before = hero.stepId;
    for (let i = 0; i < SLOT_CALLS; i++) fn(i);
    off();
    saySlots(name, patches, hero.stepId - before);
    return;
  }
  const ws = [];
  if (BYTES) {
    const used = [], ys = [];
    const run = (n) => { for (let i = 0; i < n; i++) fn(i); };
    for (let w = 0; w < WINDOWS; w++) {
      const r = bytesWindowSync(name, run, reps);
      ws.push(r.bytes);
      used.push(r.n);
      ys.push(r.young);
    }
    sayBytes(name, ws, used, ys);
    return;
  }
  for (let w = 0; w < WINDOWS; w++) {
    if (global.gc) global.gc();
    const t = now();
    for (let i = 0; i < reps; i++) fn(i);
    ws.push((now() - t) / reps);
  }
  results[name] = med(ws);
  console.log(name, (results[name] * 1000).toFixed(1), "us");
}
// lot 2, M-fork-3: the two halves of "push / pop" read one kind at a time, through the same acceptor (an even argument pushes, an
// odd one pops). "push": the pushes are measured, the pops come after the second heap read (after the clock). "pop": the pushes
// come before the forced collection of the window, the pops are measured. The list has its first length after each window.
async function alone(name, hero, kind) {
  if (!selected(name)) return;
  ran++;
  const first = hero.model.items.length;
  let k = 0; // every push writes an id of its own
  const push = () => hero.actions.pushpop(2 * k++);
  const pop = () => hero.actions.pushpop(1);
  const before = kind === "pop" ? push : undefined;
  const measured = kind === "push" ? push : pop;
  const after = kind === "push" ? pop : undefined;
  const many = async (act, n) => { if (act) for (let i = 0; i < n; i++) await act(); };
  const sameLength = () => {
    const got = hero.model.items.length;
    if (got !== first) throw new Error(`case "${name}": the list holds ${got} items after a window, ${first} expected`);
  };
  for (let i = 0; i < WARM; i += 2) { await push(); await pop(); }
  expectStatus(name, hero, "stepped");
  if (SLOTS) {
    await many(before, SLOT_CALLS);
    let patches = 0;
    const off = hero.container.subscribe((b) => { patches += b.patches.length; });
    const from = hero.stepId;
    await many(measured, SLOT_CALLS);
    off();
    const moved = hero.stepId - from;
    await many(after, SLOT_CALLS);
    sameLength();
    saySlots(name, patches, moved);
    return;
  }
  const ws = [];
  if (BYTES) {
    const used = [], ys = [];
    for (let w = 0; w < WINDOWS; w++) {
      // as `bytesWindow`: a window thrown away is run again with half the operations, with pushes or pops of its own
      for (let n = STEPS; ; n = Math.floor(n / 2)) {
        await many(before, n);
        global.gc();
        const profiler = startProfiler();
        const y0 = youngUsed();
        const h0 = process.memoryUsage().heapUsed;
        await many(measured, n);
        const delta = process.memoryUsage().heapUsed - h0;
        const y1 = youngUsed();
        const ok = kept(name, profiler, delta, n);
        await many(after, n);
        sameLength();
        if (!ok) continue;
        ws.push(delta / n);
        used.push(n);
        ys.push((y1 - y0) / n);
        break;
      }
    }
    sayBytes(name, ws, used, ys);
    return;
  }
  for (let w = 0; w < WINDOWS; w++) {
    await many(before, STEPS);
    if (global.gc) global.gc();
    const t = now();
    await many(measured, STEPS);
    ws.push((now() - t) / STEPS);
    await many(after, STEPS);
    sameLength();
  }
  results[name] = med(ws);
  console.log(name, (results[name] * 1000).toFixed(1), "us");
}
// --epoch 1: one landing on the rig's own state and step number, before its warm-up (outside the timed creations)
async function landed(hero) {
  if (!EPOCH) return hero;
  if (typeof hero.fork !== "function") throw new Error("--epoch 1 needs a build with fork() (lot 2): this build has none");
  await new Promise(setImmediate); // the chain of the creation (chain3) is over
  if (hero.history !== undefined) hero.fork();
  else hero.restore({ data: hero.container.getHydration().state, controlStates: [], outcome: { step: hero.stepId } });
  await new Promise(setImmediate);
  if (hero.epoch !== 1) throw new Error(`--epoch 1: hero.epoch is ${hero.epoch} after the landing`);
  return hero;
}
// G2-view-3: one leaf differs, with a view; only `restore` is inside the clock, the data is built outside it
async function restoreWithView() {
  const name = "restore, one leaf differs";
  if (!selected(name)) return;
  ran++;
  const entry = path.join(PKG, "views.js");
  if (!fs.existsSync(entry)) throw new Error(`--view needs the views entry in the build: ${entry} is missing`);
  const { view } = require(entry);
  const hero = await landed(create(counterOnly()
    .addActions({ go: (n) => [{ type: "counter", payload: n }] })
    .addStepReaction({ do: () => {} })
    .setRepresentation(({ data }) => ({ rows: view(data.items).where((t) => t.id % 4 !== 3).map((t) => ({ key: t.id, name: t.name })).orderBy("key") }))));
  if (!(hero.representation.rows.length > 0)) throw new Error("--view: the view shows no row");
  let n = 0; // never restarts: the value written is never the one held
  const changed = () => { const s = getSnapshot(hero.model); s.items[n % 50].name = "d" + n; n++; return s; };
  for (let i = 0; i < JUMP_WARM; i++) hero.restore({ data: changed(), controlStates: [] });
  let patches = 0;
  const off = hero.container.subscribe((b) => { patches += b.patches.length; });
  hero.restore({ data: changed(), controlStates: [] });
  off();
  if (patches !== 1) throw new Error(`case "${name}": ${patches} patches, 1 expected`);
  const reps = (NODES > 10000 ? 20 : 100) * JUMP_X;
  const ws = [];
  for (let w = 0; w < WINDOWS; w++) {
    if (global.gc) global.gc();
    let sum = 0;
    for (let i = 0; i < reps; i++) {
      const data = changed();
      const t = now();
      hero.restore({ data, controlStates: [] });
      sum += now() - t;
    }
    ws.push(sum / reps);
  }
  results[name] = med(ws);
  console.log(name, (results[name] * 1000).toFixed(1), "us");
}
function finish() {
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify({
      pkg: PKG, node: process.version, nodes: NODES, steps: STEPS,
      history: HISTORY === undefined ? null : HISTORY, bytes: BYTES, slots: SLOTS,
      epoch: EPOCH ? 1 : undefined, view: VIEW || undefined,
      stepsUsed: BYTES ? stepsUsed : undefined, gcTainted: BYTES ? gcTainted : undefined, creationMs: BYTES || SLOTS ? creations : undefined, results,
      windows: BYTES ? windows : undefined, young: BYTES ? young : undefined,
    }, null, 2));
  }
  if (ONLY && ran === 0) {
    process.stderr.write(`--only matches no case: ${JSON.stringify(ONLY)} (a single name is passed as "<case>|")\n`);
    process.exitCode = 1;
  }
}
(async () => {
  console.info = () => {}; console.warn = () => {}; console.error = () => {};
  if (VIEW) {
    ran = 0;
    await restoreWithView();
    return finish();
  }
  const creation = BYTES || SLOTS ? creations : results;
  let t = now();
  const plain = make(false);
  creation["B creation, no transformation"] = now() - t;
  t = now();
  const shown = make(true);
  creation["B creation, with transformation"] = now() - t;
  await landed(plain);
  await landed(shown);
  for (const [label, hero, withRep] of [["no transformation", plain, false], ["with transformation", shown, true]]) {
    await step(`B ${label}: noop (root field written with its own value)`, hero, "same", STEPS * 5, "unchanged");
    await step(`B ${label}: root field`, hero, "counter", STEPS * 5);
    await step(`B ${label}: note (field not shown)`, hero, "note", STEPS);
    await step(`B ${label}: one field of one item`, hero, "one", STEPS);
    await step(`B ${label}: few (10 items)`, hero, "few", STEPS);
    await step(`B ${label}: toggle`, hero, "toggle", STEPS);
    await step(`B ${label}: push / pop`, hero, "pushpop", STEPS);
    await step(`B ${label}: refused`, hero, "refused", STEPS, "rejected");
    await step(`B ${label}: all`, hero, "all", STEPS);
    await step(`B ${label}: reverse`, hero, "reverse", STEPS);
    for (const [kind, factory, status] of [["chain3", makeChain3, "stepped"], ["awaited", makeAwaited, "stepped"], ["undone", makeUndone, "undone"]]) {
      const name = `B ${label}: ${kind}`;
      if (selected(name)) await step(name, await landed(factory(withRep)), "go", STEPS, status);
    }
  }
  const reps = (NODES > 10000 ? 20 : 100) * JUMP_X;
  for (const [label, withRep] of [["no transformation", false], ["with transformation", true]]) {
    const hero = await landed(make(withRep));
    const snap = () => getSnapshot(hero.model);
    jump(`C ${label}: restore to the same state (snapshot)`, hero, () => hero.restore({ data: snap(), controlStates: [] }), reps);
    // one counter that never restarts, so the name written is never the one held, in the warm-up and in every window
    let written = 0;
    const oneLeaf = () => { const s = snap(); s.items[written % 50].name = "d" + written; written++; hero.restore({ data: s, controlStates: [] }); };
    const oneLeafName = `C ${label}: restore, one leaf differs`;
    if (selected(oneLeafName)) {
      let patches = 0;
      const off = hero.container.subscribe((b) => { patches += b.patches.length; });
      oneLeaf();
      off();
      if (patches !== 1) throw new Error(`case "${oneLeafName}": ${patches} patches, 1 expected`);
    }
    jump(oneLeafName, hero, oneLeaf, reps);
    jump(`C ${label}: restore, wire form (ids), same state`, hero, () => hero.restore({ data: hero.container.getHydration().state, controlStates: [] }), reps);
    jump(`C ${label}: restore, every leaf differs`, hero, (i) => { const s = snap(); for (const it of s.items) it.name = "e" + i; hero.restore({ data: s, controlStates: [] }); }, Math.max(3, reps / 5));
    jump(`C ${label}: restore, list reversed`, hero, () => { const s = snap(); s.items.reverse(); hero.restore({ data: s, controlStates: [] }); }, Math.max(3, reps / 5));
    jump(`C ${label}: reset`, hero, () => hero.reset(input()), Math.max(3, reps / 5));
  }
  // lot 2, after every case that was there: a restore to the state and the step number the instance has, built as the other
  // jumps build theirs (read against "restore, every leaf differs" of the same process, G5.12)
  for (const [label, withRep] of [["no transformation", false], ["with transformation", true]]) {
    const name = `C ${label}: restore, nothing differs`;
    if (!selected(name)) continue;
    const hero = await landed(make(withRep));
    const same = () => hero.restore({ data: getSnapshot(hero.model), controlStates: [], outcome: { step: hero.stepId } });
    let patches = 0;
    const off = hero.container.subscribe((b) => { patches += b.patches.length; });
    same();
    off();
    if (patches !== 0) throw new Error(`case "${name}": ${patches} patches, none expected`);
    jump(name, hero, same, reps);
  }
  // lot 2, last: a push alone and a pop alone, each label on an instance of its own
  for (const [label, withRep] of [["no transformation", false], ["with transformation", true]]) {
    const pushName = `B ${label}: push alone`;
    const popName = `B ${label}: pop alone`;
    if (!selected(pushName) && !selected(popName)) continue;
    const hero = await landed(make(withRep));
    await alone(pushName, hero, "push");
    await alone(popName, hero, "pop");
  }
  finish();
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
