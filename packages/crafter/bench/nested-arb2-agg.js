'use strict';
// Judge of the confirmation measure of NESTED-ARBITRATION-2.md (fixes 9, 10, 11): the criterion before the round (`64b63e1`) and the one
// after it (`2970d6d`), case by case (table of section 9). Reads the files of `nested-arb2-run.sh` and of `sw-run.sh`.
//   node bench/nested-arb2-agg.js <out folder> <sw folder big50k> <sw folder coll2k> [<base build> <old build> <new build> <twin build>]
// Defaults: base build-c0d72c8 (before the lot), old build-efe9d0d, new build-ee01a39 (fixes 9 to 11 and the reference reverse index), twin build-c0d72c8-twin.
const fs = require('fs');
const path = require('path');
const [out, swBig, swColl, BASE = 'build-c0d72c8', OLD = 'build-efe9d0d', NEW = 'build-ee01a39', TWIN = 'build-c0d72c8-twin'] = process.argv.slice(2);
if (!out) { console.error('usage: nested-arb2-agg.js <out> <sw big50k> <sw coll2k> [base old new twin]'); process.exit(1); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const f1 = (x) => (x === undefined || Number.isNaN(x) ? '-' : Math.abs(x) >= 1000 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 10) / 10).toString());
const lines = [];
const P = (s = '') => lines.push(s);
const fails = { old: [], new: [] };

// ---- nested.js files: <mode>-<build>-p<pass>.txt, one JSON line each
function loadNested(mode) {
  const data = new Map(); // case -> Map(build -> numbers)
  for (const n of fs.readdirSync(out)) {
    const m = new RegExp(`^${mode}-(.+)-p(\\d+)\\.txt$`).exec(n);
    if (!m) continue;
    for (const line of fs.readFileSync(path.join(out, n), 'utf8').split('\n')) {
      if (!line.startsWith('{')) continue;
      let j; try { j = JSON.parse(line); } catch (e) { continue; }
      if (!j.ns) continue;
      for (const k of Object.keys(j.ns)) {
        if (!data.has(k)) data.set(k, new Map());
        const c = data.get(k);
        if (!c.has(m[1])) c.set(m[1], []);
        c.get(m[1]).push(j.ns[k]);
      }
    }
  }
  return data;
}
const stat = (data, k, b) => { const a = data.has(k) && data.get(k).get(b); return a && a.length ? { med: med(a), min: Math.min(...a), n: a.length } : undefined; };
const diff = (x, y, pick) => (x && y ? pick(x) - pick(y) : undefined);
const both = (a, b) => (a === undefined || b === undefined ? '-' : `${f1(a)} / ${f1(b)}`);
// a check: value under limit on the medians AND on the fastest passes is "met"; only one of the two is "met on one statistic"
const verdict = (name, crit, k, b, vMed, vMin, limit) => {
  if (vMed === undefined) return 'n/a';
  const okM = vMed <= limit, okF = vMin <= limit;
  const v = okM && okF ? 'met' : okM ? 'met on medians only' : okF ? 'met on fastest passes only' : 'MISS';
  if (!okM) for (const l of crit === 'both' ? [fails.old, fails.new] : [fails[crit]]) l.push(`${name} K=${k} ${b}: ${f1(vMed)} / ${f1(vMin)} for ${f1(limit)}`);
  return v;
};

const UNITS = { push5: 12, move1: 5, unshift1: 4, relabel64: 64, reverse500: 501, map5: 6, set1: 2, across1: 7, across100: 200, refx10: 3, refx10000: 3 };
const CREATED = { push5: 5, relabel64: 64, unshift1: 1 };
const NEW_BOUND_US = { reverse500: 7.7, across100: 3.2, map5: 0.5 }; // the figures written in section 3.4 of the arbitration
const newBound = (k) => (NEW_BOUND_US[k] !== undefined ? NEW_BOUND_US[k] * 1000 : 200 + 15 * UNITS[k] + 60 * (CREATED[k] || 0));

