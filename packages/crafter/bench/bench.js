// Crafter against MobX: cost of one step, case by case, on the same model and the same operations.
//
//   node bench/bench.js [--steps 1000] [--nodes 50000] [--json file] [--lib both|crafter|mobx]
//        [--readers 0,1000] [--only "root field,list reverse"] [--sort-steps N]
//        [--crafter <path to the compiled index.js>] [--no-stop] [--stop-ratio 2]
//
// Run it through the heavy-job wrapper: ~/dev/_perf-ravioli/lourd.sh node bench/bench.js ...
// (bench/median.sh does that for the 5-pass median.)
//
// Crafter is loaded from bench/.build/index.js (made by bench/build.sh: tsc over src/, public API only),
// or from --crafter. If it is missing or does not load, the run goes on with MobX alone.
//
// Three variants are timed on every case:
//   mobx        runInAction(...) per step
//   crafter     container.step(...) per step, no subscriber (patches are not written)
//   crafterSub  same, with one batch subscriber that reads batch.patches.length (patches are written)
//
// Every case runs with 0 readers and with N autoruns that each read the name of a different element
// (at most one reader is concerned by a write): the cost must not depend on the number of observers.
//
// Exit code 3 = stopped because Crafter was more than --stop-ratio times slower than MobX on a case
// (the partial JSON is still written).
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const STEPS = Number(opt("--steps", 1000));
const SORT_STEPS = Number(opt("--sort-steps", STEPS));
const NODES = Number(opt("--nodes", 50000));
const JSON_OUT = opt("--json", undefined);
const LIBS = opt("--lib", "both");
const READERS = opt("--readers", "0,1000").split(",").map(Number);
const ONLY = opt("--only", undefined) ? opt("--only").split(",").map((s) => s.trim()) : undefined;
const CRAFTER_PATH = path.resolve(opt("--crafter", path.join(__dirname, ".build", "index.js")));
const STOP = !has("--no-stop");
const STOP_RATIO = Number(opt("--stop-ratio", 2));
const WARMUP = 6; // even: the first measured step is a push / unshift / move-out, never a pop of a reader's element

const now = () => Number(process.hrtime.bigint()) / 1e6;
const fmt = (ms) => (ms === undefined || ms === null ? "-" : ms < 1 ? `${(ms * 1000).toFixed(1)} us` : `${ms.toFixed(2)} ms`);

// ---------------------------------------------------------------------------------------------------
// Model: four nodes per element (the element, its name, its n, its meta.v). Half of the elements in a
// list, half in a map, and a set of at most 1 000 numbers.

function sizes(nodes) {
  const items = Math.max(2, Math.floor(nodes / 4));
  return { listLen: Math.ceil(items / 2), mapLen: Math.floor(items / 2), setLen: Math.min(1000, items) };
}
const itemInput = (id) => ({ name: `n${id}`, n: id, meta: { v: id } });
const rootInput = (nodes) => {
  const { listLen, mapLen, setLen } = sizes(nodes);
  const byId = {};
  for (let id = 0; id < mapLen; id++) byId[`k${id}`] = itemInput(id);
  return {
    counter: 0,
    list: Array.from({ length: listLen }, (_, id) => itemInput(id)),
    byId,
    party: Array.from({ length: setLen }, (_, id) => id),
  };
};

// ---------------------------------------------------------------------------------------------------
// Adapters. Each returns a handle: the same operations, each one doing its whole step.

function loadCrafter() {
  if (LIBS === "mobx") return undefined;
  try {
    return require(CRAFTER_PATH);
  } catch (e) {
    console.log(`crafter not loaded (${CRAFTER_PATH}): ${String(e.message).split("\n")[0]}`);
    return undefined;
  }
}

