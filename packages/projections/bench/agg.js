'use strict';
// node agg.js <out folder>
// Reads every *.json of the folder (one JSON line per process, as engine-bench.js prints them; machine.json is the header)
// and writes the summary to stdout. Over the processes of one configuration and side: median of their medians, lowest min,
// highest max. A figure whose range passes +-15 % of its median, or one of whose passes lasted under a second, is marked
// "!" and is not cited (ME2); so is every figure derived from it, and no verdict is printed on it.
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
  const fields = [['checksum', v.checks], ['rows', v.rowsChecks], ['source order', v.orderChecks], ['view order', v.viewOrderChecks], ['wakes/step', v.wakesPerStep]]
    .filter(([, by]) => by && Object.keys(by).length);
  const text = v.ok
    ? `OK, checksum ${Object.values(v.checks)[0]} for ${Object.keys(v.checks).join(', ')}; ` + fields.slice(1).map(([name, by]) =>
      (name === 'wakes/step' ? `${name} ${Object.entries(by).map(([s, x]) => `${s} ${x}`).join(' ')}` : `${name} ${Object.values(by)[0]} (${Object.keys(by).join(', ')})`)).join('; ')
    : `MISMATCH ${(v.differ || []).join(', ')} ${JSON.stringify(Object.fromEntries(fields))}`;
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
  const why = [];
  if (med > 0 && (max - med > 0.15 * med || med - min > 0.15 * med)) why.push('range past +-15 % of the median');
  if (ls.some((l) => l.passes > 1 && l.work !== 'probation' && l.steps * l.msMin < 1000)) why.push('a pass under 1 s');
  const num = (f) => { const v = ls.map((l) => l[f]).filter((x) => x !== undefined && x !== null); return v.length ? median(v) : undefined; };
  return {
    v: med, min, max, why, marked: why.length > 0, capped: ls.some((l) => l.cappedByTables === true), processes: ls.length, steps: num('steps'), passes: ls.reduce((s, l) => s + (l.passes || 0), 0),
    wakes: num('wakesPerStep'), patches: num('patchesPerStep'), modelPatches: num('modelPatchesPerStep'),
    heap: num('heapMB'), table: num('feedTableMB'), loadMs: num('loadMs'), hydrationMs: num('hydrationMs'), buildMs: num('buildMs'),
    checks: [...new Set(ls.map((l) => l.checksum).filter(Boolean))], flushMs: ls[0].flushMs,
    n: ls[0].n, k: ls[0].k, items: ls[0].items, work: ls[0].work,
  };
};
const f = (x) => (x === undefined || x === null || Number.isNaN(x) ? '-' : Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(2) : x.toFixed(4));
const marked = (...figs) => figs.some((x) => x.marked);
const mark = (...figs) => (marked(...figs) ? ' !' : '');
const NO_VERDICT = 'no verdict, rerun';
const diff = (a, b) => (a && b ? `${f(a.v - b.v)}${mark(a, b)}` : '-');
const ratio = (a, b) => (a && b ? `${f(a.v / b.v)}${mark(a, b)}` : '-');