P(`# Confirmation measure of NESTED-ARBITRATION-2.md (PC2): ${NEW} against ${OLD} (and the build of before ${BASE})`);
P();
for (const K of [1, 8]) {
  const d = loadNested(`n${K}`);
  if (!d.size) continue;
  const builds = [BASE, OLD, NEW];
  const passes = builds.map((b) => `${b} ${(d.get('empty') && d.get('empty').get(b) || []).length}`).join(', ');
  P(`## K = ${K}: nested.js (ns per root transaction; medians / fastest passes of the passes; passes: ${passes})`);
  P();
  P(`| case | ${builds.join(' | ')} |`);
  P(`|---|${builds.map(() => '---:').join('|')}|`);
  for (const k of d.keys()) P(`| ${k} | ${builds.map((b) => { const s = stat(d, k, b); return s ? `${f1(s.med)} / ${f1(s.min)}` : '-'; }).join(' | ')} |`);
  P();
  P(`### Criteria, K = ${K} (the figures are medians / fastest passes; "met" means both statistics are under the limit)`);
  P();
  P('| criterion | limit | ' + [OLD, NEW].map((b) => `${b} (value)`).join(' | ') + ' | verdict ' + OLD + ' | verdict ' + NEW + ' | note |');
  P('|---|---|---|---|---|---|---|');
  const row = (name, crit, limit, valOf, note) => {
    const cells = [], vs = [];
    for (const b of [OLD, NEW]) {
      const v = valOf(b);
      cells.push(v ? both(v.med, v.min) : '-');
      vs.push(v ? verdict(name, crit, K, b, v.med, v.min, limit) : 'n/a');
    }
    P(`| ${name} | ${f1(limit)} | ${cells.join(' | ')} | ${vs.join(' | ')} | ${note || ''} |`);
  };
  const delta = (k, b, ref) => { const x = stat(d, k, b), z = stat(d, k, ref); return x && z ? { med: x.med - z.med, min: x.min - z.min } : undefined; };
  row('empty over before (ns)', 'both', 90, (b) => delta('empty', b, BASE), 'old and new: +90');
  row('action5 over before (ns)', 'both', 300, (b) => delta('action5', b, BASE), 'old and new: 300');
  const perWrite = (k, n) => (b) => { const x = delta(k, b, BASE); return x ? { med: x.med / n, min: x.min / n } : undefined; };
  row('rewrite over before (ns per write, 200 writes)', 'both', 20, perWrite('rewrite', 200), 'old and new: 20 ns per write');
  row('first write of an own slot, keepOwn over before (ns per write, 100 writes)', 'both', K === 8 ? 60 : 35, perWrite('keepOwn', 100), `old and new: ${K === 8 ? 60 : 35} ns per write`);
  row('refuseOwn - keepOwn (ns)', 'both', 40, (b) => { const x = stat(d, 'refuseOwn', b), z = stat(d, 'keepOwn', b); return x && z ? { med: x.med - z.med, min: x.min - z.min } : undefined; }, 'both');
  for (const k of ['reverse500', 'map5', 'across100', 'push5', 'move1', 'unshift1', 'set1', 'relabel64', 'across1', 'refx10', 'refx10000']) {
    const gap = (b) => { const x = stat(d, `${k}Refuse`, b), z = stat(d, k, b); return x && z ? { med: x.med - z.med, min: x.min - z.min } : undefined; };
    if (!d.has(`${k}Refuse`)) continue;
    // C2 (the exemption of refx10000) was withdrawn by Daniel: every case is judged, refx10000 included
    P(`| refused - kept: ${k} (ns) | old 200 / new ${f1(newBound(k))} | ${[OLD, NEW].map((b) => { const v = gap(b); return v ? both(v.med, v.min) : '-'; }).join(' | ')} | ${[OLD, NEW].map((b) => { const v = gap(b); return v ? `old: ${verdict(`refused - kept ${k} (old)`, 'old', K, b, v.med, v.min, 200)}; new: ${verdict(`refused - kept ${k} (new)`, 'new', K, b, v.med, v.min, newBound(k))}` : 'n/a'; }).join(' | ')} | ${UNITS[k]} units${CREATED[k] ? `, ${CREATED[k]} created` : ''}; gap per unit ${[OLD, NEW].map((b) => { const v = gap(b); return v ? f1(v.med / UNITS[k]) : '-'; }).join(' / ')} ns |`);
  }
  // C1: are the per-cell figures found? Least squares of (refused - kept) over the cases of the list: gap = base + a * touched + b * created
  const fit = () => {
    const names = ['reverse500', 'across100', 'across1', 'move1', 'set1', 'unshift1', 'map5', 'relabel64', 'push5'];
    for (const b of [OLD, NEW]) {
      const pts = names.map((k) => { const x = stat(d, `${k}Refuse`, b), z = stat(d, k, b); return x && z ? { u: UNITS[k], c: CREATED[k] || 0, g: x.med - z.med, k } : undefined; }).filter(Boolean);
      if (pts.length < 4) continue;
      // normal equations for [1, u, c]
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
      for (const p of pts) { const r = [1, p.u, p.c]; for (let i = 0; i < 3; i++) { v[i] += r[i] * p.g; for (let j = 0; j < 3; j++) M[i][j] += r[i] * r[j]; } }
      const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const D = det3(M);
      if (Math.abs(D) < 1e-9) continue;
      const sol = [0, 1, 2].map((i) => det3(M.map((row, r) => row.map((x, c2) => (c2 === i ? v[r] : x)))) / D);
      P(`C1 fit, ${b}, K = ${K}: refused - kept = ${f1(sol[0])} ns + ${f1(sol[1])} ns per cell, header or link touched + ${f1(sol[2])} ns per cell created (over ${pts.map((p) => p.k).join(', ')}); the criterion allows 200 + 15 per unit touched + 60 per cell created.`);
      P();
    }
  };
  // push5 kept, per unit, 70 ns of level taken off: against the build of before (old) and against the same body at the root (new)
  for (const k of ['push5', 'unshift1', 'map5', 'set1', 'relabel64']) {
    const u = UNITS[k];
    const vsBefore = (b) => { const x = stat(d, k, b), z = stat(d, k, BASE); return x && z ? { med: (x.med - z.med - 70) / u, min: (x.min - z.min - 70) / u } : undefined; };
    const vsRoot = (b) => { const x = stat(d, k, b), z = stat(d, `${k}Root`, b); return x && z ? { med: (x.med - z.med - 70) / u, min: (x.min - z.min - 70) / u } : undefined; };
    if (!d.has(`${k}Root`)) continue;
    P(`| kept ${k}, ns per unit (${u} units), against the build of before (old) | 120 | ${[OLD, NEW].map((b) => { const v = vsBefore(b); return v ? both(v.med, v.min) : '-'; }).join(' | ')} | ${[OLD, NEW].map((b) => { const v = vsBefore(b); return v ? verdict(`kept ${k} per unit vs before (old)`, 'old', K, b, v.med, v.min, 120) : 'n/a'; }).join(' | ')} | old criterion |`);
    P(`| kept ${k}, ns per unit, against the same body at the root of the same build (new) | 120 | ${[OLD, NEW].map((b) => { const v = vsRoot(b); return v ? both(v.med, v.min) : '-'; }).join(' | ')} | ${[OLD, NEW].map((b) => { const v = vsRoot(b); return v ? verdict(`kept ${k} per unit vs root (new)`, 'new', K, b, v.med, v.min, 120) : 'n/a'; }).join(' | ')} | new criterion |`);
  }
  P();
  fit();
}

