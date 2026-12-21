// Counts the deoptimizations of node --trace-deopt logs written by `mixed-run.sh <build> <out> <bench> 1 --trace-deopt`.
//   node bench/mixed-deopt.js <folder with deopt-<set>-<mode>.log>
// Counts, not raw logs: per set and mode the number of bailouts (eager, lazy, soft), the number of distinct functions, the
// counts for the watched functions (pub, link, $check, setters, fromWire, slotFromWire, fieldOf, path), the reasons, and
// the top functions. A "setter" is any function whose name starts with set or is an accessor of a model field.
const fs = require("fs");
const dir = process.argv[2];
const WATCH = ["pub", "link", "$check", "fromWire", "slotFromWire", "fieldOf", "path", "setLink", "emit", "emitLeaves", "emitTree", "hasNet", "keysChanged"];
const files = fs.readdirSync(dir).filter((f) => /^deopt-.+-(none|warm|interleave)\.log$/.test(f)).sort();
const sets = {};
for (const f of files) {
  const [, set, mode] = /^deopt-(.+)-(none|warm|interleave)\.log$/.exec(f);
  const txt = fs.readFileSync(`${dir}/${f}`, "utf8");
  const byFn = {}, reasons = {}, kinds = {};
  let total = 0;
  for (const line of txt.split("\n")) {
    const m = /\[bailout \(kind: ([\w-]+), reason: ([^)]*)\): begin\. deoptimizing 0x[0-9a-f]+ <JSFunction ([^ >(]*)/.exec(line);
    if (!m) continue;
    total++;
    kinds[m[1]] = (kinds[m[1]] || 0) + 1;
    reasons[m[2]] = (reasons[m[2]] || 0) + 1;
    const fn = m[3] || "(anonymous)";
    byFn[fn] = (byFn[fn] || 0) + 1;
  }
  (sets[set] ||= {})[mode] = { total, kinds, reasons, byFn };
}
const fmt = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(", ");
for (const [set, modes] of Object.entries(sets)) {
  console.log(`\n### ${set} (n = 2 000, one process per mode)\n`);
  console.log("| | none | warm | interleave |");
  console.log("|---|---|---|---|");
  const M = ["none", "warm", "interleave"];
  console.log(`| bailouts | ${M.map((m) => modes[m]?.total ?? "-").join(" | ")} |`);
  console.log(`| distinct functions | ${M.map((m) => (modes[m] ? Object.keys(modes[m].byFn).length : "-")).join(" | ")} |`);
  const names = new Set(WATCH);
  for (const m of M) for (const k of Object.keys(modes[m]?.byFn || {})) if (/^(set|get)\b|^set[A-Z$_]|^\$set/.test(k)) names.add(k);
  for (const w of names) {
    const c = M.map((m) => modes[m]?.byFn[w] || 0);
    if (c.some((x) => x > 0)) console.log(`| ${w} | ${c.join(" | ")} |`);
  }
  for (const m of M) if (modes[m]) console.log(`\n${m}: kinds ${fmt(modes[m].kinds, 4)}; top reasons ${fmt(modes[m].reasons, 4)}; top functions ${fmt(modes[m].byFn, 8)}`);
}
