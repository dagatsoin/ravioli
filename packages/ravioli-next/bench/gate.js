// Ravioli speed gate, the step cases of `_perf-ravioli/pas.js` (themselves the model of `packages/ravioli/bench/costs.js`),
// run on Ravioli 1.8.0 or on Ravioli 2.0 (ravioli-next) with the same model, the same actions and the same readers.
//
//   node gate.js --lib 18   --pkg <ravioli package folder, with dist/>     [options]
//   node gate.js --lib next --pkg <build folder holding index.js of ravioli-next> [options]
//
// Options: --steps N (default 1000) --sort-steps N (default = steps) --nodes N (default 2000) --json file
//          --warm N (warm-up steps per case, default 5 as in pas.js) --only "name,name"
//
// What is measured is what pas.js measures: one step through the action `live`, which runs the adventure in the acceptor
// `live`, with one step reaction that does nothing; per case, the mean time of `steps` steps after `warm` steps.
// 1.8.0: `await hero.attempt.live(fn)`; 2.0: `await hero.actions.live(fn)`, the action proposing the mutation `live`.
// Differences that the 2.0 API forces, and nothing else: the schema is written as a Crafter schema; a pushed element is
// made by `container.create`; the Set holds numbers and the case toggles member 7 (Crafter sets hold only str, num, bool;
// same change for 1.8.0); the reaction is not awaited (R4 is not there).
const path = require("path");
const fs = require("fs");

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
  return {
    version: "ravioli-next",
    // A2-G8 (c): a Crafter list gives its element by `.at(i)`; `list[i]` is undefined on 2.0
    item: (list, i) => list.at(i),
    // extra (2.0 only, the intent queue and reactions of R3): "queue" adds the actions `bump` and `outer` (which calls `inner`
    // from its action function); "reactions" adds ten reactions whose `when` says no (each `do` counts, to prove none ran).
    make(nodes, cs, exclusion, extra) {
      const input = plainModel(nodes);
      let hero;
      const spy = { fired: 0 };
      // A2-G8 (a): the adventure (a function) can not travel in a payload (NOT_SERIALISABLE, A2-P6). It is kept aside here,
      // `run` sets it before the call, and the action proposes the payload 0. One step and one acceptor per call, as before.
      // The acceptor reads a variable outside it, against A2-D1, on purpose: the bench measures a step, it is not an application.
      let cur = () => {};
      let f = R.createContainer(Root)
        .addAcceptor("live", { mutator: (data) => { cur(data); } })
        .addActions({ live: () => [{ type: "live", payload: 0 }] })
        .addStepReaction({ do: () => {} });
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
      if (cs) {
        f = f.addControlState("EVEN", ({ data }) => data.counter % 2 === 0)
          .addControlState("ODD", ({ data }) => data.counter % 2 === 1)
          .addControlState("BIG", ({ data }) => data.counter > 100);
        if (exclusion) f = f.addExclusion(["EVEN", "ODD"]);
      }
      hero = f.create(input);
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

async function each(what, rig, adventure, steps = STEPS) {
  if (ONLY && !ONLY.includes(what)) return;
  const play = (step) => rig.run((data) => adventure(data, step, rig.mk));
  for (let step = 0; step < WARM; step++) await play(step);
  refused(what, rig);
  const start = now();
  for (let step = WARM; step < steps + WARM; step++) await play(step);
  say(what, (now() - start) / steps);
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
  let start = now();
  const rig = lib.make(NODES);
  say("creation", now() - start);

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
    const small = lib.make(nodes);
    await each(`small model of ${nodes} nodes, one field`, small, (data, step) => {
      data.counter = step;
    }, STEPS * 20);
  }
  // Extras (the review's risk on small cases): three control states, and (2.0 only) one exclusion on top.
  for (const nodes of [22, 200]) {
    const small = lib.make(nodes, true);
    await each(`small model of ${nodes} nodes, one field, 3 control states`, small, (data, step) => {
      data.counter = step;
    }, STEPS * 20);
  }
  if (LIB === "next") {
    for (const nodes of [22, 200]) {
      const small = lib.make(nodes, true, true);
      await each(`small model of ${nodes} nodes, one field, 3 control states + exclusion`, small, (data, step) => {
        data.counter = step;
      }, STEPS * 20);
    }
  }

  // Extras for the intent queue and the reactions (R3), 2.0 only (1.8.0 has no queue and no `when`); per call, not per step.
  if (LIB === "next") {
    const eachCall = async (what, rig, name, steps) => {
      if (ONLY && !ONLY.includes(what)) return;
      try {
        for (let step = 0; step < WARM; step++) await rig.call(name, step);
        refused(what, rig);
        const start = now();
        for (let step = WARM; step < steps + WARM; step++) await rig.call(name, step);
        say(what, (now() - start) / steps);
      } catch (e) { if (e && e.gate) throw e; console.log(`  ${what}: FAILED ${e && e.message}`); }
    };
    for (const nodes of [22, 2000]) {
      const q = lib.make(nodes, false, false, "queue");
      await eachCall(`small model of ${nodes} nodes, action call, queue idle`, q, "bump", STEPS * 20);
      await eachCall(`small model of ${nodes} nodes, action called from an action (two steps per call)`, q, "outer", STEPS * 20);
    }
    // a big model, ten reactions whose `when` says no, one root field per step (compare "root field", which has one `do` reaction)
    const big = lib.make(NODES, false, false, "reactions");
    await eachCall("big model, ten reactions whose when says no, root field", { call: (_n, step) => big.run((data) => { data.counter = step; }) }, "x", STEPS);
    if (big.spy.fired !== 0) console.log(`  WARNING: ${big.spy.fired} reactions ran although their when says no`);
  }

  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify({ version: lib.version, node: process.version, nodes: NODES, steps: STEPS, results }, null, 2));
  }
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
