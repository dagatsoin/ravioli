// Aggregates bench/mixed-run.sh results: per case, declared-only process (none) against warm and interleave.
//   node bench/mixed-agg.js <folder with the json files> [--all]
// Per case: median over the passes of each mode, range of the passes, ratio mode / none, and the judge's verdict:
// LOSS when the ratio is above 1.05 and the ranges do not overlap (min of the mode above max of none), slow? above 1.05
// with overlap, gain at 0.90 or less without overlap, else ok. Without --all only the cases that are not ok are listed.
const fs = require("fs");
const dir = process.argv[2];
const ALL = process.argv.includes("--all");
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const data = {}; // key -> mode -> [per-pass values] (us; hydration: ms)
for (const f of fs.readdirSync(dir).filter((x) => /-p\d+\.json$/.test(x) && !x.startsWith("deopt-"))) {
  const m = /^(.+)-n(\d+)-(none|warm|interleave)-p(\d+)\.json$/.exec(f);
  if (!m) continue;
  const [, set, n, mode] = m;
  const j = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  if (set === "hydration") {
    ((data[`n=${n} hydration (ms per world)`] ||= {})[mode] ||= []).push(j.ms);
    continue;
  }
  for (const [name, byVar] of Object.entries(j.cases)) {
    for (const [variant, ms] of Object.entries(byVar)) {
      if (typeof ms !== "number") continue;
      ((data[`n=${n} ${set}: ${name.replace(" [0 readers]", "")} (${variant}, us)`] ||= {})[mode] ||= []).push(set === "hydration" ? ms : ms * 1000);
    }
  }
}
const verdict = (r, a, b) => (r > 1.05 ? (Math.min(...a) > Math.max(...b) ? "LOSS" : "slow?") : r <= 0.9 && Math.max(...a) < Math.min(...b) ? "gain" : "ok");
const rows = [];
const count = { warm: {}, interleave: {} };
for (const [k, d] of Object.entries(data)) {
  if (!d.none) continue;
  const row = { k, none: med(d.none), nNone: d.none.length, rng: `${Math.min(...d.none).toFixed(2)}..${Math.max(...d.none).toFixed(2)}` };
  for (const mode of ["warm", "interleave"]) {
    if (!d[mode]) continue;
    const r = med(d[mode]) / row.none;
    const v = verdict(r, d[mode], d.none);
    row[mode] = { v: med(d[mode]), r, verdict: v, rng: `${Math.min(...d[mode]).toFixed(2)}..${Math.max(...d[mode]).toFixed(2)}` };
    count[mode][v] = (count[mode][v] || 0) + 1;
  }
  rows.push(row);
}
console.log(`cases: ${rows.length}; verdicts warm ${JSON.stringify(count.warm)}, interleave ${JSON.stringify(count.interleave)}\n`);
console.log("| case | none | range | warm | ratio | verdict | interleave | ratio | verdict |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const r of rows) {
  const w = r.warm, i = r.interleave;
  if (!ALL && (!w || w.verdict === "ok") && (!i || i.verdict === "ok")) continue;
  console.log(`| ${r.k} | ${r.none.toFixed(2)} | ${r.rng} | ${w ? w.v.toFixed(2) : "-"} | ${w ? w.r.toFixed(3) + "x" : "-"} | ${w ? w.verdict : "-"} | ${i ? i.v.toFixed(2) : "-"} | ${i ? i.r.toFixed(3) + "x" : "-"} | ${i ? i.verdict : "-"} |`);
}
console.log(`\npasses per mode (first case): ${Object.entries(Object.values(data)[0]).map(([m, a]) => m + " " + a.length).join(", ")}`);
