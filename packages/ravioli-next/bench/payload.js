// A2-G6 / A2-G8 (b), the large payload: the walk of a mutation (`plainFault`, A2-P6) against `JSON.stringify` of the same mutation.
//
//   node payload.js --pkg <build folder of ravioli-next: index.js and plain-data.js> [--passes 10] [--windows 7] [--reps 300]
//                   [--steps 300] [--warm 300] [--json out.json]
//
// Cases of A2-G6:
//   1  a mutation whose payload is 1 000 objects { id, name, x }
//   2  a mutation whose payload is 1 000 objects { id, name, tags: ['a'] }
//   3  a mutation whose payload is an array of 10 000 numbers
//   4  a step whose payload is a number
// For 1 to 3 (the criterion): `plainFault` time over `JSON.stringify` time of the same mutation, both in one process, in windows
// that alternate; one process per pass (this file starts them itself), 10 passes: the verdict is the MEDIAN of the 10 ratios at or
// under 1.00 in each case, else the line says "BLOCKS" (the lot goes back to the arbiter with the figures).
// For 1 to 4: the step (us per step: one action, one acceptor, one reaction that does nothing), printed for the report against the
// parent. Case 4 is not a ratio: it is "no LOSS against alpha.1" (A2-G5). It is run on TWO builds, one process per build and per
// pass, the builds alternating, and read by the aggregator of the gate:
//     node payload.js --pkg <alpha.1 build> --json a1-<i>.json   (no plain-data.js there: the steps only)
//     node payload.js --pkg <alpha.2 build> --json a2-<i>.json
// and the keys "step, 4 a number" of the two sets of files are compared with the rule of A2-G5 (median ratio above 1.05 with ranges
// that do not overlap, run again alone over 14 passes). `--passes 1` gives one such file per call.
// The build folder is the one the other benches take (gate.js): it holds index.js, and `@warfog/crafter` resolves from it. This file
// is the one place of the benches that knows an internal file (`plain-data.js`); no export is added for it. Run it with
// `node --expose-gc` for steadier windows, under the machine's lock for the gate protocol.
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
if (opt("--pkg") === undefined) throw new Error("--pkg <build folder of ravioli-next>");
const PKG = path.resolve(opt("--pkg"));
const PASSES = Number(opt("--passes", 10));
const WINDOWS = Number(opt("--windows", 7));
const REPS = Number(opt("--reps", 300));
const STEPS = Number(opt("--steps", 300));
const WARM = Number(opt("--warm", 300));
const JSON_OUT = opt("--json", undefined);
const CHILD = args.includes("--child");

const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const now = () => Number(process.hrtime.bigint()) / 1e3; // us

const flat = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: "n" + i, x: i * 2 }));
const tagged = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: "n" + i, tags: ["a"] }));
const numbers = Array.from({ length: 10000 }, (_, i) => i);
const CASES = [
  ["1, 1000 flat objects", flat],
  ["2, 1000 objects with one tags array each", tagged],
  ["3, an array of 10000 numbers", numbers],
  ["4, a number", 1],
];

function loadWalk() {
  try { return require(path.join(PKG, "plain-data.js")).plainFault; } catch (e) { return undefined; }
}

