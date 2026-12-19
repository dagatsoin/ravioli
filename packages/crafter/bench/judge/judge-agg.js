#!/usr/bin/env node
// judge-agg.js: aggregate the result folder of judge.sh into a verdict per case.
//   node bench/judge/judge-agg.js <dir> [--aa] [--passes K] [--threshold 0.05] [--witness]
// For every case (set, n, variant, name): the median over passes of the figure of each build, the range of the
// passes (min .. max), the ratio after / before, and a verdict:
//   LOSS     ratio above 1 + threshold AND the ranges do not overlap (min after > max before): the lot fails
//   gain     ratio at most 0.90 AND the ranges do not overlap (max after < min before)
//   slow?    ratio above 1 + threshold but the ranges overlap (not a loss by the rule; look at it)
//   ok       anything else
// A figure is one pass: the median of the windows of one bench process (us per step, or us per 100 reads, or
// us per batch; world creation in ms). Only passes present for BOTH builds are used.
// --aa: the two builds are the same commit. Prints the noise analysis: for k = 2..P passes, over every subset of k
//   passes (and with before / after swapped), how often a case shows |ratio - 1| above the threshold or a false LOSS,
//   and the smallest k that makes every case quiet. --passes K restricts to the first K passes.
const fs = require("fs");
const args = process.argv.slice(2);
const dir = args.find((a, i) => !a.startsWith("--") && !(i > 0 && ["--passes", "--threshold"].includes(args[i - 1])));
const opt = (n, f) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : f; };
const AA = args.includes("--aa");
const MAXP = Number(opt("--passes", 0)) || Infinity;
const T = Number(opt("--threshold", 0.05));
if (!dir) { console.error("usage: judge-agg.js <dir> [--aa] [--passes K] [--threshold 0.05]"); process.exit(2); }

// ---- load -------------------------------------------------------------------------------------------------
const cases = new Map(); // id -> {set, n, variant, name, unit, before: {p: v}, after: {p: v}}
const CREATION_SETS = ["main", "sub-main", "inv-main"];
function add(id, meta, label, p, v) {
  if (typeof v !== "number" || !isFinite(v)) return;
  let c = cases.get(id);
  if (!c) cases.set(id, (c = { ...meta, before: {}, after: {} }));
  c[label][p] = v;
}
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^(.+)-n(\d+)-(before|after)-p(\d+)\.json$/);
  if (!m) continue;
  const [, set, nStr, label, pStr] = m;
  const n = Number(nStr), p = Number(pStr);
  if (p > MAXP) continue;
  let j;
  try { j = JSON.parse(fs.readFileSync(dir + "/" + f, "utf8")); } catch (e) { continue; }
  for (const key of Object.keys(j.cases || {})) {
    const name = key.replace(/ \[0 readers\]$/, "");
    for (const variant of Object.keys(j.cases[key])) {
      add(`${set}|${n}|${variant}|${name}`, { set, n, variant, name, unit: "ms" }, label, p, j.cases[key][variant]);
    }
  }
  if (CREATION_SETS.includes(set)) {
    for (const variant of Object.keys(j.creation || {})) {
      add(`${set}|${n}|${variant}|world creation`, { set, n, variant, name: "world creation", unit: "ms-abs" }, label, p, j.creation[variant]);
    }
  }
}

// ---- reorder bench (jsonl of bench/reorder): every figure becomes a case; us -> ms, bytes stay bytes ---------
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^(rord-[a-z-]+)-n0-(before|after)-p(\d+)\.jsonl$/);
  if (!m) continue;
  const [, set, label, pStr] = m;
  const p = Number(pStr);
  if (p > MAXP) continue;
  for (const l of fs.readFileSync(dir + "/" + f, "utf8").split("\n")) {
    if (!l.startsWith("{")) continue;
    let x;
    try { x = JSON.parse(l); } catch (e) { continue; }
    if (x.error || x.unpatchable) continue;
    if (set === "rord-sizes") {
      if (x.bytes === undefined) continue;
      const base = `${x.name} n=${x.nodes} inverse=${x.inverse}`;
      add(`${set}|0|bytes|${base} bytes`, { set, n: 0, variant: "bytes", name: `${base} bytes`, unit: "bytes" }, label, p, x.bytes);
      add(`${set}|0|bytes|${base} patches`, { set, n: 0, variant: "bytes", name: `${base} patches`, unit: "bytes" }, label, p, x.patches);
      continue;
    }
    const base = `${x.kind} ${x.mode} r=${x.r} m=${x.m_req}`;
    const us = (name, v, unit = "ms") => add(`${set}|0|reorder|${base} ${name}`, { set, n: 0, variant: "reorder", name: `${base} ${name}`, unit }, label, p, unit === "ms" ? v / 1000 : v);
    us("step no subscriber", x.nosub_us);
    for (const form of ["move", "reorder", "default"]) {
      if (!x[form]) continue;
      us(`step ${form}`, x[form].step_us);
      us(`apply ${form}`, x[form].apply_us);
      us(`bytes ${form}`, x[form].bytes, "bytes");
    }
  }
}

