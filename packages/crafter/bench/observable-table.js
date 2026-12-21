// Table of observable-run.sh results: node bench/observable-table.js <folder with the json files>
// Median over the passes of the per-pass medians, ns per op; ratios observable / mobx and observable / declared;
// the range of the passes in brackets for observable.
const fs = require("fs");
const dir = process.argv[2];
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const data = {}; // [n][r][variant][case] -> [per-pass ns]
const passes = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  const k = `${j.nodes}/${j.readers}`;
  ((data[k] ||= {})[j.variant] ||= {});
  passes[`${k}/${j.variant}`] = (passes[`${k}/${j.variant}`] || 0) + 1;
  for (const [c, v] of Object.entries(j.cases)) (data[k][j.variant][c] ||= []).push(v.ns);
}
const order = ["create", "read field", "write field", "push / pop", "map set", "pending first write", "add key", "read added key", "keys(obj)", "remove key", "add + remove key, same step", "add key then remove, two steps"];
const fmt = (a) => (a ? median(a).toFixed(0) : "-");
const ratio = (a, b) => (a && b ? (median(a) / median(b)).toFixed(2) : "-");
for (const k of Object.keys(data).sort((a, b) => Number(a.split("/")[0]) - Number(b.split("/")[0]) || a.localeCompare(b))) {
  const [n, r] = k.split("/");
  const d = data[k];
  const np = ["mobx", "observable", "declared"].map((v) => `${v} ${passes[`${k}/${v}`] || 0}`).join(", ");
  console.log(`\n### n = ${n}, ${r === "1" ? "one reader per object" : "no reader"} (passes: ${np})\n`);
  console.log("| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |");
  console.log("|---|---|---|---|---|---|---|");
  for (const c of order) {
    const m = d.mobx?.[c], o = d.observable?.[c], s = d.declared?.[c];
    if (!m && !o && !s) continue;
    const range = o ? `${Math.min(...o).toFixed(0)}..${Math.max(...o).toFixed(0)}` : "-";
    console.log(`| ${c} | ${fmt(m)} | ${fmt(o)} | ${range} | ${fmt(s)} | ${ratio(o, m)} | ${ratio(o, s)} |`);
  }
}
