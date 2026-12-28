// Ravioli speed gate, the step cases of `_perf-ravioli/pas.js` (themselves the model of `packages/ravioli/bench/costs.js`),
// run on Ravioli 1.8.0 or on Ravioli 2.0 (ravioli-next) with the same model, the same actions and the same readers.
//
//   node gate.js --lib 18   --pkg <ravioli package folder, with dist/>     [options]
//   node gate.js --lib next --pkg <build folder holding index.js of ravioli-next> [options]
//
// Options: --steps N (default 1000) --sort-steps N (default = steps) --nodes N (default 2000) --json file
//          --warm N (warm-up steps per case, default 5 as in pas.js) --only "name,name"
// --only: many case names hold commas. A SINGLE name is passed as "<case>|" (a list with a "|" is split on "|" only). The bench
// fails when --only matches no case. A queue or reaction case that fails is recorded in `failures` and the exit code is 1.
//
// Time travel, lot 1 (TT-LOT1-GOFF 3.2, B1), 2.0 only; with none of these flags the file runs what it ran before:
//   --history <true|N>  every instance is created with `history`; without the flag no option is given
//   --awaited           four more cases at 22 and 2 000 nodes: a plain step with journal and onError, and one awaited reaction
//   --mixed             one instance with the history on lives beside the measured ones, which are off
//   --bytes             the figure of a case is the bytes allocated per step (run node with --expose-gc); `creation` is not a case
//                       there and goes to `creationMs`
//   --slots             no timing: per case, `slots` (patches per call) and `stepsPerOp` (move of stepId per call), over 20 calls
//
// Time travel, lot 2 (TIME-TRAVEL.md "The bench commit of lot 2", TIME-TRAVEL-VIEWS.md TV24; bench/README.md), 2.0 only; with
// none of these flags the file runs what it ran before:
//   --epoch 1           one landing after the creation of each rig and before its warm-up (a `restore` of its own state with the
//                       history off, a `fork()` with it on); fails when `hero.epoch` is not 1 then, or the build has no `fork()`
//   --view              every rig declares one filtered and sorted view of the list (the build's views.js)
//   --subscriber        every rig has one batch subscriber on `hero.container`, for times and --bytes; refused with --slots
//   --no-reaction       the base step reaction (the one that does nothing) is not declared
//
// What is measured is what pas.js measures: one step through the action `live`, which runs the adventure in the acceptor
// `live`, with one step reaction that does nothing; per case, the mean time of `steps` steps after `warm` steps.
// 1.8.0: `await hero.attempt.live(fn)`; 2.0: `await hero.actions.live(fn)`, the action proposing the mutation `live`.
// Differences that the 2.0 API forces, and nothing else: the schema is written as a Crafter schema; a pushed element is
// made by `container.create`; the Set holds numbers and the case toggles member 7 (Crafter sets hold only str, num, bool;
// same change for 1.8.0); the reaction is not awaited (R4 is not there).
const path = require("path");
const fs = require("fs");
const v8 = require("v8");

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const LIB = opt("--lib");
const PKG = path.resolve(opt("--pkg"));
const STEPS = Number(opt("--steps", 1000));
const SORT_STEPS = Number(opt("--sort-steps", STEPS));
const NODES = Number(opt("--nodes", 2000));
const WARM = Number(opt("--warm", 5));
const JSON_OUT = opt("--json", undefined);
// names of cases hold commas: a list with a "|" is split on "|", otherwise on ","
const ONLY = opt("--only", undefined) ? opt("--only").split(opt("--only").includes("|") ? "|" : ",") : undefined;
if (LIB !== "18" && LIB !== "next") throw new Error("--lib 18 | next");
const HISTORY_ARG = opt("--history", undefined);
const HISTORY = HISTORY_ARG === undefined ? undefined : HISTORY_ARG === "true" ? true : Number(HISTORY_ARG);
const AWAITED = args.includes("--awaited");
const MIXED = args.includes("--mixed");
const BYTES = args.includes("--bytes");
const SLOTS = args.includes("--slots");
if (LIB !== "next" && (HISTORY !== undefined || AWAITED || MIXED || SLOTS)) throw new Error("--history, --awaited, --mixed, --slots need --lib next");
const VIEW = args.includes("--view");
const EPOCH = args.includes("--epoch");
if (EPOCH && opt("--epoch") !== "1") throw new Error("--epoch 1");
const SUBSCRIBER = args.includes("--subscriber");
const NO_REACTION = args.includes("--no-reaction");
if (LIB !== "next" && (VIEW || EPOCH || SUBSCRIBER || NO_REACTION)) throw new Error("--view, --epoch, --subscriber, --no-reaction need --lib next");
if (SUBSCRIBER && SLOTS) throw new Error("--subscriber is refused with --slots, which subscribes itself");
let subscriberSink = 0;
if (BYTES && typeof global.gc !== "function") throw new Error("--bytes needs node --expose-gc");
const MAX_WINDOW_BYTES = 96 * 1048576;
const SLOT_CALLS = 20;
const stepsUsed = {};
const gcTainted = {}; // per case, the bytes windows run again because a GC ran inside them
if (BYTES && typeof v8.GCProfiler !== "function") throw new Error("--bytes needs v8.GCProfiler (node 18.15 or later)");
const failures = {};
let ran = ONLY && ONLY.includes("creation") ? 1 : 0; // cases that --only selected (creation always runs)
let creationMs;