function crafterAdapter(C, withSubscriber) {
  const { createContainer, model, list, map, set, num, str } = C;
  const Meta = model("Meta", { v: num });
  const Item = model("Item", { name: str, n: num, meta: Meta });
  const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });
  return {
    name: withSubscriber ? "crafterSub" : "crafter",
    create(nodes) {
      const c = createContainer(Root, { input: rootInput(nodes) });
      let sink = 0;
      if (withSubscriber) c.subscribe((batch) => { sink += batch.patches.length; });
      let fresh = 1e9;
      const root = c.root;
      return {
        autorun: (fn) => c.autorun(fn),
        items: () => root.list.toArray(),
        mapItems: () => Array.from(root.byId.values()),
        listLength: () => root.list.length,
        mapSize: () => root.byId.size,
        readName: (item) => item.name,
        setCounter: (v) => c.step((r) => { r.counter = v; }),
        noChange: () => c.step((r) => { r.counter = r.counter; }),
        renameItem: (i, v) => c.step((r) => { r.list.at(i).name = v; }),
        pushOrPop: (s) => c.step((r) => {
          if (s % 2 === 0) r.list.push(c.create(Item, itemInput(fresh++)));
          else r.list.pop();
        }),
        renameMapItem: (k, v) => c.step((r) => { r.byId.get(k).name = v; }),
        toggleSet: (s) => c.step((r) => { if (s % 2) r.party.delete(7); else r.party.add(7); }),
        // No sort method in the API: reverse = n/2 swaps.
        reverse: () => c.step((r) => {
          const l = r.list;
          const n = l.length;
          for (let i = 0; i < n >> 1; i++) l.swap(i, n - 1 - i);
        }),
        unshiftOrShift: (s) => c.step((r) => {
          if (s % 2 === 0) r.list.unshift(c.create(Item, itemInput(fresh++)));
          else r.list.shift();
        }),
        moveItem: (s) => c.step((r) => { if (s % 2 === 0) r.list.move(0, 10); else r.list.move(10, 0); }),
        sink: () => sink,
      };
    },
  };
}

function mobxAdapter() {
  const mobx = require(path.resolve(__dirname, "../../../node_modules/mobx"));
  const { observable, runInAction, autorun } = mobx;
  return {
    name: "mobx",
    version: require(path.resolve(__dirname, "../../../node_modules/mobx/package.json")).version,
    create(nodes) {
      const input = rootInput(nodes);
      const state = observable({
        counter: input.counter,
        list: input.list,
        byId: new Map(Object.entries(input.byId)),
        party: new Set(input.party),
      });
      let fresh = 1e9;
      return {
        autorun: (fn) => autorun(fn),
        items: () => state.list.slice(),
        mapItems: () => Array.from(state.byId.values()),
        listLength: () => state.list.length,
        mapSize: () => state.byId.size,
        readName: (item) => item.name,
        setCounter: (v) => runInAction(() => { state.counter = v; }),
        noChange: () => runInAction(() => { state.counter = state.counter; }),
        renameItem: (i, v) => runInAction(() => { state.list[i].name = v; }),
        pushOrPop: (s) => runInAction(() => {
          if (s % 2 === 0) state.list.push(itemInput(fresh++));
          else state.list.pop();
        }),
        renameMapItem: (k, v) => runInAction(() => { state.byId.get(k).name = v; }),
        toggleSet: (s) => runInAction(() => { if (s % 2) state.party.delete(7); else state.party.add(7); }),
        reverse: () => runInAction(() => { state.list.replace(state.list.slice().reverse()); }),
        unshiftOrShift: (s) => runInAction(() => {
          if (s % 2 === 0) state.list.unshift(itemInput(fresh++));
          else state.list.shift();
        }),
        moveItem: (s) => runInAction(() => {
          const move = (from, to) => { const [x] = state.list.splice(from, 1); state.list.splice(to, 0, x); };
          if (s % 2 === 0) move(0, 10); else move(10, 0);
        }),
        sink: () => 0,
      };
    },
  };
}

// ---------------------------------------------------------------------------------------------------
// Cases: [name, steps, operation(handle, step, sizes)]