// One pass, in this process: the steps, then per case the windows of JSON.stringify and of plainFault, alternating.
async function pass() {
  const R = require(PKG);
  const C = require(require.resolve("@warfog/crafter", { paths: [PKG] }));
  const Root = C.model("Root", { counter: C.num });
  const plainFault = loadWalk();
  console.info = () => {};
  const out = { step: {}, stringify: {}, walk: {}, ratio: {} };
  for (const [name, payload] of CASES) {
    const hero = R.createContainer(Root)
      .addAcceptor("live", { mutator: (data, p) => { data.counter = typeof p === "number" ? p : p.length; } })
      .addActions({ live: (p) => [{ type: "live", payload: p }] })
      .addStepReaction({ do: () => {} })
      .create({ counter: 0 });
    for (let i = 0; i < WARM; i++) await hero.actions.live(payload);
    // a case that measures refusals says so (A2-G8 (a), the same rule as gate.js)
    if (hero.lastProposal && hero.lastProposal.status === "rejected") throw new Error(`case ${name}: the last proposal was rejected`);
    const ws = [];
    for (let w = 0; w < WINDOWS; w++) {
      if (global.gc) global.gc();
      const t = now();
      for (let i = 0; i < STEPS; i++) await hero.actions.live(payload);
      ws.push((now() - t) / STEPS);
    }
    out.step[name] = med(ws);
  }
  if (!plainFault) return out; // a build without the walk: the steps only
  let sink = 0;
  for (const [name, payload] of CASES.slice(0, 3)) {
    const mutation = { type: "live", payload };
    for (let i = 0; i < REPS / 5; i++) { sink += plainFault(mutation) === undefined ? 0 : 1; sink += JSON.stringify(mutation).length; }
    const js = [], pf = [];
    for (let w = 0; w < WINDOWS; w++) {
      if (global.gc) global.gc();
      let t = now();
      for (let i = 0; i < REPS; i++) sink += JSON.stringify(mutation).length;
      js.push((now() - t) / REPS);
      if (global.gc) global.gc();
      t = now();
      for (let i = 0; i < REPS; i++) sink += plainFault(mutation) === undefined ? 0 : 1;
      pf.push((now() - t) / REPS);
    }
    out.stringify[name] = med(js);
    out.walk[name] = med(pf);
    out.ratio[name] = med(pf) / med(js);
  }
  out.sink = sink;
  return out;
}

async function main() {
  const passes = [];
  for (let i = 0; i < PASSES; i++) {
    // one process per pass: a child of this file, which prints its pass as one line of JSON
    const raw = execFileSync(process.execPath, [...(global.gc ? ["--expose-gc"] : []), __filename, "--child", "--pkg", PKG, "--windows", String(WINDOWS), "--reps", String(REPS), "--steps", String(STEPS), "--warm", String(WARM)], { encoding: "utf8", maxBuffer: 1 << 26 });
    passes.push(JSON.parse(raw.trim().split("\n").pop()));
  }
  const walked = passes.every((p) => Object.keys(p.ratio).length > 0);
  console.log(`ravioli-next ${PKG}, node ${process.version}, ${PASSES} passes of ${WINDOWS} windows`);
  const results = {};
  for (const [name] of CASES) {
    const step = med(passes.map((p) => p.step[name]));
    results[`step, ${name}`] = step / 1000; // ms, as gate.js does
    console.log(`  step, case ${name}: ${step.toFixed(1)} us/step [${Math.min(...passes.map((p) => p.step[name])).toFixed(1)} - ${Math.max(...passes.map((p) => p.step[name])).toFixed(1)}]`);
  }
  let blocked = false;
  if (!walked) {
    console.log("  no plain-data.js in this build: the steps only (the parent's side of the report)");
  } else {
    for (const [name] of CASES.slice(0, 3)) {
      const ratios = passes.map((p) => p.ratio[name]);
      const r = med(ratios);
      const verdict = r <= 1.0 ? "ok" : "BLOCKS";
      if (r > 1.0) blocked = true;
      console.log(`  case ${name}: walk ${med(passes.map((p) => p.walk[name])).toFixed(1)} us, JSON.stringify ${med(passes.map((p) => p.stringify[name])).toFixed(1)} us, ratio ${r.toFixed(2)} [${Math.min(...ratios).toFixed(2)} - ${Math.max(...ratios).toFixed(2)}] vs <= 1.00: ${verdict}`);
      results[`ratio, ${name}`] = r;
    }
    console.log(blocked ? "VERDICT A2-G6: BLOCKS (a ratio above 1.00: back to the arbiter with these figures)" : "VERDICT A2-G6: ok (every median ratio at or under 1.00)");
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ pkg: PKG, node: process.version, results }, null, 2));
  if (blocked) process.exitCode = 2;
}

if (CHILD) {
  pass().then((o) => { console.log(JSON.stringify(o)); }).catch((e) => { console.log("FAILED", e); process.exit(1); });
} else {
  main().catch((e) => { console.log("FAILED", e); process.exit(1); });
}
