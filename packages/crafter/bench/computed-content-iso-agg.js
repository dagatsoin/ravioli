// Aggregates the iso-<variant>-r<N>.json files of bench/computed-content-iso.sh: one variant per process.
//   node bench/computed-content-iso-agg.js <folder>
const fs = require("fs");
const path = require("path");
const dir = process.argv[2];
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rows = {};
for (const f of fs.readdirSync(dir).filter((x) => /^iso-.*\.json$/.test(x))) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  for (const [k, v] of Object.entries(j.results.B)) (rows[k] = rows[k] || []).push(v.ns);
}
const ms = (x) => `${(x / 1e6).toFixed(2)} ms`;
console.log("| case | processes | median (min-max) |", "\n|---|---|---|");
for (const k of Object.keys(rows).sort()) console.log(`| ${k} | ${rows[k].length} | ${ms(median(rows[k]))} (${ms(Math.min(...rows[k]))}-${ms(Math.max(...rows[k]))}) |`);