const now = () => Number(process.hrtime.bigint()) / 1e6;
const results = {};
const say = (what, ms) => {
  results[what] = ms;
  console.log(`  ${what}: ${ms < 1 ? `${(ms * 1000).toFixed(0)} us` : `${ms.toFixed(2)} ms`}`);
};

function plainModel(nodes) {
  const items = Math.max(2, Math.floor(nodes / 4));
  const toItem = (id) => ({ id, name: `n${id}`, tags: ["a"], meta: { id } });
  return {
    list: Array.from({ length: Math.ceil(items / 2) }, (_, id) => toItem(id)),
    byId: Object.fromEntries(Array.from({ length: Math.floor(items / 2) }, (_, id) => [`k${id}`, toItem(id)])),
    // pas.js holds objects here and writes a field of member 7; a Crafter Set only holds str, num or bool, so for BOTH
    // libraries the set holds numbers and the case toggles member 7 (the Crafter bench's own "set member").
    party: Array.from({ length: Math.min(1000, items) }, (_, id) => id),
    counter: 0,
  };
}

// ---- the two adapters: make(nodes, extras) -> { run(adventure), mk(itemInput) }
function adapter18() {
  const { createContainer } = require(path.join(PKG, "dist"));
  const version = require(path.join(PKG, "package.json")).version;
  return {
    version,
    // A2-G8 (c): the element i of a list: `list[i]` in 1.8.0
    item: (list, i) => list[i],
    make(nodes, cs) {
      const input = plainModel(nodes);
      input.byId = new Map(Object.entries(input.byId));
      input.party = new Set(input.party);
      let f = createContainer()
        .addAcceptor("live", { mutator: (data, adventure) => adventure(data) })
        .addActions({ live: "live" })
        .addStepReaction({ awaited: true, runOnInit: false, do: () => {} });
      if (cs) {
        f = f.addControlStatePredicate("EVEN", ({ data }) => data.counter % 2 === 0)
          .addControlStatePredicate("ODD", ({ data }) => data.counter % 2 === 1)
          .addControlStatePredicate("BIG", ({ data }) => data.counter > 100);
      }
      const hero = f.create(input);
      return { mk: (x) => x, run: (adventure) => hero.attempt.live(adventure) };
    },
  };
}

