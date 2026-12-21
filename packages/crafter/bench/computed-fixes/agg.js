#!/usr/bin/env node
// agg.js: tables of the results folder of run.sh (computed-fixes). Runs on the Mac.
//   node bench/computed-fixes/agg.js <folder>
// Per case: median over the passes of ms per step (range min..max), recomputes per step, readers woken per step,
// for each build (58d4234, 0283ffa, f17b3c8), f17b3c8 with the old compare (tree only) and MobX.
const fs = require('fs');
const dir = process.argv[2];
if (!dir) { console.error('usage: agg.js <folder>'); process.exit(2); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (x) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
const rows = []; // {group, key, col, p, ms, rec, wakes}
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.json')) continue;
  let j; try { j = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8')); } catch (e) { continue; }
  let m;
  if ((m = f.match(/^tree-(ref-)?n(\d+)-(\w+)-p(\d+)\.json$/))) {
    const col = m[3] === 'mobx' ? 'MobX' : m[1] ? m[3] + ' (reference)' : m[3];
    for (const [name, c] of Object.entries(j.cases)) rows.push({ key: `tree ${m[2]} items, ${name}`, col, p: +m[4], ms: c.us / 1000, rec: c.recomputes, wakes: c.wakes });
  } else if ((m = f.match(/^ivm-(crafter|mobx)-([ab])-(?:n(\d+)-)?r(\d+)-(\w+)-p(\d+)\.json$/))) {
    const how = m[2] === 'a' ? 'by reference' : 'by content';
    const n = Number(m[3] || 50000).toLocaleString('en').replace(',', ' ');
    rows.push({ key: `visibleEnemies ${n}, k=1, ${m[4]} reader${m[4] === '1' ? '' : 's'}, ${how}`, col: m[1] === 'mobx' ? 'MobX' : m[5], p: +m[6], ms: j.msMedian, rec: j.recomputesPerStep, wakes: j.wakesPerStep });
  }
}
const cols = ['58d4234', '0283ffa', 'f17b3c8', '02a307b', 'f17b3c8 (reference)', 'MobX'];
const keys = [...new Set(rows.map((r) => r.key))];
const cell = (key, col, f, d) => {
  const v = rows.filter((r) => r.key === key && r.col === col);
  if (!v.length) return '-';
  const xs = v.map(f).filter((x) => typeof x === 'number');
  if (!xs.length) return '-';
  return d ? `${fmt(med(xs))} (${fmt(Math.min(...xs))}..${fmt(Math.max(...xs))}, ${xs.length})` : fmt(med(xs));
};
for (const [title, f, d] of [['ms per step, median (min..max, passes)', (r) => r.ms, true], ['recomputes per step', (r) => r.rec, false], ['readers woken per step', (r) => r.wakes, false]]) {
  console.log(`\n#### ${title}\n`);
  console.log(`| case | ${cols.join(' | ')} |`);
  console.log(`|---|${cols.map(() => '---').join('|')}|`);
  for (const k of keys) console.log(`| ${k} | ${cols.map((c) => cell(k, c, f, d)).join(' | ')} |`);
}