// ---- A1: the timed no-nesting cases (sw-run.sh: <dir>/sw-<build>-p<pass>.json)
function swData(dir) {
  const data = new Map();
  if (!dir || !fs.existsSync(dir)) return data;
  for (const n of fs.readdirSync(dir)) {
    const m = /^sw-(.+)-p(\d+)\.json$/.exec(n);
    if (!m) continue;
    let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { continue; }
    for (const k of Object.keys(j.cases || {})) {
      const v = j.cases[k] && j.cases[k].crafter;
      if (typeof v !== 'number') continue;
      if (!data.has(k)) data.set(k, new Map());
      const c = data.get(k);
      if (!c.has(m[1])) c.set(m[1], []);
      c.get(m[1]).push(v * 1000);
    }
  }
  return data;
}
for (const [label, dir] of [['50 000 nodes (SET=big)', swBig], ['2 000 nodes (SET=coll)', swColl]]) {
  const d = swData(dir);
  if (!d.size) continue;
  P(`## A1, no nesting, ${label}: us per step, median [min, max] of the passes; ratio against the build of before (the twin ${TWIN} shows the noise between two copies of the same build)`);
  P();
  P(`| case | ${BASE} | ${TWIN} | ${OLD} | ${NEW} | ${OLD} / before | ${NEW} / before | twin / before | verdict ${NEW} |`);
  P('|---|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const [k, c] of d) {
    const g = (b) => c.get(b);
    const cell = (b) => (g(b) ? `${f1(med(g(b)))} [${f1(Math.min(...g(b)))}, ${f1(Math.max(...g(b)))}]` : '-');
    const r = (b) => (g(b) && g(BASE) ? med(g(b)) / med(g(BASE)) : undefined);
    const rn = r(NEW);
    let v = '-';
    if (rn !== undefined) {
      if (rn > 1.05) v = Math.min(...g(NEW)) > Math.max(...g(BASE)) ? 'LOSS' : 'slow?';
      else v = 'ok';
      if (v === 'LOSS') fails.new.push(`A1 ${k} (${label}): ${rn.toFixed(3)}`), fails.old.push(`A1 ${k} (${label}): ${rn.toFixed(3)}`);
    }
    P(`| ${k} | ${cell(BASE)} | ${cell(TWIN)} | ${cell(OLD)} | ${cell(NEW)} | ${r(OLD) ? r(OLD).toFixed(3) : '-'} | ${rn ? rn.toFixed(3) : '-'} | ${r(TWIN) ? r(TWIN).toFixed(3) : '-'} | ${v} |`);
  }
  P();
}

