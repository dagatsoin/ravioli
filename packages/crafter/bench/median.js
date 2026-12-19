// Median over several bench.js passes (--json files), as a Crafter / MobX / ratio table.
//   node bench/median.js <out-prefix> <pass1.json> <pass2.json> ...
// Writes <out-prefix>.json (medians) and <out-prefix>.md (table). Cases missing from some passes
// (a pass stopped early) are medianed over the passes that have them.
const fs = require("fs");
const [prefix, ...files] = process.argv.slice(2);
const runs = files.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
if (!prefix || !runs.length) { console.error("usage: median.js <out-prefix> <pass.json>..."); process.exit(1); }

const median = (xs) => {
  xs = xs.filter((x) => typeof x === "number").sort((a, b) => a - b);
  return xs.length ? xs[Math.floor(xs.length / 2)] : undefined;
};
const fmt = (ms) => (ms === undefined ? "-" : ms < 1 ? `${(ms * 1000).toFixed(1)} us` : `${ms.toFixed(2)} ms`);
const ratio = (a, b) => (a === undefined || b === undefined || b === 0 ? "-" : `${(a / b).toFixed(2)}x`);
// Target for Ravioli: at most 1.2x the reference above 20 us, at most +2 us below; sort and reverse at most 1.5x.
const verdict = (name, crafter, mobx) => {
  if (mobx !== undefined && crafter === undefined && name.startsWith("list sort")) return "n/a";
  if (crafter === undefined || mobx === undefined) return "-";
  const limit = name.startsWith("list reverse") || name.startsWith("list sort") ? mobx * 1.5 : mobx >= 0.02 ? mobx * 1.2 : mobx + 0.002;
  return crafter <= limit ? "ok" : "over";
};

const first = runs[0];
const libs = ["mobx", "crafter", "crafterSub", "crafterInv"];
const hasInv = runs.some((r) => (r.variants || []).includes("crafterInv"));
const cases = {};
for (const r of runs) for (const k of Object.keys(r.cases)) cases[k] = true;
const medians = {};
for (const k of Object.keys(cases)) {
  medians[k] = {};
  for (const lib of libs) medians[k][lib] = median(runs.map((r) => (r.cases[k] ? r.cases[k][lib] : undefined)));
}
const creation = {};
for (const lib of libs) creation[lib] = median(runs.map((r) => (r.creation ? r.creation[lib] : undefined)));
const stopped = runs.map((r) => r.stopped).filter(Boolean);

const lines = [];
lines.push(`# Crafter against MobX: ${first.nodes} nodes, ${first.steps} steps per case, median of ${runs.length} passes`);
lines.push("");
lines.push(`node ${first.node}, mobx ${first.mobx || "?"}, crafter loaded: ${first.crafter}. Time per step.`);
lines.push(`Protocol: warm ${first.warm ?? 6}, ${first.windowCount ?? (typeof first.windows === "number" ? first.windows : 1)} window(s) per pass, order ${first.rotate ? "rotated" : "fixed"}, gc ${first.gc ? "on" : "off"}. Crafter reverse: ${first.reverse ?? "n/2 swap (older run)"}; sort: ${first.sort ?? "n/a"}.`);
lines.push("Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.");
if (stopped.length) lines.push(`\nSTOPPED in ${stopped.length} pass(es): ${stopped[0]}`);
lines.push("");
// Wake counts (autorun re-runs over the timed steps) come from the first pass; they are deterministic.
const wk = (k, lib) => { const w = first.wakes && first.wakes[k] ? first.wakes[k][lib] : undefined; return w === undefined ? "-" : String(w); };
const invH = hasInv ? " Crafter + subscriber + inverse | Inv / Sub |" : "";
const invS = hasInv ? "---|---|" : "";
lines.push(`| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |${invH}`);
lines.push(`|---|---|---|---|---|---|---|---|${invS}`);
const invC = (m) => (hasInv ? ` ${fmt(m.crafterInv)} | ${ratio(m.crafterInv, m.crafterSub)} |` : "");
lines.push(`| creation | ${fmt(creation.mobx)} | ${fmt(creation.crafter)} | ${ratio(creation.crafter, creation.mobx)} | - | ${fmt(creation.crafterSub)} | ${ratio(creation.crafterSub, creation.mobx)} | - |${invC(creation)}`);
for (const k of Object.keys(medians)) {
  const m = medians[k];
  lines.push(`| ${k} | ${fmt(m.mobx)} | ${fmt(m.crafter)} | ${ratio(m.crafter, m.mobx)} | ${verdict(k, m.crafter, m.mobx)} | ${fmt(m.crafterSub)} | ${ratio(m.crafterSub, m.mobx)} | ${wk(k, "mobx")} / ${wk(k, "crafter")} / ${wk(k, "crafterSub")} |${invC(m)}`);
}
fs.writeFileSync(`${prefix}.md`, lines.join("\n") + "\n");
fs.writeFileSync(`${prefix}.json`, JSON.stringify({ nodes: first.nodes, steps: first.steps, passes: runs.length, creation, cases: medians, stopped }, null, 2));
console.log(lines.join("\n"));
