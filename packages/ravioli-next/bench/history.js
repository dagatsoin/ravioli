// Time travel, lot 1: what the history keeps and what a navigation costs (TT-LOT1-GOFF 3.2, B3). The build of the lot only.
// Lot 2 adds the modes `fork` and `forkheap` and the option --view (bench/README.md). Lot 3 adds the mode `stamp`.
//
//   node --expose-gc history.js --pkg <build folder of ravioli-next> --mode kept|heap|nav|fork|forkheap|stamp --history <true|N|off>
//                               [--nodes 2000] [--json out.json] [--view] [--epoch 1] [--arm on|off]
//                               [--stamp on|off] [--bytes] [--steps 1000] [--warm 20000] [--windows 5]   (the last five: mode stamp)
//
//   stamp (M-stamp-1, M-stamp-1b, G3-view-3; `noop, accepted`) --history true, a board with no reaction. --stamp says what the
//         build is: `on` the lot (fails when the state of the hydration of a rig has no `stamp`), `off` the parent (fails when
//         it has one). Without --bytes: us per step, median of the windows; with --bytes (large semi space, as gate.js):
//         bytes allocated per step. Cases, one instance each: "root field" and "push", each with no user subscriber and
//         with one (", subscriber"), and "noop, accepted". "push" is a push alone of an item of one node (it mints one id;
//         the pops are made after what is measured). With --view: the two "root field" cases alone
//   kept  (M-on-1) bytes kept per step; with the history on, the JSON size and the patches of the batch of a step
//   heap  (M-on-5) the collected heap after 1 000 and after 10 000 steps (`all`: after 300 and after 600)
//   nav   (the lot's cases) a step, rewindTo, fastForward and a walk, in us; --history true
//         (with --view, --history off runs the one case "step, history off", G2-view-2)
//   fork  (M-fork-1, M-fork-2) us per `fork()`, timed around `fork()` alone; --history true. The two "fork round" cases of
//         M-fork-2 create their instance with history 4096, and run at --nodes 2000 without --view only
//   forkheap (M-fork-4) the collected heap after 100 and after 1 000 rounds; --history 16 in both arms. --arm on: ten steps,
//         rewindTo(tip - 5), fork() per round; --arm off: ten steps per round. The case "root field", and with --view "element field" too
//   --view   every instance declares one filtered and sorted view of the list (the build's views.js); not in mode heap
//   --epoch 1 (mode kept only, G2-on) one landing after the creation and before the warm-up: a `fork()` with the history on, a
//         `restore` of its own state with it off; fails when `hero.epoch` is not 1 then, or the build has no `fork()`
//
// The model and the first six writes are COPIED from gate.js (`plainModel`, the rig of `adapterNext().make` with no extra, and the
// bodies of the cases "root field", "element field", "push / pop", "map value", "set member of 1000 (toggle 7)", "list sort").
// The seventh, `all` (TT-LOT1-SITTING2-RULING 7), writes the `name` of every item of the list and of the map. It has its own
// step counts, and in mode `kept` with the history on the bench fails unless its batch holds one patch per item.
// Each case has its own instance.
const path = require("path");
const fs = require("fs");
const v8 = require("v8");

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const PKG = path.resolve(opt("--pkg"));
const NODES = Number(opt("--nodes", 2000));
const MODE = opt("--mode");
const HISTORY_ARG = opt("--history");
const JSON_OUT = opt("--json", undefined);
const VIEW = args.includes("--view");
if (!["kept", "heap", "nav", "fork", "forkheap", "stamp"].includes(MODE)) throw new Error("--mode kept | heap | nav | fork | forkheap | stamp");
if (HISTORY_ARG === undefined) throw new Error("--history true | N | off");
const HISTORY = HISTORY_ARG === "off" ? undefined : HISTORY_ARG === "true" ? true : Number(HISTORY_ARG);
if (MODE === "nav" && HISTORY !== true && !(VIEW && HISTORY === undefined)) throw new Error("--mode nav runs with --history true");
if (MODE === "fork" && HISTORY !== true) throw new Error("--mode fork runs with --history true");
const ARM = opt("--arm");
if (MODE === "forkheap" && HISTORY !== 16) throw new Error("--mode forkheap runs with --history 16, in both arms");
if (MODE === "forkheap" ? ARM !== "on" && ARM !== "off" : args.includes("--arm")) throw new Error("--arm on|off is of --mode forkheap, which needs it");
const EPOCH = args.includes("--epoch");
if (EPOCH && (opt("--epoch") !== "1" || MODE !== "kept")) throw new Error("--epoch 1, with --mode kept only");
if (MODE === "heap" && VIEW) throw new Error("--view is not asked of --mode heap");
const STAMP = opt("--stamp");
const BYTES = args.includes("--bytes");
const STEPS = Number(opt("--steps", 1000));
const WARM = Number(opt("--warm", 20000));
const WINDOWS_STAMP = Number(opt("--windows", 5));
if (MODE === "stamp") {
  if (HISTORY !== true) throw new Error("--mode stamp runs with --history true, in both arms");
  if (STAMP !== "on" && STAMP !== "off") throw new Error("--mode stamp needs --stamp on (the lot) or off (the parent)");
  if (BYTES && typeof v8.GCProfiler !== "function") throw new Error("--bytes needs v8.GCProfiler (node 18.15 or later)");
} else if (["--stamp", "--bytes", "--steps", "--warm", "--windows"].some((o) => args.includes(o))) {
  throw new Error("--stamp, --bytes, --steps, --warm, --windows are of --mode stamp");
}
if (typeof global.gc !== "function") throw new Error("run node with --expose-gc");

