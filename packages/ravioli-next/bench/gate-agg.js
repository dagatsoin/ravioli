// Median and min-max of the passes of gate.js, 1.8.0 against 2.0, with the verdict of the speed gate (SPLIT-LOTS 4.6):
// at most 1.2 x 1.8.0 on a case above 20 us, at most +2 us below (the 1.8.0 median decides which rule applies).
//
//   node gate-agg.js <folder with v180-<i>.json and r2-<i>.json>   -> a markdown table on the standard output
const fs = require("fs");
const path = require("path");
const dir = process.argv[2];
const load = (prefix) => fs.readdirSync(dir).filter((f) => f.startsWith(prefix + "-") && f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const a = load("v180");
const b = load("r2");
const stat = (runs, k) => {
  const xs = runs.map((r) => r.results[k]).filter((x) => typeof x === "number").sort((x, y) => x - y);
  if (!xs.length) return undefined;
  return { med: xs[Math.floor(xs.length / 2)], min: xs[0], max: xs[xs.length - 1], n: xs.length };
};
const us = (ms) => (ms * 1000);
const f = (x) => (x < 100 ? x.toFixed(1) : x.toFixed(0));
console.log(`Passes: 1.8.0 ${a.length}, R2 ${b.length}; ${a[0].nodes} nodes, ${a[0].steps} steps per case; values in us per step (median [min - max]).\n`);
console.log("| case | 1.8.0 | R2 | R2 / 1.8.0 | R2 - 1.8.0 | rule | verdict |");
console.log("|---|---|---|---|---|---|---|");
for (const k of Object.keys(a[0].results)) {
  const x = stat(a, k);
  const y = stat(b, k);
  if (!y) { console.log(`| ${k} | ${f(us(x.med))} [${f(us(x.min))} - ${f(us(x.max))}] | n/a | | | | not measured in R2 |`); continue; }
  if (k === "creation") { // measured in ms: reported, not judged
    console.log(`| creation (ms) | ${x.med.toFixed(0)} [${x.min.toFixed(0)} - ${x.max.toFixed(0)}] | ${y.med.toFixed(0)} [${y.min.toFixed(0)} - ${y.max.toFixed(0)}] | ${(y.med / x.med).toFixed(2)}x | | | info |`);
    continue;
  }
  const m18 = us(x.med), m2 = us(y.med);
  const ratio = m2 / m18, diff = m2 - m18;
  const big = m18 > 20;
  let ok = big ? ratio <= 1.2 : diff <= 2;
  let verdict = ok ? "PASS" : "FAIL";
  // a fail whose ranges overlap is flagged, not hidden
  if (!ok && y.min >= 0 && us(y.min) <= us(x.max)) verdict += " (ranges overlap)";
  console.log(`| ${k} | ${f(m18)} [${f(us(x.min))} - ${f(us(x.max))}] | ${f(m2)} [${f(us(y.min))} - ${f(us(y.max))}] | ${ratio.toFixed(2)}x | ${diff >= 0 ? "+" : ""}${f(diff)} us | ${big ? "<= 1.2x" : "<= +2 us"} | ${verdict} |`);
}
