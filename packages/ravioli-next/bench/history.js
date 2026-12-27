// Time travel, lot 1: what the history keeps and what a navigation costs (TT-LOT1-GOFF 3.2, B3). The build of the lot only.
//
//   node --expose-gc history.js --pkg <build folder of ravioli-next> --mode kept|heap|nav --history <true|N|off>
//                               [--nodes 2000] [--json out.json]
//
//   kept  (M-on-1) bytes kept per step; with the history on, the JSON size and the patches of the batch of a step
//   heap  (M-on-5) the collected heap after 1 000 and after 10 000 steps (`all`: after 300 and after 600)
//   nav   (the lot's cases) a step, rewindTo, fastForward and a walk, in us; --history true
//
// The model and the first six writes are COPIED from gate.js (`plainModel`, the rig of `adapterNext().make` with no extra, and the
// bodies of the cases "root field", "element field", "push / pop", "map value", "set member of 1000 (toggle 7)", "list sort").
// The seventh, `all` (TT-LOT1-SITTING2-RULING 7), writes the `name` of every item of the list and of the map. It has its own
// step counts, and in mode `kept` with the history on the bench fails unless its batch holds one patch per item.
// Each case has its own instance.
const path = require("path");
const fs = require("fs");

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
if (MODE !== "kept" && MODE !== "heap" && MODE !== "nav") throw new Error("--mode kept | heap | nav");
if (HISTORY_ARG === undefined) throw new Error("--history true | N | off");
const HISTORY = HISTORY_ARG === "off" ? undefined : HISTORY_ARG === "true" ? true : Number(HISTORY_ARG);
if (MODE === "nav" && HISTORY !== true) throw new Error("--mode nav runs with --history true");
if (typeof global.gc !== "function") throw new Error("run node with --expose-gc");

const R = require(PKG);
const C = require(require.resolve("@warfog/crafter", { paths: [PKG] }));
const { model, list, map, set, num, str } = C;
const Meta = model("Meta", { id: num });
const Item = model("Item", { id: num, name: str, tags: list(str), meta: Meta });
const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });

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

// copied from gate.js (`adapterNext().make`, no extra)
function make() {
  const input = plainModel(NODES);
  let cur = () => {};
  const f = R.createContainer(Root)
    .addAcceptor("live", { mutator: (data) => { cur(data); } })
    .addActions({ live: () => [{ type: "live", payload: 0 }] })
    .addStepReaction({ do: () => {} });
  const hero = HISTORY === undefined ? f.create(input) : f.create(input, { history: HISTORY });
  if ((HISTORY !== undefined) !== (hero.history !== undefined)) throw new Error("history arm mismatch");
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

// a measure of refusals or failures says so (the guard of gate.js)
function guard(what, hero) {
  const last = hero.lastProposal;
  if (last && (last.status === "rejected" || (last.failed && last.failed.length))) throw new Error(`case "${what}": the last proposal was rejected or holds a failed mutation`);
}

async function kept(what) {
  const d = driver(WRITES[what]);
  const all = what === "all";
  const count = all ? 50 : what === "list sort" ? 100 : 2000;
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
      const leaves = d.hero.model.list.length + d.hero.model.byId.size;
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
async function navRig() {
  const rig = make();
  let step = 1;
  const next = (body) => { const s = step++; return rig.run((data) => body(data, s, rig.mk)); };
  for (let i = 0; i < 256; i++) await next(i % 2 ? WRITES["element field"] : WRITES["root field"]);
  if (rig.hero.history.length !== 256) throw new Error(`nav: the history holds ${rig.hero.history.length} steps, not 256`);
  return { hero: rig.hero, rootStep: () => next(WRITES["root field"]) };
}

function atHead(what, hero) {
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
    say("step, history on", ws);
  }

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

(async () => {
  console.info = () => {};
  console.error = () => {};
  console.warn = () => {};
  console.log(`ravioli-next history, mode ${MODE}, history ${HISTORY_ARG}, ${NODES} nodes, node ${process.version}`);
  const results = {};
  if (MODE === "nav") await nav(results);
  else {
    for (const what of Object.keys(WRITES)) {
      results[what] = await (MODE === "kept" ? kept : heap)(what);
      console.log(`  ${what}: ${JSON.stringify(results[what])}`);
    }
  }
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify({
      pkg: PKG, node: process.version, nodes: NODES, mode: MODE, history: HISTORY === undefined ? "off" : HISTORY, results,
    }, null, 2));
  }
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