const R = require(PKG);
const C = require(require.resolve("@warfog/crafter", { paths: [PKG] }));
const { model, list, map, set, num, str } = C;
const Meta = model("Meta", { id: num });
const Item = model("Item", { id: num, name: str, tags: list(str), meta: Meta });
// mode stamp only: a list of items of one node, for "push" (M-stamp-1b: one id minted per step)
const Pin = model("Pin", { id: num, name: str });
const fields = { counter: num, list: list(Item), byId: map(Item), party: set(num) };
const Root = model("Root", MODE === "stamp" ? { ...fields, pins: list(Pin) } : fields);

const now = () => Number(process.hrtime.bigint()) / 1e3; // us
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const gc2 = () => { global.gc(); global.gc(); };
const heapUsed = () => process.memoryUsage().heapUsed;

// copied from gate.js
function plainModel(nodes) {
  const items = Math.max(2, Math.floor(nodes / 4));
  const toItem = (id) => ({ id, name: `n${id}`, tags: ["a"], meta: { id } });
  return {
    list: Array.from({ length: Math.ceil(items / 2) }, (_, id) => toItem(id)),
    byId: Object.fromEntries(Array.from({ length: Math.floor(items / 2) }, (_, id) => [`k${id}`, toItem(id)])),
    party: Array.from({ length: Math.min(1000, items) }, (_, id) => id),
    counter: 0,
  };
}

// --view: the views of the same build as the instance (they fill the slot that its factory reads)
let view;
if (VIEW) {
  const entry = path.join(PKG, "views.js");
  if (!fs.existsSync(entry)) throw new Error(`--view needs the views entry in the build: ${entry} is missing`);
  view = require(entry).view;
}

// copied from gate.js (`adapterNext().make`, no extra)
function make(history = HISTORY) {
  const input = MODE === "stamp" ? { ...plainModel(NODES), pins: [] } : plainModel(NODES);
  let cur = () => {};
  let f = R.createContainer(Root)
    .addAcceptor("live", { mutator: (data) => { cur(data); } })
    .addActions({ live: () => [{ type: "live", payload: 0 }] });
  // the measures of a fork are read on a board with no reaction (TIME-TRAVEL.md, M-fork; TV24, M-fork-1v)
  // the board of the measures of the stamp has none either (TIME-TRAVEL.md, "The measures of the stamp")
  if (MODE !== "fork" && MODE !== "forkheap" && MODE !== "stamp") f = f.addStepReaction({ do: () => {} });
  // as in gate.js --view: one item in four left out, sorted by id
  if (VIEW) f = f.setRepresentation(({ data }) => ({ rows: view(data.list).where((t) => t.id % 4 !== 3).map((t) => ({ key: t.id, name: t.name })).orderBy("key") }));
  const hero = history === undefined ? f.create(input) : f.create(input, { history });
  if ((history !== undefined) !== (hero.history !== undefined)) throw new Error("history arm mismatch");
  if (VIEW && !(hero.representation.rows.length > 0)) throw new Error("--view: the view shows no row");
  if ((MODE === "fork" || MODE === "forkheap") && typeof hero.fork !== "function") throw new Error(`--mode ${MODE} needs a build with fork() (lot 2): this build has none`);
  return {
    mk: (x) => hero.container.create(Item, x),
    run: (adventure) => { cur = adventure; return hero.actions.live(); },
    hero,
  };
}