const { listLen: L0, mapLen: M0 } = sizes(NODES);
const CASES = [
  ["root field", STEPS, (h, s) => h.setCounter(s)],
  ["element field", STEPS, (h, s) => h.renameItem(s % Math.min(100, L0), `x${s}`)],
  ["push / pop", STEPS, (h, s) => h.pushOrPop(s)],
  ["map value", STEPS, (h, s) => h.renameMapItem(`k${s % Math.min(50, M0)}`, `y${s}`)],
  ["set member", STEPS, (h, s) => h.toggleSet(s)],
  ["step without change", STEPS, (h) => h.noChange()],
  ["list reverse", SORT_STEPS, (h) => h.reverse()],
  ["insert at head", STEPS, (h, s) => h.unshiftOrShift(s)],
  ["move one element", STEPS, (h, s) => h.moveItem(s)],
].filter(([name]) => !ONLY || ONLY.includes(name));

function setup(adapter, readers) {
  const h = adapter.create(NODES);
  const wakes = { n: 0 };
  let readerCount = 0;
  if (readers > 0) {
    // Alternate list and map elements so that both kinds have readers; every reader owns a different element.
    const a = h.items();
    const b = h.mapItems();
    const pool = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i < a.length) pool.push(a[i]);
      if (i < b.length) pool.push(b[i]);
    }
    for (const item of pool.slice(0, readers)) {
      let sink;
      h.autorun(() => { sink = h.readName(item); wakes.n++; });
      readerCount++;
    }
  }
  return { h, wakes, readerCount };
}

function run(handle, op, steps, wakes) {
  for (let s = 0; s < WARMUP; s++) op(handle, s);
  wakes.n = 0;
  const start = now();
  for (let s = WARMUP; s < WARMUP + steps; s++) op(handle, s);
  return { ms: (now() - start) / steps, wakes: wakes.n };
}

function main() {
  console.info = () => {};
  console.warn = () => {};
  const C = loadCrafter();
  const adapters = [];
  if (LIBS !== "crafter") adapters.push(mobxAdapter());
  if (C) adapters.push(crafterAdapter(C, false), crafterAdapter(C, true));
  const out = {
    node: process.version,
    nodes: NODES,
    steps: STEPS,
    sortSteps: SORT_STEPS,
    mobx: adapters.find((a) => a.name === "mobx")?.version,
    crafter: !!C,
    cases: {},
    wakes: {},
    creation: {},
  };
  console.log(`crafter bench: ${NODES} nodes, ${STEPS} steps per case, node ${process.version}, libs: ${adapters.map((a) => a.name).join(", ")}`);

  let stopped;
  const save = () => { if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...out, stopped }, null, 2)); };

  // Creation (no readers). Median of 3 builds; the last one is dropped.
  for (const a of adapters) {
    const xs = [];
    for (let i = 0; i < 3; i++) { const t = now(); a.create(NODES); xs.push(now() - t); }
    xs.sort((x, y) => x - y);
    out.creation[a.name] = xs[1];
  }
  console.log(`  creation: ${adapters.map((a) => `${a.name} ${fmt(out.creation[a.name])}`).join("  |  ")}`);

  for (const readers of READERS) {
    const rigs = adapters.map((a) => ({ a, ...setup(a, readers) }));
    const label = rigs[0].readerCount ? `${rigs[0].readerCount} readers` : "0 readers";
    for (const [name, steps, op] of CASES) {
      const key = `${name} [${label}]`;
      out.cases[key] = {};
      out.wakes[key] = {};
      for (const rig of rigs) {
        try {
          const r = run(rig.h, op, steps, rig.wakes);
          out.cases[key][rig.a.name] = r.ms;
          out.wakes[key][rig.a.name] = r.wakes;
        } catch (e) {
          out.cases[key][rig.a.name] = null;
          out.wakes[key][rig.a.name] = `error: ${String(e.message).split("\n")[0]}`;
        }
      }
      const c = out.cases[key];
      console.log(`  ${key}: ${adapters.map((a) => `${a.name} ${fmt(c[a.name])}`).join("  |  ")}`);
      if (STOP && c.mobx && c.crafter && c.crafter > STOP_RATIO * c.mobx) {
        stopped = `${key}: crafter ${fmt(c.crafter)} is more than ${STOP_RATIO}x mobx ${fmt(c.mobx)}`;
        console.log(`STOP: ${stopped}`);
        save();
        process.exit(3);
      }
    }
    save();
  }
  save();
}

main();