function adapterNext() {
  const R = require(PKG);
  const C = require(require.resolve("@warfog/crafter", { paths: [PKG] }));
  const { model, list, map, set, num, str } = C;
  const Meta = model("Meta", { id: num });
  const Item = model("Item", { id: num, name: str, tags: list(str), meta: Meta });
  const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });
  // --view: the views of the same build as the instance (they fill the slot that its factory reads)
  let view;
  if (VIEW) {
    const entry = path.join(PKG, "views.js");
    if (!fs.existsSync(entry)) throw new Error(`--view needs the views entry in the build: ${entry} is missing`);
    view = require(entry).view;
  }
  return {
    version: "ravioli-next",
    // A2-G8 (c): a Crafter list gives its element by `.at(i)`; `list[i]` is undefined on 2.0
    item: (list, i) => list.at(i),
    // extra (2.0 only, the intent queue and reactions of R3): "queue" adds the actions `bump` and `outer` (which calls `inner`
    // from its action function); "reactions" adds ten reactions whose `when` says no (each `do` counts, to prove none ran).
    // `forceHistory` turns the history on for one rig whatever the flag says (used by --mixed).
    make(nodes, cs, exclusion, extra, forceHistory) {
      const input = plainModel(nodes);
      let hero;
      const spy = { fired: 0 };
      // A2-G8 (a): the adventure (a function) can not travel in a payload (NOT_SERIALISABLE, A2-P6). It is kept aside here,
      // `run` sets it before the call, and the action proposes the payload 0. One step and one acceptor per call, as before.
      // The acceptor reads a variable outside it, against A2-D1, on purpose: the bench measures a step, it is not an application.
      let cur = () => {};
      let f = R.createContainer(Root)
        .addAcceptor("live", { mutator: (data) => { cur(data); } })
        .addActions({ live: () => [{ type: "live", payload: 0 }] });
      if (!NO_REACTION) f = f.addStepReaction({ do: () => {} });
      if (extra === "queue") {
        f = f.addAcceptor("set", { mutator: (data, n) => { data.counter = n; } })
          .addActions({
            bump: (n) => [{ type: "set", payload: n }],
            inner: (n) => [{ type: "set", payload: n }],
            outer: (n) => { hero.actions.inner(n); return [{ type: "set", payload: n + 1 }]; },
          });
      }
      if (extra === "reactions") {
        for (let i = 0; i < 10; i++) f = f.addStepReaction({ runOnInit: false, when: () => false, do: () => { spy.fired++; } });
      }
      // --awaited: one awaited reaction after the base one.
      if (extra === "aw-sync") f = f.addStepReaction({ awaited: true, runOnInit: false, do: () => {} });
      if (extra === "aw-resolved") f = f.addStepReaction({ awaited: true, runOnInit: false, do: () => Promise.resolve() });
      if (extra === "aw-undo") {
        const awaitedErr = new Error("save failed");
        f = f.addStepReaction({ awaited: true, runOnInit: false, do: () => Promise.reject(awaitedErr) });
      }
      if (cs) {
        f = f.addControlState("EVEN", ({ data }) => data.counter % 2 === 0)
          .addControlState("ODD", ({ data }) => data.counter % 2 === 1)
          .addControlState("BIG", ({ data }) => data.counter > 100);
        if (exclusion) f = f.addExclusion(["EVEN", "ODD"]);
      }
      // --view: one item in four left out, sorted by id
      if (VIEW) f = f.setRepresentation(({ data }) => ({ rows: view(data.list).where((t) => t.id % 4 !== 3).map((t) => ({ key: t.id, name: t.name })).orderBy("key") }));
      // the awaited cases and their plain baseline run with a journal and an onError that do nothing (the undo needs the journal;
      // a failed save goes to onError instead of rejecting the call), so the only difference between them is the awaited reaction.
      const history = forceHistory ? true : HISTORY;
      const journaled = typeof extra === "string" && (extra.startsWith("aw-") || extra === "plain-j");
      if (journaled) {
        const options = { journal: () => {}, onError: () => {} };
        if (history !== undefined) options.history = history;
        hero = f.create(input, options);
      } else {
        hero = history === undefined ? f.create(input) : f.create(input, { history });
      }
      if ((history !== undefined) !== (hero.history !== undefined)) throw new Error("history arm mismatch");
      if (VIEW && !(hero.representation.rows.length > 0)) throw new Error("--view: the view shows no row");
      return {
        mk: (x) => hero.container.create(Item, x),
        run: (adventure) => { cur = adventure; return hero.actions.live(); },
        call: (name, n) => hero.actions[name](n),
        spy,
        hero,
      };
    },
  };
}

const lib = LIB === "18" ? adapter18() : adapterNext();

// What a rig gets after its creation, outside the timed creation and before its warm-up: the subscriber of --subscriber, and with
// --epoch 1 one landing on its own state and step number
async function landed(rig) {
  if (SUBSCRIBER) rig.hero.container.subscribe((batch) => { subscriberSink += batch.patches.length; });
  if (!EPOCH) return rig;
  const hero = rig.hero;
  if (typeof hero.fork !== "function") throw new Error("--epoch 1 needs a build with fork() (lot 2): this build has none");
  await new Promise(setImmediate);
  if (hero.history !== undefined) hero.fork();
  else hero.restore({ data: hero.container.getHydration().state, controlStates: hero.controlStates.slice(), outcome: { step: hero.stepId } });
  await new Promise(setImmediate);
  if (hero.epoch !== 1) throw new Error(`--epoch 1: hero.epoch is ${hero.epoch} after the landing`);
  return rig;
}

async function each(what, rig, adventure, steps = STEPS, status) {
  if (ONLY && !ONLY.includes(what)) return;
  ran++;
  const play = (step) => rig.run((data) => adventure(data, step, rig.mk));
  for (let step = 0; step < WARM; step++) await play(step);
  refused(what, rig);
  // the awaited cases say which status their last warm-up step must have (read outside the timed loop)
  if (status !== undefined) {
    const got = rig.hero.lastProposal && rig.hero.lastProposal.status;
    if (got !== status) throw new Error(`case "${what}": the last proposal is ${got}, expected ${status}`);
  }
  if (SLOTS) return slotsCase(what, rig.hero, play);
  if (BYTES) return bytesCase(what, play, steps);
  const start = now();
  for (let step = WARM; step < steps + WARM; step++) await play(step);
  say(what, (now() - start) / steps);
}

