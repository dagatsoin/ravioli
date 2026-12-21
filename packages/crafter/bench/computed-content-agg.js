// Aggregates the passes of bench/computed-content-bench.js (one json per pass) into markdown tables.
//   node bench/computed-content-agg.js <folder of cc-p*.json> [<second folder with part C passes>]
// Each cell: median over the passes of the per-pass figure, with min-max of the passes. Ratios and deltas are the median of
// the per-pass ratios and deltas (same pass, same process), with their min-max.
const fs = require("fs");
const path = require("path");
const load = (dir) => fs.readdirSync(dir).filter((f) => /^cc-p\d+\.json$/.test(f)).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const runs = load(process.argv[2]);
const runsC = process.argv[3] ? load(process.argv[3]) : runs;
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const get = (rs, part, key, field = "ns") => rs.map((r) => ((r.results[part] || {})[key] || {})[field]).filter((v) => v !== undefined);
const stat = (rs, part, key) => { const v = get(rs, part, key); return v.length ? { med: median(v), min: Math.min(...v), max: Math.max(...v), n: v.length } : undefined; };
const us = (x) => (x >= 1e6 ? `${(x / 1e6).toFixed(2)} ms` : x >= 1e3 ? `${(x / 1e3).toFixed(1)} us` : `${x.toFixed(0)} ns`);
const cell = (s) => (s ? `${us(s.med)} (${us(s.min)}-${us(s.max)})` : "-");
const rng = (a, f) => `${f(median(a))} (${f(Math.min(...a))} to ${f(Math.max(...a))})`;
const x3 = (v) => `${v.toFixed(3)}x`;
const out = [];
out.push(`${runs.length} passes, node ${runs[0].node}`);

out.push("", "## A. Cost of the comparison: one step = write, run of the computed, reader if woken", "");
for (const kind of ["plain", "nodes"]) {
  const vars = kind === "plain" ? ["ref", "content", "mobx", "mobxStruct"] : ["ref", "content"];
  out.push(`### ${kind}`, "", `| n | case | ${vars.join(" | ")} | content - ref | content / ref | wakes ref | wakes content |`, `|---|---|${vars.map(() => "---").join("|")}|---|---|---|---|`);
  for (const n of [100, 2000, 50000]) {
    for (const which of ["equal", "first", "last", "length"]) {
      const k = (v) => `${kind} n=${n} ${which} ${v}`;
      const st = Object.fromEntries(vars.map((v) => [v, stat(runs, "A", k(v))]));
      if (!st.ref) continue;
      const pairs = runs.map((r) => { const a = r.results.A[k("content")], b = r.results.A[k("ref")]; return a && b ? [a.ns / b.ns, a.ns - b.ns] : null; }).filter(Boolean);
      const w = (v) => median(get(runs, "A", k(v), "wakesPerStep")).toFixed(2);
      out.push(`| ${n} | ${which} | ${vars.map((v) => cell(st[v])).join(" | ")} | ${rng(pairs.map((x) => x[1]), us)} | ${rng(pairs.map((x) => x[0]), x3)} | ${w("ref")} | ${w("content")} |`);
    }
  }
  out.push("");
}

const vb = ["ref", "content", "mobx", "mobxStruct"];
function scene(rs, part, title) {
  out.push(`## ${title}`, "");
  out.push(`| n | step | ${vb.join(" | ")} | content - ref | content / ref | content / mobxStruct |`, `|---|---|${vb.map(() => "---").join("|")}|---|---|---|`);
  for (const n of [2000, 50000]) {
    for (const step of ["invisible", "toggle", "swap"]) {
      const k = (v) => `scene n=${n} ${step} ${v}`;
      const st = Object.fromEntries(vb.map((v) => [v, stat(rs, part, k(v))]));
      if (!st.ref) continue;
      const pr = (a, b, f) => rs.map((x) => { const p = x.results[part][k(a)], q = x.results[part][k(b)]; return p && q ? f(p.ns, q.ns) : null; }).filter((v) => v !== null);
      out.push(`| ${n} | ${step} | ${vb.map((v) => cell(st[v])).join(" | ")} | ${rng(pr("content", "ref", (p, q) => p - q), us)} | ${rng(pr("content", "ref", (p, q) => p / q), x3)} | ${rng(pr("content", "mobxStruct", (p, q) => p / q), x3)} |`);
    }
  }
  out.push("", `Runs per step (median over the passes), as computed \`visible\` / dependent / autorun over visible / autorun over dependent:`, "");
  out.push(`| n | step | ${vb.join(" | ")} |`, `|---|---|${vb.map(() => "---").join("|")}|`);
  for (const n of [2000, 50000]) {
    for (const step of ["invisible", "toggle", "swap"]) {
      const row = vb.map((v) => {
        const k = `scene n=${n} ${step} ${v}`;
        const f = (name) => median(rs.map((r) => ((r.results[part] || {})[k] || { runsPerStep: {} }).runsPerStep[name]).filter((x) => x !== undefined)).toFixed(2);
        return `${f("visible")} / ${f("dep")} / ${f("readerA")} / ${f("readerB")}`;
      });
      out.push(`| ${n} | ${step} | ${row.join(" | ")} |`);
    }
  }
  out.push("");
}
scene(runs, "B", "B. visibleEnemies scene, light readers: ns per step (an autorun over `visible`, a dependent computed, an autorun over it)");
if (runsC.some((r) => Object.keys(r.results.C || {}).length)) scene(runsC, "C", `C. visibleEnemies scene, heavy display reader (JSON of the visible ones), ${runsC.length} passes`);
console.log(out.join("\n"));