// the bodies of the six cases, copied from gate.js
const WRITES = {
  "root field": (data, step) => {
    data.counter = step;
  },
  "element field": (data, step) => {
    data.list.at(step % Math.min(100, data.list.length)).name = `x${step}`;
  },
  "push / pop": (data, step, mk) => {
    if (step % 2) data.list.pop();
    else data.list.push(mk({ id: -step, name: "new", tags: [], meta: { id: 0 } }));
  },
  "map value": (data, step) => {
    data.byId.get(`k${step % Math.min(50, data.byId.size)}`).name = `y${step}`;
  },
  "set member of 1000 (toggle 7)": (data, step) => {
    if (step % 2) data.party.delete(7);
    else data.party.add(7);
  },
  "list sort": (data, step) => {
    data.list.sort((a, b) => (step % 2 ? a.id - b.id : b.id - a.id));
  },
  // not from gate.js: every leaf `name`, the string built per item as in the `all` of abc.js
  "all": (data, step) => {
    const l = data.list;
    for (let i = 0; i < l.length; i++) l.at(i).name = "a" + step;
    for (const item of data.byId.values()) item.name = "a" + step;
  },
};

// one instance and its step counter: `play(n)` runs the next n steps of the body
function driver(body) {
  const rig = make();
  let step = 0;
  return {
    hero: rig.hero,
    async play(n) {
      for (const end = step + n; step < end; step++) {
        const s = step;
        await rig.run((data) => body(data, s, rig.mk));
      }
    },
  };
}

// --epoch 1, as `landed` of gate.js: one landing on the instance's own state and step number
async function land(hero) {
  if (typeof hero.fork !== "function") throw new Error("--epoch 1 needs a build with fork() (lot 2): this build has none");
  await new Promise(setImmediate);
  if (hero.history !== undefined) hero.fork();
  else hero.restore({ data: hero.container.getHydration().state, controlStates: [], outcome: { step: hero.stepId } });
  await new Promise(setImmediate);
  if (hero.epoch !== 1) throw new Error(`--epoch 1: hero.epoch is ${hero.epoch} after the landing`);
}

// lot 3: the state of the hydration of an instance whose history is on holds `stamp`, beside `model`
const stamped = (hero) => hero.container.getHydration().state.stamp !== undefined;

// a measure of refusals or failures says so (the guard of gate.js)
function guard(what, hero) {
  const last = hero.lastProposal;
  if (last && (last.status === "rejected" || (last.failed && last.failed.length))) throw new Error(`case "${what}": the last proposal was rejected or holds a failed mutation`);
}

async function kept(what) {
  const d = driver(WRITES[what]);
  const all = what === "all";
  const count = all ? 50 : what === "list sort" ? 100 : 2000;
  if (EPOCH) await land(d.hero);
  await d.play(all ? 20 : 200);
  guard(what, d.hero);
  gc2();
  const h0 = heapUsed();
  await d.play(count);
  gc2();
  const h1 = heapUsed();
  const figures = { kept: (h1 - h0) / count };
  if (HISTORY !== undefined) {
    let batches = 0, json = 0, slots = 0;
    const off = d.hero.container.subscribe((b) => { batches++; json += JSON.stringify(b).length; slots += b.patches.length; });
    const watched = all ? 5 : 50;
    await d.play(watched);
    off();
    if (batches === 0) throw new Error(`case "${what}": no batch in ${watched} steps`);
    figures.json = json / batches;
    figures.slots = slots / batches;
    if (all) {
      // from lot 3 the batch of a step carries one patch more, `/stamp`
      const leaves = d.hero.model.list.length + d.hero.model.byId.size + (stamped(d.hero) ? 1 : 0);
      if (figures.slots !== leaves) throw new Error(`case "${what}": ${figures.slots} slots per batch, ${leaves} expected`);
    }
  }
  return figures;
}

async function heap(what) {
  const d = driver(WRITES[what]);
  const all = what === "all";
  await d.play(all ? 300 : 1000);
  guard(what, d.hero);
  gc2();
  const a = heapUsed();
  await d.play(all ? 300 : 9000);
  gc2();
  const b = heapUsed();
  guard(what, d.hero);
  return all ? { h300: a, h600: b, growth: b - a } : { h1000: a, h10000: b, growth: b - a };
}