// --bytes: bytes allocated per step, as packages/crafter/bench/bench.js does it. A window whose difference is negative or above
// 96 MB, or inside which a GC ran (v8.GCProfiler), is thrown away and run again with half the steps, down to one.
async function bytesCase(what, play, steps) {
  let n = steps;
  let step = WARM;
  for (;;) {
    global.gc();
    const profiler = new v8.GCProfiler();
    profiler.start(); // after the forced gc: only what runs inside the window is counted
    const h0 = process.memoryUsage().heapUsed;
    for (const end = step + n; step < end; step++) await play(step);
    const delta = process.memoryUsage().heapUsed - h0;
    const tainted = profiler.stop().statistics.length > 0;
    if (tainted) gcTainted[what] = (gcTainted[what] || 0) + 1;
    if (!tainted && delta >= 0 && delta <= MAX_WINDOW_BYTES) {
      results[what] = delta / n;
      stepsUsed[what] = n;
      console.log(`  ${what}: ${(delta / n).toFixed(0)} B/step (${n} steps)`);
      return;
    }
    if (n === 1) {
      const err = new Error(`case "${what}": a window of one step gives ${delta} bytes${tainted ? " with a GC inside" : ""}, no figure`);
      err.gate = true;
      throw err;
    }
    n = Math.floor(n / 2);
  }
}

// --slots: no timing; 20 calls with a batch subscriber on the container of the instance.
async function slotsCase(what, hero, play) {
  let patches = 0;
  const off = hero.container.subscribe((batch) => { patches += batch.patches.length; });
  const before = hero.stepId;
  for (let step = WARM; step < WARM + SLOT_CALLS; step++) await play(step);
  off();
  results[what] = { slots: patches / SLOT_CALLS, stepsPerOp: (hero.stepId - before) / SLOT_CALLS };
  console.log(`  ${what}: slots ${results[what].slots}, stepsPerOp ${results[what].stepsPerOp}`);
}

// A2-G8 (a): a gate that measures refusals says so. Read once after the warm-up, outside the timed loop; 2.0 only (the 1.8.0
// adapter has no `hero`).
function refused(what, rig) {
  const last = rig.hero && rig.hero.lastProposal;
  if (last && last.status === "rejected") {
    const reason = last.rejected && last.rejected[0] && last.rejected[0].reason;
    const err = new Error(`case "${what}": the last proposal was rejected${reason ? ` (${reason.code})` : ""}: the gate measures refusals, not steps`);
    err.gate = true;
    throw err;
  }
  // A2-G8 (c): a gate that measures failures says so (a mutator that threw is a failed mutation, N21).
  const failed = last && last.failed && last.failed[0];
  if (failed) {
    const err = new Error(`case "${what}": the last proposal holds a failed mutation (${failed.message}): the gate measures failures, not steps`);
    err.gate = true;
    throw err;
  }
}