// ---- A3: bytes per step (bench.js --bytes lines: "  <case> [0 readers]: crafter <n> ms")
const bytes = new Map(); // case -> Map(build -> numbers)
for (const n of fs.readdirSync(out)) {
  const m = /^(bbmain|bbtypes1|bbref|bbbranch)-(.+)-p(\d+)\.txt$/.exec(n);
  if (!m) continue;
  for (const line of fs.readFileSync(path.join(out, n), 'utf8').split('\n')) {
    const x = /^ {2}(.+) \[0 readers\]: crafter (-?[\d.]+) (us|ms)$/.exec(line);
    if (!x) continue;
    const v = x[3] === 'ms' ? Number(x[2]) : Number(x[2]) / 1000;
    if (!bytes.has(x[1])) bytes.set(x[1], new Map());
    const c = bytes.get(x[1]);
    if (!c.has(m[2])) c.set(m[2], []);
    c.get(m[2]).push(v);
  }
}
if (bytes.size) {
  P('## A3, bytes allocated per step (young generation 256 MB, warm 20 000 steps; median over the passes; difference with the build of before)');
  P();
  P(`| case | ${BASE} | ${OLD} | ${NEW} | ${OLD} - before | ${NEW} - before | expected | verdict ${NEW} |`);
  P('|---|---:|---:|---:|---:|---:|---:|---|');
  const expected = (k) => (k.startsWith('branch') ? 616 : /^(root field|set member|move one element)/.test(k) ? 0 : 28);
  for (const [k, c] of bytes) {
    const m = (b) => (c.get(b) && c.get(b).length ? med(c.get(b)) : undefined);
    const e = expected(k);
    const dn = m(NEW) !== undefined && m(BASE) !== undefined ? m(NEW) - m(BASE) : undefined;
    const dO = m(OLD) !== undefined && m(BASE) !== undefined ? m(OLD) - m(BASE) : undefined;
    const ok = dn !== undefined && dn <= e + (e === 0 ? 10 : 15);
    if (dn !== undefined && !ok) { fails.new.push(`A3 bytes ${k}: ${f1(dn)} for +${e}`); fails.old.push(`A3 bytes ${k}: ${f1(dn)} for +${e}`); }
    P(`| ${k} | ${f1(m(BASE))} | ${f1(m(OLD))} | ${f1(m(NEW))} | ${f1(dO)} | ${f1(dn)} | +${e} | ${dn === undefined ? '-' : ok ? 'met' : 'MISS'} |`);
  }
  P();
}

// ---- A4: bytecode of putSlot
const bc = [];
for (const n of fs.readdirSync(out)) {
  const m = /^bytecode-(.+)-p(\d+)\.txt$/.exec(n);
  if (!m) continue;
  const text = fs.readFileSync(path.join(out, n), 'utf8');
  const all = [...text.matchAll(/Bytecode length: (\d+)/g)].map((x) => Number(x[1]));
  bc.push(`- ${m[1]} pass ${m[2]}: ${all.length ? all.join(', ') : 'no putSlot compiled in the run'} (limit 460)`);
}
if (bc.length) { P('## A4, bytecode length of `putSlot`'); P(); for (const x of bc.sort()) P(x); P(); }

P('## Cases missed');
P();
for (const crit of ['old', 'new']) {
  P(`Criterion ${crit === 'old' ? 'before the round (`64b63e1`)' : 'after the round (`2970d6d`)'}:`);
  P();
  if (fails[crit].length) for (const x of [...new Set(fails[crit])]) P(`- ${x}`); else P('- none');
  P();
}
console.log(lines.join('\n'));