// ---- nav
const WINDOWS = 7;
const REPS = 200;

// an instance whose path holds 256 steps that alternate "root field" and "element field". The step index starts at 1: at 0 the
// root field would be written with the value it holds, and that step would not stand.
async function navRig(history = HISTORY, held = 256) {
  const rig = make(history);
  let step = 1;
  const next = (body) => { const s = step++; return rig.run((data) => body(data, s, rig.mk)); };
  for (let i = 0; i < held; i++) await next(i % 2 ? WRITES["element field"] : WRITES["root field"]);
  if (history !== undefined && rig.hero.history.length !== held) throw new Error(`nav: the history holds ${rig.hero.history.length} steps, not ${held}`);
  return { hero: rig.hero, rootStep: () => next(WRITES["root field"]) };
}

function atHead(what, hero) {
  if (hero.history === undefined) return;
  if (hero.detached !== false || hero.stepId !== hero.history.tip) throw new Error(`case "${what}": after a window the instance is not at the head`);
}

async function nav(results) {
  const say = (name, ws) => {
    results[name] = med(ws);
    console.log(`  ${name}: ${results[name].toFixed(1)} us`);
  };

  {
    const { hero, rootStep } = await navRig();
    const ws = [];
    for (let w = 0; w < WINDOWS; w++) {
      global.gc();
      const t = now();
      for (let i = 0; i < REPS; i++) await rootStep();
      ws.push((now() - t) / REPS);
      atHead("step, history on", hero);
    }
    say(HISTORY === undefined ? "step, history off" : "step, history on", ws);
  }
  if (HISTORY === undefined) return; // --view, G2-view-2: the history off has no navigation

  for (const depth of [1, 64]) {
    const { hero } = await navRig();
    const back = [], forward = [];
    for (let w = 0; w < WINDOWS; w++) {
      global.gc();
      let b = 0, f = 0;
      for (let i = 0; i < REPS; i++) {
        const target = hero.history.tip - depth;
        let t = now();
        hero.rewindTo(target);
        b += now() - t;
        t = now();
        hero.fastForward();
        f += now() - t;
      }
      back.push(b / REPS);
      forward.push(f / REPS);
      atHead(`rewindTo d${depth}`, hero);
    }
    say(`rewindTo d${depth}`, back);
    say(`fastForward d${depth}`, forward);
  }

  {
    const { hero } = await navRig();
    const ws = [];
    for (let w = 0; w < WINDOWS; w++) {
      global.gc();
      const t = now();
      for (let i = 0; i < REPS; i++) {
        for (let k = 0; k < 3; k++) hero.rewindTo(hero.stepId - 1);
        for (let k = 0; k < 3; k++) hero.fastForward(hero.stepId + 1);
      }
      ws.push((now() - t) / REPS);
      atHead("walk d3 back and forward", hero);
    }
    say("walk d3 back and forward", ws);
  }
}

// ---- fork (M-fork-1, M-fork-2): the figure is the mean of `fork()` alone over a window, the median of the windows
async function forks(results) {
  const say = (name, ws) => {
    results[name] = med(ws);
    console.log(`  ${name}: ${results[name].toFixed(1)} us`);
  };
  // every timed `fork()` must have opened an epoch
  const opened = (what, hero) => {
    atHead(what, hero);
    if (hero.epoch !== WINDOWS * REPS) throw new Error(`case "${what}": epoch ${hero.epoch}, ${WINDOWS * REPS} expected`);
  };

  {
    const what = "fork() at the tip";
    const { hero } = await navRig();
    const ws = [];
    for (let w = 0; w < WINDOWS; w++) {
      global.gc();
      let sum = 0;
      for (let i = 0; i < REPS; i++) {
        const t = now();
        hero.fork();
        sum += now() - t;
      }
      ws.push(sum / REPS);
      atHead(what, hero);
    }
    opened(what, hero);
    say(what, ws);
  }

  // one root-field step, `rewindTo(tip - 1)`, `fork()`: the path keeps its length from one round to the next
  const round = async (what, history, held, length) => {
    const { hero, rootStep } = await navRig(history, held);
    const ws = [];
    for (let w = 0; w < WINDOWS; w++) {
      global.gc();
      let sum = 0;
      for (let i = 0; i < REPS; i++) {
        await rootStep();
        hero.rewindTo(hero.history.tip - 1);
        const t = now();
        hero.fork();
        sum += now() - t;
      }
      ws.push(sum / REPS);
      atHead(what, hero);
      if (hero.history.length !== length) throw new Error(`case "${what}": the path holds ${hero.history.length} steps, ${length} expected`);
    }
    opened(what, hero);
    say(what, ws);
  };
  // the buffer of 256 is full: the first round drops its oldest step, then the branch of one, and it stays at 255
  await round("rewindTo d1 then fork()", HISTORY, 256, 255);
  if (NODES === 2000 && !VIEW) {
    for (const held of [16, 256]) await round(`fork round, path ${held} steps`, 4096, held, held);
  } else console.log("  fork round (M-fork-2): not run (2 000 nodes without --view only)");
}