(async () => {
  console.info = () => {};
  console.error = () => {};
  console.warn = () => {};
  console.log(`ravioli ${lib.version}, ${NODES} nodes, ${STEPS} steps per case, warm ${WARM}, node ${process.version}`);
  if (MIXED) {
    const other = await landed(lib.make(22, false, false, undefined, true));
    // step + 1: each of the 2 000 writes differs from the value held, the first one included
    for (let step = 0; step < 2000; step++) await other.run((data) => { data.counter = step + 1; });
    if (other.hero.history.length !== 256) throw new Error(`--mixed: the history of the other rig holds ${other.hero.history.length} steps, not 256`);
    globalThis.gateMixedRig = other; // stays referenced until the process ends
  }
  let start = now();
  const rig = lib.make(NODES);
  if (BYTES || SLOTS) creationMs = now() - start;
  else say("creation", now() - start);
  await landed(rig);

  await each("root field", rig, (data, step) => {
    data.counter = step;
  });
  await each("element field", rig, (data, step) => {
    lib.item(data.list, step % Math.min(100, data.list.length)).name = `x${step}`;
  });
  await each("push / pop", rig, (data, step, mk) => {
    if (step % 2) data.list.pop();
    else data.list.push(mk({ id: -step, name: "new", tags: [], meta: { id: 0 } }));
  });
  await each("map value", rig, (data, step) => {
    data.byId.get(`k${step % Math.min(50, data.byId.size)}`).name = `y${step}`;
  });
  await each("set member of 1000 (toggle 7)", rig, (data, step) => {
    if (step % 2) data.party.delete(7);
    else data.party.add(7);
  });
  await each("step without change", rig, (data) => {
    data.counter = data.counter;
  });
  await each("list sort", rig, (data, step) => {
    data.list.sort((a, b) => (step % 2 ? a.id - b.id : b.id - a.id));
  }, SORT_STEPS);

  for (const nodes of [22, 200, 2000]) {
    const small = await landed(lib.make(nodes));
    await each(`small model of ${nodes} nodes, one field`, small, (data, step) => {
      data.counter = step;
    }, STEPS * 20);
  }
  // Extras (the review's risk on small cases): three control states, and (2.0 only) one exclusion on top.
  for (const nodes of [22, 200]) {
    const small = await landed(lib.make(nodes, true));
    await each(`small model of ${nodes} nodes, one field, 3 control states`, small, (data, step) => {
      data.counter = step;
    }, STEPS * 20);
  }
  if (LIB === "next") {
    for (const nodes of [22, 200]) {
      const small = await landed(lib.make(nodes, true, true));
      await each(`small model of ${nodes} nodes, one field, 3 control states + exclusion`, small, (data, step) => {
        data.counter = step;
      }, STEPS * 20);
    }
  }

  // Extras for the intent queue and the reactions (R3), 2.0 only (1.8.0 has no queue and no `when`); per call, not per step.
  if (LIB === "next") {
    const eachCall = async (what, rig, name, steps, hero = rig.hero) => {
      if (ONLY && !ONLY.includes(what)) return;
      ran++;
      try {
        for (let step = 0; step < WARM; step++) await rig.call(name, step);
        refused(what, rig);
        if (SLOTS) return await slotsCase(what, hero, (step) => rig.call(name, step));
        if (BYTES) return await bytesCase(what, (step) => rig.call(name, step), steps);
        const start = now();
        for (let step = WARM; step < steps + WARM; step++) await rig.call(name, step);
        say(what, (now() - start) / steps);
      } catch (e) { if (e && e.gate) throw e; failures[what] = String(e && e.message); console.log(`  ${what}: FAILED ${e && e.message}`); }
    };
    for (const nodes of [22, 2000]) {
      const q = await landed(lib.make(nodes, false, false, "queue"));
      await eachCall(`small model of ${nodes} nodes, action call, queue idle`, q, "bump", STEPS * 20);
      await eachCall(`small model of ${nodes} nodes, action called from an action (two steps per call)`, q, "outer", STEPS * 20);
    }
    // a big model, ten reactions whose `when` says no, one root field per step (compare "root field", which has one `do` reaction)
    const big = await landed(lib.make(NODES, false, false, "reactions"));
    await eachCall("big model, ten reactions whose when says no, root field", { call: (_n, step) => big.run((data) => { data.counter = step; }) }, "x", STEPS, big.hero);
    if (big.spy.fired !== 0) console.log(`  WARNING: ${big.spy.fired} reactions ran although their when says no`);
  }

  // --awaited: a plain step with journal and onError, then the same step held by one awaited reaction that returns nothing, that
  // returns a resolved promise, and that rejects (the step is undone, the model comes back).
  if (AWAITED) {
    for (const nodes of [22, 2000]) {
      for (const [kind, label, status] of [["plain-j", "plain step, journal + onError", "stepped"],
        ["aw-sync", "awaited reaction, no thenable", "stepped"], ["aw-resolved", "awaited reaction, resolved promise", "stepped"],
        ["aw-undo", "awaited reaction rejects, step undone", "undone"]]) {
        const rig = await landed(lib.make(nodes, false, false, kind));
        await each(`small model of ${nodes} nodes, one field, ${label}`, rig, (data, step) => { data.counter = step; }, STEPS * 20, status);
      }
    }
  }

  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify({
      version: lib.version, node: process.version, nodes: NODES, steps: STEPS,
      history: HISTORY === undefined ? null : HISTORY, mixed: MIXED, bytes: BYTES, slots: SLOTS,
      epoch: EPOCH ? 1 : undefined, view: VIEW || undefined, subscriber: SUBSCRIBER || undefined, noReaction: NO_REACTION || undefined,
      stepsUsed: BYTES ? stepsUsed : undefined, gcTainted: BYTES ? gcTainted : undefined, creationMs, failures, results,
    }, null, 2));
  }
  if (Object.keys(failures).length > 0) process.exitCode = 1;
  if (ONLY && ran === 0) {
    process.stderr.write(`--only matches no case: ${JSON.stringify(ONLY)} (a single name is passed as "<case>|")\n`);
    process.exitCode = 1;
  }
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
