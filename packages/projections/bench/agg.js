'use strict';
// node agg.js <out folder>
// Reads every *.json of the folder (one JSON line per process, as engine-bench.js prints them; machine.json is the header)
// and writes the summary to stdout. Over the processes of one configuration and side: median of their medians, lowest min,
// highest max. A figure whose range passes +-15 % of its median is marked "!" and is not cited (ME2); so is every figure
// derived from it.
const fs = require('fs');
const path = require('path');

const dir = process.argv[2];
if (!dir) { console.error('usage: node agg.js <out folder>'); process.exit(2); }

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
let machine = {};
const lines = [], unread = [];
for (const name of fs.readdirSync(dir).sort()) {
  if (!name.endsWith('.json')) continue;
  const text = fs.readFileSync(path.join(dir, name), 'utf8').trim();
  if (name === 'machine.json') { machine = JSON.parse(text); continue; }
  if (text === '') { unread.push(name); continue; }
  for (const l of text.split('\n')) {
    try { lines.push(JSON.parse(l)); } catch (e) { unread.push(name); }
  }
}

const nodes = [...new Set(lines.map((l) => l.node))];
console.log('# Projections bench');
console.log('');
console.log(`- machine: ${machine.machine || 'unknown'} (${machine.cpu || 'cpu unknown'})`);
console.log(`- Node: ${nodes.join(', ') || machine.node || 'unknown'}`);
console.log(`- branch commit: ${machine.branchCommit || 'unknown'}`);
console.log(`- bench-review commit: ${machine.benchReviewCommit || 'NONE GIVEN: no figure may be used before the review of the bench'}`);
console.log(`- date: ${machine.date || 'unknown'}`);
if (unread.length) console.log(`- files with no result (refused, failed or interrupted): ${unread.join(', ')}`);

const verify = lines.filter((l) => l.path === 'verify');
console.log('\n## Verify\n');
if (!verify.length) console.log('- no verify line in this folder');
for (const v of verify) {
  const values = [...new Set(Object.values(v.checks))];
  const text = v.ok ? `OK, one checksum ${values[0]} for ${Object.keys(v.checks).join(', ')}` : `MISMATCH ${JSON.stringify(v.checks)}`;
  console.log(`- ${v.variant}: ${text}${v.refused.length ? ` (refused: ${v.refused.join(', ')})` : ''}`);
}

// ---- one group per case and workload; one column per side ----------------------------------------------------------------
const groups = new Map();
for (const l of lines) {
  if (l.path === 'verify') continue;
  const key = [l.case || '-', `n ${l.n}`, `k ${l.k}`, `readers ${l.readers}`, l.per !== 'view' ? `per ${l.per}` : '', l.sort !== 'id' ? `sort ${l.sort}` : '',
    l.pick !== 'uniform' ? `pick ${l.pick}` : '', l.player ? 'player' : '', l.work !== 'moves' ? l.work : '', l.items !== 'leaves' ? `items ${l.items}` : ''].filter(Boolean).join(', ');
  const side = l.path + (l.terminal !== 'list' ? `:${l.terminal}${l.decimals ? '-decimal' : ''}` : '') + (l.check ? ':check' : '');
  if (!groups.has(key)) groups.set(key, { id: l.case || '-', sides: new Map() });
  const g = groups.get(key);
  if (!g.sides.has(side)) g.sides.set(side, []);
  g.sides.get(side).push(l);
}

const fig = (ls) => {
  const med = median(ls.map((l) => l.msMedian));
  const min = Math.min(...ls.map((l) => l.msMin)), max = Math.max(...ls.map((l) => l.msMax));
  const wide = med > 0 && (max - med > 0.15 * med || med - min > 0.15 * med);
  const num = (f) => { const v = ls.map((l) => l[f]).filter((x) => x !== undefined && x !== null); return v.length ? median(v) : undefined; };
  return {
    v: med, min, max, wide, processes: ls.length, steps: num('steps'), passes: ls.reduce((s, l) => s + (l.passes || 0), 0),
    wakes: num('wakesPerStep'), patches: num('patchesPerStep'), heap: num('heapMB'), loadMs: num('loadMs'), buildMs: num('buildMs'),
    checks: [...new Set(ls.map((l) => l.checksum).filter(Boolean))], flushMs: ls[0].flushMs,
  };
};
const f = (x) => (x === undefined || x === null || Number.isNaN(x) ? '-' : Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(2) : x.toFixed(4));
const mark = (...figs) => (figs.some((x) => x.wide) ? ' !' : '');
const diff = (a, b) => (a && b ? `${f(a.v - b.v)}${mark(a, b)}` : '-');
const ratio = (a, b) => (a && b ? `${f(a.v / b.v)}${mark(a, b)}` : '-');

