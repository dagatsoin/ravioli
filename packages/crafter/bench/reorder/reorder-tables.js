// Tables of the reorder threshold bench, from the jsonl files of reorder-spike.js.
//   node bench/reorder/reorder-tables.js <file.jsonl> [more.jsonl ...]
// One table per (kind, mode): r, true m, m / r, step with a subscriber in the move, reorder and default forms (us),
// emit cost (step minus the same step without subscriber), bytes of the batch, applyBatch (us per batch), the cheaper
// form for the step and for step + apply, then the crossover per r (smallest m from which reorder is cheaper).
const fs = require("fs");
const f1 = (x) => (x === undefined ? "-" : x >= 1000 ? (x / 1000).toFixed(2) + "m" : x.toFixed(1));
const rows = [];
for (const file of process.argv.slice(2)) {
  for (const l of fs.readFileSync(file, "utf8").split("\n")) {
    if (!l.startsWith("{")) continue;
    const x = JSON.parse(l);
    if (x.unpatchable) { console.log(`\n(${file}: forced forms unavailable: ${x.unpatchable}; default form only)\n`); continue; }
    if (!x.error) rows.push(x);
  }
}
const groups = new Map();
for (const x of rows) { const k = `${x.kind}, ${x.mode}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
for (const [k, xs0] of groups) {
  const xs1 = xs0.slice().sort((a, b) => a.r - b.r || a.m_true - b.m_true);
  const forced = !!xs1[0].move;
  console.log(`\n### ${k}\n`);
  console.log("| r | m (true) | m/r | step move (us) | step reorder (us) | step default (us) | emit move | emit reorder | bytes move | bytes reorder | bytes default | apply move | apply reorder | apply default | cheaper (step) |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const x of xs1) {
    if (!forced) { console.log(`| ${x.r} | ${x.m_true} | ${(x.m_true / x.r).toFixed(3)} | - | - | ${f1(x.default.step_us)} | - | - | - | - | ${x.default.bytes} | - | - | ${f1(x.default.apply_us)} | - |`); continue; }
    const win = x.reorder.step_us <= x.move.step_us ? "reorder" : "move";
    const winAll = x.reorder.step_us + x.reorder.apply_us <= x.move.step_us + x.move.apply_us ? "reorder" : "move";
    console.log(`| ${x.r} | ${x.m_true} | ${(x.m_true / x.r).toFixed(3)} | ${f1(x.move.step_us)} | ${f1(x.reorder.step_us)} | ${f1(x.default.step_us)} | ${f1(x.move.step_us - x.nosub_us)} | ${f1(x.reorder.step_us - x.nosub_us)} | ${x.move.bytes} | ${x.reorder.bytes} | ${x.default.bytes} | ${f1(x.move.apply_us)} | ${f1(x.reorder.apply_us)} | ${f1(x.default.apply_us)} | ${win}${winAll !== win ? " (step+apply: " + winAll + ")" : ""} |`);
  }
  if (!forced) continue;
  console.log("\ncrossover (smallest m from which reorder is cheaper for every larger m): step, step + apply, bytes\n");
  const byR = {};
  for (const x of xs1) (byR[x.r] = byR[x.r] || []).push(x);
  for (const r of Object.keys(byR).map(Number).sort((a, b) => a - b)) {
    const xs = byR[r];
    const first = (pred) => { let i = xs.length; while (i > 0 && pred(xs[i - 1])) i--; return i < xs.length ? xs[i].m_true : "none"; };
    const cs = first((x) => x.reorder.step_us <= x.move.step_us);
    const ca = first((x) => x.reorder.step_us + x.reorder.apply_us <= x.move.step_us + x.move.apply_us);
    const cb = first((x) => x.reorder.bytes <= x.move.bytes);
    const rr = (c) => (typeof c === "number" ? (c / r).toFixed(3) + " r" : "-");
    console.log(`- r=${r}: step ${cs} (${rr(cs)}), step+apply ${ca} (${rr(ca)}), bytes ${cb} (${rr(cb)})`);
  }
}