// ---- forkheap (M-fork-4, M-fork-4v): history 16 in both arms; the arm is --arm
async function forkheap(what) {
  const on = ARM === "on";
  const rig = make();
  let step = 1; // at 0 the root field would be written with the value it holds
  let done = 0;
  const rounds = async (upTo) => {
    for (; done < upTo; done++) {
      for (let i = 0; i < 10; i++) {
        const s = step++;
        await rig.run((data) => WRITES[what](data, s, rig.mk));
      }
      if (on) {
        rig.hero.rewindTo(rig.hero.history.tip - 5);
        rig.hero.fork();
      }
    }
  };
  await rounds(100);
  guard(what, rig.hero);
  gc2();
  const a = heapUsed();
  await rounds(1000);
  gc2();
  const b = heapUsed();
  guard(what, rig.hero);
  // on: one epoch per round, five steps kept of ten; off: ten steps per round, no epoch
  const wantStep = on ? 5000 : 10000;
  const wantEpoch = on ? 1000 : 0;
  if (rig.hero.stepId !== wantStep || rig.hero.epoch !== wantEpoch) throw new Error(`case "${what}": step ${rig.hero.stepId}, epoch ${rig.hero.epoch}; ${wantStep} and ${wantEpoch} expected`);
  return { r100: a, r1000: b, growth: b - a };
}

// ---- stamp (M-stamp-1, M-stamp-1b; G3-view-3; `noop, accepted`)
const MAX_WINDOW_BYTES = 96 * 1048576;
const stepsUsed = {};
const gcTainted = {}; // per case, the bytes windows run again because a GC ran inside them
const windows = {}; // per case, the figure of each kept window, in order (as abc.js writes them)
let minted; // ids minted by one step of "push"
let subscriberSink = 0;