const GATES = { C2: 1.15, C3: 1.15, C5: 1.25 };
for (const [key, g] of groups) {
  console.log(`\n## ${key}\n`);
  console.log('| side | ms/step | min | max | steps | passes | wakes/step | patches/step | heap MB | load ms | checksum |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  const s = {};
  for (const [side, ls] of g.sides) {
    const x = (s[side] = fig(ls));
    console.log(`| ${side} | ${f(x.v)}${mark(x)} | ${f(x.min)} | ${f(x.max)} | ${f(x.steps)} | ${x.passes} | ${f(x.wakes)} | ${f(x.patches)} | ${f(x.heap)} | ${f(x.loadMs)} | ${x.checks.join(' / ') || '-'} |`);
    if (x.flushMs) console.log(`| ${side}: flush 1, 2, 3 (checked), 4 | ${x.flushMs.map(f).join(' | ')} |`);
  }
  console.log('');
  if (s.T && s.P && s.W) {
    console.log(`- totals: T ${f(s.T.v)}${mark(s.T)}, P ${f(s.P.v)}${mark(s.P)}, W ${f(s.W.v)}${mark(s.W)}`);
    console.log(`- T / P ${ratio(s.T, s.P)}; (T - W) / (P - W) ${s.P.v !== s.W.v ? f((s.T.v - s.W.v) / (s.P.v - s.W.v)) : '-'}${mark(s.T, s.P, s.W)}`);
  }
  if (s.TS && s.PS && s.W) console.log(`- the copy: TS - W ${diff(s.TS, s.W)}, PS - W ${diff(s.PS, s.W)}`);
  if (s.T && s.TS && s.P && s.PS) {
    const ot = s.T.v - s.TS.v, op = s.P.v - s.PS.v;
    console.log(`- the operators: T - TS ${diff(s.T, s.TS)}, P - PS ${diff(s.P, s.PS)}, (T - TS) / (P - PS) ${op !== 0 ? f(ot / op) : '-'}${mark(s.T, s.TS, s.P, s.PS)}`);
  }
  if (GATES[g.id] && s.T && s.P) {
    const above = s.T.v > GATES[g.id] * s.P.v;
    const disjoint = s.T.min > s.P.max || s.P.min > s.T.max;
    const verdict = !above ? 'holds' : disjoint ? 'FAILS' : 'above, ranges overlap: rerun both at twenty passes';
    console.log(`- gate ${g.id}: T <= ${GATES[g.id]} x P: ${verdict}${s.T.wide || s.P.wide ? ' ! (a range past 15 %: not citable, rerun)' : ''}`);
  }
  if (g.id === 'C9' && s.T && s.P) console.log(`- gate C9 (retained heap, T <= P, at 50 000): T ${f(s.T.heap)} MB, P ${f(s.P.heap)} MB: ${s.T.heap <= s.P.heap ? 'T <= P' : 'T > P'}`);
  if (g.id === 'C7' && s['T:count']) {
    for (const side of ['T:sum', 'T:sum-decimal']) {
      if (s[side]) console.log(`- ${side} / T:count ${ratio(s[side], s['T:count'])}${s[side].v > 1.25 * s['T:count'].v ? ': FINDING, above 1.25' : ''}`);
    }
  }
  if (s.copy && s.source && s.W) {
    console.log(`- copy - W ${diff(s.copy, s.W)}, source - W ${diff(s.source, s.W)}; excess of the copy over the source ${diff(s.copy, s.source)}${s.P ? `; 0.15 x P = ${f(0.15 * s.P.v)}${mark(s.P)}` : ''}`);
    const hc = s.copy.heap - s.W.heap, hs = s.source.heap - s.W.heap;
    console.log(`- retained heap above the writes alone: copy ${f(hc)} MB, source ${f(hs)} MB, copy / source ${f(hc / hs)}`);
  }
}