// ---- helpers ----------------------------------------------------------------------------------------------
const med = (xs) => { const s = xs.slice().sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const fmt = (ms, unit) => {
  if (ms === undefined) return "-";
  if (unit === "ms-abs") return `${ms.toFixed(1)} ms`;
  if (unit === "bytes") return `${ms}`;
  return ms < 1 ? `${(ms * 1000).toFixed(2)} us` : `${ms.toFixed(3)} ms`;
};
const range = (xs, unit) => `${fmt(Math.min(...xs), unit)} .. ${fmt(Math.max(...xs), unit)}`;
function judge(bv, av) {
  const ratio = med(av) / med(bv);
  const loss = ratio > 1 + T && Math.min(...av) > Math.max(...bv);
  const gain = ratio <= 0.9 && Math.max(...av) < Math.min(...bv);
  const slow = ratio > 1 + T && !loss;
  return { ratio, loss, gain, slow, verdict: loss ? "LOSS" : gain ? "gain" : slow ? "slow? (ranges overlap)" : "ok" };
}
function paired(c) {
  const ps = Object.keys(c.before).filter((p) => p in c.after).map(Number).sort((a, b) => a - b);
  return { ps, b: ps.map((p) => c.before[p]), a: ps.map((p) => c.after[p]) };
}
const allPasses = new Set();
for (const c of cases.values()) for (const p of paired(c).ps) allPasses.add(p);
const P = allPasses.size;

// ---- A/B table --------------------------------------------------------------------------------------------
const ids = [...cases.keys()].sort((x, y) => {
  const a = cases.get(x), b = cases.get(y);
  return a.n - b.n || a.set.localeCompare(b.set) || a.variant.localeCompare(b.variant) || 0;
});
const losses = [], gains = [], slows = [];
console.log(`# Judge: ${dir}\n`);
console.log(`Passes with both builds: ${P}. Rule: LOSS = median ratio above ${(1 + T).toFixed(2)} and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.\n`);
let curHead = "";
for (const id of ids) {
  const c = cases.get(id);
  const { ps, b, a } = paired(c);
  if (!ps.length) continue;
  const head = c.set.startsWith("rord-") ? `reorder bench, set ${c.set} (us; bytes and patch counts are plain numbers)` : `n = ${c.n}, set ${c.set} (${c.variant})`;
  if (head !== curHead) {
    curHead = head;
    console.log(`\n### ${head}\n`);
    console.log("| case | passes | median before | median after | ratio | range before | range after | verdict |");
    console.log("|---|---|---|---|---|---|---|---|");
  }
  const r = judge(b, a);
  const tag = `n=${c.n} ${c.set} (${c.variant}) ${c.name}: ${r.ratio.toFixed(3)}x, ${fmt(med(b), c.unit)} -> ${fmt(med(a), c.unit)}`;
  if (r.loss) losses.push(tag); else if (r.gain) gains.push(tag); else if (r.slow) slows.push(tag);
  console.log(`| ${c.name} | ${ps.length} | ${fmt(med(b), c.unit)} | ${fmt(med(a), c.unit)} | ${r.ratio.toFixed(3)}x | ${range(b, c.unit)} | ${range(a, c.unit)} | ${r.verdict} |`);
}
console.log(`\n## LOSSES (ratio above ${(1 + T).toFixed(2)}, ranges do not overlap)\n`);
console.log(losses.length ? losses.map((s) => "- " + s).join("\n") : "none");
console.log("\n## Gains (10 % or more, ranges do not overlap)\n");
console.log(gains.length ? gains.map((s) => "- " + s).join("\n") : "none");
console.log("\n## Above 5 % with overlapping ranges (not a loss by the rule)\n");
console.log(slows.length ? slows.map((s) => "- " + s).join("\n") : "none");

// ---- witnesses: the figures of SPLIT-LOTS.md section 3 (us per step), 10 % rule on `before` -----------------
const WITNESS = [
  // n = 2 000: the plan says 1.1 (BENCH-COMPLETION, a loaded machine); the A/A pass of L0 measures 0.91 (12 passes), so 0.9
  ["main", "root field", { 2000: 0.9, 50000: 1.3 }],
  ["types8", "types x8 field write", { 2000: 1.4, 50000: 1.4 }],
];
console.log("\n## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)\n");
for (const [set, name, ref] of WITNESS) for (const n of [2000, 50000]) {
  const c = cases.get(`${set}|${n}|crafter|${name}`);
  if (!c) continue;
  const b = Object.values(c.before);
  if (!b.length) continue;
  const us = med(b) * 1000;
  const dev = us / ref[n] - 1;
  console.log(`- ${name} n=${n}: before ${us.toFixed(2)} us, reference ${ref[n]} us, ${(dev * 100).toFixed(0)} % ${Math.abs(dev) > 0.1 ? "VOID?" : "ok"}`);
}

// ---- A/A noise analysis -----------------------------------------------------------------------------------
if (AA) {
  const combos = (n, k) => {
    const out = [];
    const rec = (start, cur) => { if (cur.length === k) { out.push(cur.slice()); return; } for (let i = start; i < n; i++) { cur.push(i); rec(i + 1, cur); cur.pop(); } };
    rec(0, []);
    return out;
  };
  console.log(`\n## A/A noise: both builds are the same commit (${P} passes)\n`);
  console.log("For each k, every subset of k passes is judged as a lot (before against after), and again with the two builds swapped. `exceed` = a trial with |ratio - 1| above the threshold; `false LOSS` = a trial the rule reports as a loss. A case is quiet at k when none of its trials exceeds.\n");
  const idList = ids.filter((id) => paired(cases.get(id)).ps.length === P);
  const per = new Map(); // id -> k -> {trials, exceed, loss, maxDev}
  const rows = [];
  for (let k = 2; k <= P; k++) {
    const cs = combos(P, k);
    let trials = 0, exceedTotal = 0, lossTotal = 0, lossCases = 0, exceedCases = 0;
    let lossOnly = 0, lossOnlyCases = 0, pexTotal = 0;
    const devs = [], pdevs = [];
    for (const id of idList) {
      const { b, a } = paired(cases.get(id));
      let ex = 0, ls = 0, tr = 0, mx = 0, lo = 0, pex = 0;
      for (const S of cs) for (const dir2 of [0, 1]) {
        const bv = S.map((i) => (dir2 ? a[i] : b[i])), av = S.map((i) => (dir2 ? b[i] : a[i]));
        const r = judge(bv, av);
        const dev = Math.abs(r.ratio - 1);
        tr++; if (dev > T) ex++; if (r.loss || r.gain) ls++; if (r.loss) lo++; if (dev > mx) mx = dev; devs.push(dev);
        // diagnostic: the median of the per-pass ratios (before and after of one pass run seconds apart)
        const pr = med(av.map((x, i) => x / bv[i]));
        if (Math.abs(pr - 1) > T) pex++;
        pdevs.push(Math.abs(pr - 1));
      }
      if (!per.has(id)) per.set(id, {});
      per.get(id)[k] = { trials: tr, exceed: ex, loss: ls, lossOnly: lo, maxDev: mx };
      trials += tr; exceedTotal += ex; lossTotal += ls; lossOnly += lo; pexTotal += pex; if (ls) lossCases++; if (lo) lossOnlyCases++; if (ex) exceedCases++;
    }
    devs.sort((x, y) => x - y);
    pdevs.sort((x, y) => x - y);
    rows.push({ k, subsets: cs.length, trials, exceedTotal, lossTotal, lossCases, lossOnly, lossOnlyCases, pexTotal, pp95: pdevs[Math.floor(pdevs.length * 0.95)] || 0, exceedCases, p95: devs[Math.floor(devs.length * 0.95)] || 0, max: devs[devs.length - 1] || 0 });
  }
  console.log(`| k passes | subsets | trials | cases with an exceed | exceeding trials | false LOSS (cases / trials) | false verdict, loss or gain (cases / trials) | p95 of abs(ratio-1) | max abs(ratio-1) | paired-ratio exceeding trials | p95 paired |`);
  console.log("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.k} | ${r.subsets} | ${r.trials} | ${r.exceedCases} of ${idList.length} | ${r.exceedTotal} (${((100 * r.exceedTotal) / r.trials).toFixed(1)} %) | ${r.lossOnlyCases} / ${r.lossOnly} | ${r.lossCases} / ${r.lossTotal} | ${(r.p95 * 100).toFixed(1)} % | ${(r.max * 100).toFixed(1)} % | ${r.pexTotal} (${((100 * r.pexTotal) / r.trials).toFixed(1)} %) | ${(r.pp95 * 100).toFixed(1)} % |`);
  // smallest k per case: quiet (no exceed, no false verdict) at k and at every larger k
  const need = [];
  for (const id of idList) {
    const c = cases.get(id);
    let kk = null;
    for (let k = P; k >= 2; k--) { const s = per.get(id)[k]; if (s.exceed === 0 && s.loss === 0) kk = k; else break; }
    need.push({ id, c, kk, worst: per.get(id)[2].maxDev, rate: per.get(id)[Math.min(3, P)].exceed / per.get(id)[Math.min(3, P)].trials });
  }
  const hist = {};
  for (const x of need) hist[x.kk === null ? "never" : x.kk] = (hist[x.kk === null ? "never" : x.kk] || 0) + 1;
  console.log(`\nSmallest k that makes a case quiet (histogram, ${idList.length} cases): ${Object.keys(hist).map((k) => `k=${k}: ${hist[k]}`).join(", ")}\n`);
  const noisy = need.filter((x) => x.kk === null || x.kk > 3).sort((x, y) => (y.kk === null ? 99 : y.kk) - (x.kk === null ? 99 : x.kk));
  console.log("Cases needing more than 3 passes (k = smallest quiet k, max |ratio-1| with 2 passes):\n");
  console.log("| case | n | set (variant) | k needed | max dev at k=2 | median figure | pass-to-pass spread (max/min of the before passes) |");
  console.log("|---|---|---|---|---|---|---|");
  for (const x of noisy) {
    const { b } = paired(x.c);
    console.log(`| ${x.c.name} | ${x.c.n} | ${x.c.set} (${x.c.variant}) | ${x.kk === null ? "never (noise above threshold at k = " + P + ")" : x.kk} | ${(x.worst * 100).toFixed(1)} % | ${fmt(med(b), x.c.unit)} | ${(Math.max(...b) / Math.min(...b)).toFixed(3)} |`);
  }
  // false LOSS verdicts per case: the cases that raise one at k >= 5 (a LOSS-only count of trials, of the trials of that k)
  const fl = idList.filter((id) => { for (let k = 5; k <= P; k++) if (per.get(id)[k].lossOnly) return true; return false; });
  console.log(`\nCases with a false LOSS at k >= 5 (trials with a false LOSS at k = 5, 6, ... ${P}, each out of the trials of that k):\n`);
  console.log("| case | n | set (variant) | " + Array.from({ length: P - 4 }, (_, i) => "k=" + (i + 5)).join(" | ") + " |");
  console.log("|---|---|---|" + Array.from({ length: P - 4 }, () => "---").join("|") + "|");
  for (const id of fl) { const c = cases.get(id); const row = []; for (let k = 5; k <= P; k++) row.push(`${per.get(id)[k].lossOnly}/${per.get(id)[k].trials}`); console.log(`| ${c.name} | ${c.n} | ${c.set} (${c.variant}) | ${row.join(" | ")} |`); }
  const worstK = need.some((x) => x.kk === null) ? null : Math.max(...need.map((x) => x.kk));
  console.log(`\nNumber of passes that makes every case quiet: ${worstK === null ? "none up to " + P + " passes (see the cases marked never)" : worstK}.`);
  const q = rows.find((r) => r.exceedCases === 0 && r.lossCases === 0);
  console.log(`First k at which no case exceeds in any trial: ${q ? q.k : "none up to " + P}.`);
  const kL = rows.find((r) => r.lossOnly === 0);
  console.log(`First k with no false LOSS verdict in any trial (the rule of the plan: ratio above 1.05 and ranges not overlapping): ${kL ? kL.k : "none up to " + P}.`);
  const kL2 = rows.find((r) => r.lossOnly === 0 && rows.filter((x) => x.k >= r.k).every((x) => x.lossOnly === 0));
  console.log(`Same, and for every larger k: ${kL2 ? kL2.k : "none up to " + P}.`);
}