const GATES = { C2: 1.15, C3: 1.15, C5: 1.25 };
const byCase = {}; // case id -> the figures of its sides, for what is read across groups
for (const [key, g] of groups) {
  console.log(`\n## ${key}\n`);
  console.log('| side | ms/step | min | max | steps | passes | wakes/step | patches/step | model patches/step | heap MB | load ms | hydration ms | checksum |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const s = {};
  for (const [side, ls] of g.sides) {
    const x = (s[side] = fig(ls));
    const heapCell = `${f(x.heap)}${x.table !== undefined ? ` (id table ${f(x.table)})` : ''}`;
    console.log(`| ${side} | ${f(x.v)}${mark(x)} | ${f(x.min)} | ${f(x.max)} | ${f(x.steps)} | ${x.passes} | ${f(x.wakes)} | ${f(x.patches)} | ${f(x.modelPatches)} | ${heapCell} | ${f(x.loadMs)} | ${f(x.hydrationMs)} | ${x.checks.join(' / ') || '-'} |`);
    if (x.flushMs) console.log(`| ${side}: flush 1, 2, 3 (checked), 4 | ${x.flushMs.map(f).join(' | ')} |`);
  }
  byCase[g.id] = byCase[g.id] || [];
  byCase[g.id].push(s);
  console.log('');
  for (const [side, x] of Object.entries(s)) if (x.marked) console.log(`- ! ${side} is not cited: ${x.why.join(', ')}`);
  for (const [side, x] of Object.entries(s)) if (x.capped) console.log(`- ${side}: cappedByTables, the steps of a pass stop at the bound of the tables`);
  if (s.TS && s.PS && s.W) {
    const heapOf = (a, b) => (a && b ? `${f(a.heap - b.heap)} MB` : '-');
    console.log(`- heap split: copy TS - W ${heapOf(s.TS, s.W)}, PS - W ${heapOf(s.PS, s.W)}; operators T - TS ${heapOf(s.T, s.TS)}, P - PS ${heapOf(s.P, s.PS)}`);
  }
  if (s.T && s.P && s.W) {
    console.log(`- totals: T ${f(s.T.v)}${mark(s.T)}, P ${f(s.P.v)}${mark(s.P)}, W ${f(s.W.v)}${mark(s.W)}`);
    console.log(`- T / P ${ratio(s.T, s.P)}; (T - W) / (P - W) ${s.P.v !== s.W.v ? f((s.T.v - s.W.v) / (s.P.v - s.W.v)) : '-'}${mark(s.T, s.P, s.W)}`);
  }
  if (s.TS && s.PS && s.W) console.log(`- the copy: TS - W ${diff(s.TS, s.W)}, PS - W ${diff(s.PS, s.W)}`);
  if (s.T && s.TS && s.P && s.PS) {
    const ot = s.T.v - s.TS.v, op = s.P.v - s.PS.v;
    console.log(`- the operators: T - TS ${diff(s.T, s.TS)}, P - PS ${diff(s.P, s.PS)}, (T - TS) / (P - PS) ${op !== 0 ? f(ot / op) : '-'}${mark(s.T, s.TS, s.P, s.PS)}`);
  }
  let failed = false;
  if (GATES[g.id] && s.T && s.P) {
    const gate = GATES[g.id];
    const above = s.T.v > gate * s.P.v;
    const disjoint = s.T.min > s.P.max || s.P.min > s.T.max;
    const verdict = marked(s.T, s.P) ? NO_VERDICT : !above ? 'holds' : disjoint ? 'FAILS' : 'above, ranges overlap: rerun both at twenty passes';
    console.log(`- gate ${g.id}: T <= ${gate} x P: ${verdict} (T.min / P.max ${f(s.T.min / s.P.max)}, T.max / P.min ${f(s.T.max / s.P.min)})`);
    failed = verdict === 'FAILS';
    if (failed) {
      if (!s.TS || !s.PS) console.log('- the failed gate cannot be split: TS or PS is missing');
      else if (marked(s.TS, s.PS)) console.log(`- the split of the failed gate: ${NO_VERDICT}`);
      else console.log(`- the split of the failed gate: ${s.T.v - s.TS.v > gate * (s.P.v - s.PS.v) ? 'operators fail too' : 'the copy explains it'}`);
    }
  }
  // the stop rule of measure 2 at C2, and what a failed gate is read against
  if ((g.id === 'C2' || failed) && s.T && s.P) {
    console.log(`- T / P against 1.5: ${marked(s.T, s.P) ? NO_VERDICT : `${f(s.T.v / s.P.v)}, ${s.T.v > 1.5 * s.P.v ? 'ABOVE 1.5: STOP and arbitrate' : 'at most 1.5'}`}`);
  }
  if (g.id === 'C9' && s.T && s.P && s.T.n === 50000) {
    console.log(`- gate C9 (retained heap, T <= P, at 50 000): T ${f(s.T.heap)} MB, P ${f(s.P.heap)} MB: ${s.T.heap <= s.P.heap ? 'T <= P' : 'T > P'}`);
    console.log(`- retained heap T / P against 1.5: ${f(s.T.heap / s.P.heap)}, ${s.T.heap > 1.5 * s.P.heap ? 'ABOVE 1.5: STOP and arbitrate' : 'at most 1.5'}`);
  }
  if (g.id === 'C7') {
    for (const kind of ['count', 'sum', 'group']) {
      const t = s[`T:${kind}`], p = s[`P:${kind}`];
      if (t && p) console.log(`- T:${kind} / P:${kind} ${ratio(t, p)}`);
    }
  }
  if (g.id === 'C7' && s['T:count']) {
    for (const side of ['T:sum', 'T:sum-decimal']) {
      if (!s[side]) continue;
      const finding = !marked(s[side], s['T:count']) && s[side].v > 1.25 * s['T:count'].v;
      console.log(`- ${side} / T:count ${ratio(s[side], s['T:count'])}${finding ? ': FINDING, above 1.25' : ''}`);
    }
  }
  // measure 1: the copy against the source, and its two stop verdicts
  if (s.copy && s.W) {
    const hc = s.copy.heap - s.W.heap;
    if (!s.source) {
      console.log(`- copy - W ${diff(s.copy, s.W)}; retained heap above the writes alone: copy ${f(hc)} MB`);
    } else {
      console.log(`- copy - W ${diff(s.copy, s.W)}, source - W ${diff(s.source, s.W)}; excess of the copy over the source ${diff(s.copy, s.source)}${s.P ? `; 0.15 x P = ${f(0.15 * s.P.v)}${mark(s.P)}` : ''}`);
      const hs = s.source.heap - s.W.heap;
      console.log(`- retained heap above the writes alone: copy ${f(hc)} MB, source ${f(hs)} MB, copy / source ${f(hc / hs)}`);
      if (s.P && (s.copy.k === 100 || s.copy.k === 5000)) {
        const stop = s.copy.v - s.source.v > 0.15 * s.P.v;
        console.log(`- stop rule, excess of the copy <= 0.15 x P: ${marked(s.copy, s.source, s.P) ? NO_VERDICT : stop ? 'STOP and arbitrate' : 'holds'}`);
      }
      if (s.copy.items === 'leaves' && s.copy.work === 'moves') {
        console.log(`- stop rule, heap of the copy <= 1.5 x the source's: ${!(hs > 0) ? NO_VERDICT : hc > 1.5 * hs ? 'STOP and arbitrate' : 'holds'}`);
      }
    }
  }
}

// S1: one swap of the head is expected to cost one fold, the fold of C5
const tOf = (id) => (byCase[id] || []).map((s) => s.T).find(Boolean);
const s1 = tOf('S1'), c5 = tOf('C5');
if (s1 && c5) {
  const finding = !marked(s1, c5) && s1.v > 1.25 * c5.v;
  console.log(`\n## S1 against C5\n\n- S1 T / C5 T ${marked(s1, c5) ? NO_VERDICT : `${f(s1.v / c5.v)}${finding ? ': FINDING, above 1.25' : ''}`}`);
}
