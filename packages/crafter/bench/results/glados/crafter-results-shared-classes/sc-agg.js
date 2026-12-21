// node sc-agg.js <dir> : markdown tables, before / step1 / step2, per protocol, mode (separate | mixed) and column.
const fs = require("fs");
const dir = process.argv[2];
const VERS = ["before", "step1", "step2"];
const data = {}; // tag -> mode -> version -> [json]
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^(main-n\d+|sort-n\d+)-(mobx|crafter|crafterSub|mixed)-(before|step1|step2)-p(\d+)\.json$/);
  if (!m) continue;
  let j;
  try { j = JSON.parse(fs.readFileSync(dir + "/" + f, "utf8")); } catch (e) { continue; }
  (((data[m[1]] = data[m[1]] || {})[m[2]] = data[m[1]][m[2]] || {})[m[3]] = data[m[1]][m[2]][m[3]] || []).push(j);
}
const med = (xs) => { xs = xs.filter((x) => typeof x === "number").sort((a, b) => a - b); return xs.length ? xs[Math.floor(xs.length / 2)] : undefined; };
const fmt = (ms) => (ms === undefined ? "-" : ms < 1 ? `${(ms * 1000).toFixed(2)} us` : `${ms.toFixed(2)} ms`);
const verdictTxt = [];
for (const tag of Object.keys(data).sort()) {
  const per = data[tag];
  const keys = {};
  for (const mode of Object.keys(per)) for (const v of VERS) for (const j of per[mode][v] || []) for (const k of Object.keys(j.cases)) keys[k] = true;
  const vals = (mode, v, k, lib) => ((per[mode] || {})[v] || []).map((j) => j.cases[k] && j.cases[k][lib]).filter((x) => typeof x === "number");
  for (const [label, col, getMode] of [
    ["separate, crafter", "crafter", "crafter"],
    ["separate, crafterSub", "crafterSub", "crafterSub"],
    ["mixed, crafter", "crafter", "mixed"],
    ["mixed, crafterSub", "crafterSub", "mixed"],
  ]) {
    console.log(`\n### ${tag}, ${label} (passes per version: ${VERS.map((v) => ((per[getMode] || {})[v] || []).length).join("/")})\n`);
    console.log("| case | MobX | before | step1 | step2 | step1/before | step2/before | note |");
    console.log("|---|---|---|---|---|---|---|---|");
    for (const k of Object.keys(keys)) {
      const mobxMode = getMode === "mixed" ? "mixed" : "mobx";
      const mobx = med(VERS.flatMap((v) => vals(mobxMode, v, k, "mobx")));
      const row = VERS.map((v) => vals(getMode, v, k, col));
      const [b, s1, s2] = row.map(med);
      const r = (a) => (a === undefined || !b ? "-" : (a / b).toFixed(2) + "x");
      let note = "";
      for (const [nm, xs, m] of [["step1", row[1], s1], ["step2", row[2], s2]]) {
        if (m === undefined || b === undefined) continue;
        const noOverlap = Math.min(...xs) > Math.max(...row[0]);
        if (m > b * 1.05 && noOverlap) { note += `${nm} LOSS ${(((m / b) - 1) * 100).toFixed(0)}% `; verdictTxt.push(`${tag} ${label} ${k}: ${nm} ${fmt(b)} -> ${fmt(m)}`); }
        else if (m > b * 1.05) note += `${nm} +${(((m / b) - 1) * 100).toFixed(0)}% (passes overlap) `;
        const noOv2 = Math.max(...xs) < Math.min(...row[0]);
        if (m < b * 0.95 && noOv2) note += `${nm} gain `;
      }
      const raw = (xs) => xs.map((x) => (x < 1 ? (x * 1000).toFixed(1) + "u" : x.toFixed(2) + "m")).join(",");
      console.log(`| ${k} | ${fmt(mobx)} | ${fmt(b)} | ${fmt(s1)} | ${fmt(s2)} | ${r(s1)} | ${r(s2)} | ${note}[${raw(row[0])} / ${raw(row[1])} / ${raw(row[2])}] |`);
    }
  }
}
// creation
console.log("\n### creation (ms, median over passes and protocols)\n");
for (const tag of Object.keys(data).sort()) for (const mode of ["crafter", "crafterSub", "mixed"]) {
  const cells = VERS.map((v) => fmt(med(((data[tag][mode] || {})[v] || []).map((j) => j.creation && (j.creation.crafter || j.creation.crafterSub)))));
  console.log(`- ${tag} ${mode}: before ${cells[0]}, step1 ${cells[1]}, step2 ${cells[2]}`);
}
// multi
console.log("\n### K containers\n");
const multi = {};
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^multi-K(\d+)-(before|step1|step2)-p(\d+)\.txt$/);
  if (!m) continue;
  const t = fs.readFileSync(dir + "/" + f, "utf8").match(/median ([\d.]+) us/);
  if (t) ((multi[m[1]] = multi[m[1]] || {})[m[2]] = multi[m[1]][m[2]] || []).push(Number(t[1]));
}
for (const K of Object.keys(multi).sort((a, b) => a - b)) console.log(`- K=${K}: ` + VERS.map((v) => `${v} ${(multi[K][v] || []).join("/")} us`).join(", "));
console.log("\n### LOSSES (>5 %, passes do not overlap)\n");
console.log(verdictTxt.length ? verdictTxt.map((s) => "- " + s).join("\n") : "none");