async function stampCase(name, kind, subscriber) {
  const rig = make();
  const hero = rig.hero;
  // the rig says which arm it is: the figure of an arm is not read from the build of the other
  const check = (when) => {
    const state = hero.container.getHydration().state;
    if ((state.stamp !== undefined) !== (STAMP === "on")) {
      throw new Error(`case "${name}", ${when}: the state of the hydration has ${state.stamp === undefined ? "no `stamp`" : "a `stamp`"}, --stamp ${STAMP} says otherwise`);
    }
    if (STAMP === "on" && state.stamp.step !== hero.stepId) throw new Error(`case "${name}", ${when}: stamp.step ${state.stamp.step}, stepId ${hero.stepId}`);
    return STAMP === "on" ? state.model : state;
  };
  check("at creation");
  if (subscriber) hero.container.subscribe((batch) => { subscriberSink += batch.patches.length; });
  let counter = 0; // at 0 the root field would be written with the value it holds: the first write is 1
  let id = 0;
  const run = (mutator) => rig.run(mutator);
  const push = () => { const n = ++id; return run((data) => { data.pins.push({ id: n, name: "new" }); }); };
  const pop = () => run((data) => { data.pins.pop(); });
  const measured = kind === "push" ? push
    : kind === "noop" ? () => run((data) => { data.counter = data.counter; })
    : () => { const c = ++counter; return run((data) => { data.counter = c; }); };
  if (kind === "push") {
    for (let i = 0; i < WARM; i += 2) { await push(); await pop(); }
    await push();
    // the wire form of a list is `{ $list: [{ $id, value }] }`; a cell of a list of models and its node may share an id
    const cells = check("after one push").pins.$list;
    const last = cells[cells.length - 1];
    const ids = new Set([last.$id, last.value.$id]);
    minted = ids.size;
    if (minted !== 1) throw new Error(`case "${name}": a push mints ${minted} ids, 1 expected (${[...ids].join(", ")})`);
    // from lot 3 the key of the step `<origin>#<n>` is in every id the step mints (TL4)
    if (String(last.$id).includes("#") !== (STAMP === "on")) throw new Error(`case "${name}": the id of the pushed item is ${last.$id}, not the form of --stamp ${STAMP}`);
    await pop();
  } else {
    for (let i = 0; i < WARM; i++) await measured();
  }
  guard(name, hero);
  const status = hero.lastProposal && hero.lastProposal.status;
  const want = kind === "noop" ? "unchanged" : "stepped";
  if (status !== want) throw new Error(`case "${name}": the last proposal is ${status}, expected ${want}`);
  check("after the warm-up");

  // `n` measured operations; for "push" the pops are made by `after`, outside what is read
  const play = async (n) => { for (let i = 0; i < n; i++) await measured(); };
  const after = async (n) => { if (kind === "push") for (let i = 0; i < n; i++) await pop(); };
  const ws = [], used = [];
  for (let w = 0; w < WINDOWS_STAMP; w++) {
    let n = STEPS;
    for (;;) {
      global.gc();
      const before = hero.stepId;
      let figure;
      if (BYTES) {
        const profiler = new v8.GCProfiler();
        profiler.start(); // after the forced gc: only what runs inside the window is counted
        const h0 = process.memoryUsage().heapUsed;
        await play(n);
        const delta = process.memoryUsage().heapUsed - h0;
        const tainted = profiler.stop().statistics.length > 0;
        if (tainted) gcTainted[name] = (gcTainted[name] || 0) + 1;
        if (!tainted && delta >= 0 && delta <= MAX_WINDOW_BYTES) figure = delta / n;
        else if (n === 1) throw new Error(`case "${name}": a window of one operation gives ${delta} bytes${tainted ? " with a GC inside" : ""}, no figure`);
      } else {
        const t = now();
        await play(n);
        figure = (now() - t) / n;
      }
      const moved = hero.stepId - before;
      const expected = kind === "noop" ? 0 : n;
      if (moved !== expected) throw new Error(`case "${name}": stepId moved by ${moved} in a window of ${n}, ${expected} expected`);
      await after(n);
      if (figure !== undefined) { ws.push(figure); used.push(n); break; }
      n = Math.floor(n / 2);
    }
  }
  check("after the windows");
  stepsUsed[name] = Math.min(...used); // the smallest of the windows
  windows[name] = ws;
  return med(ws);
}

async function stamps(results) {
  const cases = [["root field", "root", false], ["root field, subscriber", "root", true]];
  if (!VIEW) cases.push(["push", "push", false], ["push, subscriber", "push", true], ["noop, accepted", "noop", false]);
  for (const [name, kind, subscriber] of cases) {
    results[name] = await stampCase(name, kind, subscriber);
    console.log(`  ${name}: ${BYTES ? `${results[name].toFixed(0)} B/step` : `${results[name].toFixed(2)} us`} (${stepsUsed[name]} per window)`);
  }
}

(async () => {
  console.info = () => {};
  console.error = () => {};
  console.warn = () => {};
  console.log(`ravioli-next history, mode ${MODE}, history ${HISTORY_ARG}, ${NODES} nodes, node ${process.version}`);
  const results = {};
  if (MODE === "nav") await nav(results);
  else if (MODE === "stamp") await stamps(results);
  else if (MODE === "fork") await forks(results);
  else if (MODE === "forkheap") {
    // a branch that wrote nothing of the list leaves nothing in a view: with --view the element field is read too (TV24)
    for (const what of VIEW ? ["root field", "element field"] : ["root field"]) {
      results[what] = await forkheap(what);
      console.log(`  ${what}: ${JSON.stringify(results[what])}`);
    }
  } else {
    for (const what of Object.keys(WRITES)) {
      results[what] = await (MODE === "kept" ? kept : heap)(what);
      console.log(`  ${what}: ${JSON.stringify(results[what])}`);
    }
  }
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify({
      pkg: PKG, node: process.version, nodes: NODES, mode: MODE, history: HISTORY === undefined ? "off" : HISTORY, view: VIEW || undefined, epoch: EPOCH ? 1 : undefined, arm: ARM,
      ...(MODE === "stamp" ? { stamp: STAMP, bytes: BYTES, steps: STEPS, warm: WARM, windowCount: WINDOWS_STAMP, minted, stepsUsed, windows, gcTainted: BYTES ? gcTainted : undefined } : {}),
      results,
    }, null, 2));
  }
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
