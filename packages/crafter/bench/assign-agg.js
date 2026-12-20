'use strict';
// Judge of the cases of `assign.js`, `get-by-id.js` and the choice 64 / no-loss cases of `bench.js` run by `assign-run.sh`.
//   node bench/assign-agg.js <out folder> <after name> <before name>
// Per configuration and build: the figure of each pass (the median of the 5 passes inside one process), then the median over the
// passes of the alternated run and the range (min, max). The criteria are those of choice 62 (A to D), 63 and 64 of spec/API.md; the loss
// rule is the one of `judge/judge-agg.js`: LOSS = median ratio above 1.05 with the ranges of the passes not overlapping (min after > max
// before); `slow?` = above 1.05 with overlap.
const fs = require('fs');
const path = require('path');
const [dir, AFTER, BEFORE] = process.argv.slice(2);
if (!dir || !AFTER || !BEFORE) { console.error('usage: assign-agg.js <out folder> <after name> <before name>'); process.exit(1); }

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f = (x, d = 1) => (x === undefined || x === null || Number.isNaN(x) ? '-' : Number(x).toFixed(d));
const rng = (xs) => ({ med: median(xs), lo: Math.min(...xs), hi: Math.max(...xs), n: xs.length });
const overlap = (a, b) => a.lo <= b.hi && b.lo <= a.hi;
const verdictRatio = (after, before) => {
  const ratio = after.med / before.med;
  if (ratio > 1.05) return { ratio, v: after.lo > before.hi ? 'LOSS' : 'slow?' };
  if (ratio <= 0.9) return { ratio, v: after.hi < before.lo ? 'gain' : 'ok' };
  return { ratio, v: 'ok' };
};

// ---- load
const rows = []; // { key, build, pass, r }
const files = fs.readdirSync(dir).filter((n) => n.endsWith('.json') && !n.endsWith('.bench.json'));
for (const n of files) {
  const m = n.match(/^(.*)-(\S+?)-p(\d+)\.json$/);
  if (!m) continue;
  const build = n.includes(`-${AFTER}-p`) ? AFTER : n.includes(`-${BEFORE}-p`) ? BEFORE : null;
  const mobx = /-mobx-(replace|select)-p/.test(n);
  if (!build && !mobx) continue;
  let r;
  try { r = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8').trim().split('\n').pop()); } catch (e) { continue; }
  const key = n.replace(/-p\d+\.json$/, '').replace(`-${AFTER}`, '').replace(`-${BEFORE}`, '');
  rows.push({ key, build: mobx ? 'mobx' : build, pass: Number(m[3]), r });
}
const get = (key, build) => rows.filter((x) => x.key === key && x.build === build);
const fig = (key, build, pick) => { const xs = get(key, build).map((x) => pick(x.r)).filter((v) => typeof v === 'number'); return xs.length ? rng(xs) : undefined; };
const us = (key, build) => fig(key, build, (r) => r.usMedian);
const passes = (key, build) => get(key, build).length;
const out = [];
const P = (s = '') => out.push(s);
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}: ${detail}`); return ok ? 'met' : 'NOT MET'; };

P(`# Assign bench (choices 62, 63, 64): ${AFTER} against ${BEFORE}`);
P();
P(`Result files read: ${rows.length} (one per process). Passes per build: ${AFTER} ${new Set(rows.filter((x) => x.build === AFTER).map((x) => x.pass)).size}, ${BEFORE} ${new Set(rows.filter((x) => x.build === BEFORE).map((x) => x.pass)).size}.`);
P();

// ---- A
P('## A. The cases of the spike (us per assignment; median over the passes [min, max])');
P();
P('| size | content | readers | no sub: through | holders | before through | before holders | entry | mobx-replace | mobx-select |');
P('|---|---|---|---|---|---|---|---|---|---|');
const cell = (x) => (x ? `${f(x.med)} [${f(x.lo)}, ${f(x.hi)}]` : '-');
const A = {};
for (const size of ['small', 'large']) for (const content of ['same', 'one', 'all']) {
  const k = (kind, sub = 0) => `A-${size}-${content}-${kind}-s${sub}`;
  const e = {
    through: us(k('through'), AFTER), holders: us(k('holders'), AFTER), bThrough: us(k('through'), BEFORE), bHolders: us(k('holders'), BEFORE),
    entry: us(`A-${size}-${content}-entry`, AFTER), mr: us(`A-${size}-${content}-mobx-replace`, 'mobx'), ms: us(`A-${size}-${content}-mobx-select`, 'mobx'),
  };
  A[`${size}-${content}`] = e;
  P(`| ${size} | ${content} | ${size === 'small' ? 4 : 300} | ${cell(e.through)} | ${cell(e.holders)} | ${cell(e.bThrough)} | ${cell(e.bHolders)} | ${cell(e.entry)} | ${cell(e.mr)} | ${cell(e.ms)} |`);
}
P();
P('Counts (after build; per assignment): deep readers woken / reader of the field / parent / patches with a subscriber.');
P();
P('| size | content | kind | deep woken | expected | field | parent | patches (sub) |');
P('|---|---|---|---|---|---|---|---|');
for (const size of ['small', 'large']) for (const content of ['same', 'one', 'all']) for (const kind of ['through', 'holders']) {
  const readers = size === 'small' ? 4 : 300;
  const exp = kind === 'through' ? readers : content === 'same' ? 0 : content === 'one' ? 1 : readers;
  const w = fig(`A-${size}-${content}-${kind}-s0`, AFTER, (r) => r.wakesPerAssign), fw = fig(`A-${size}-${content}-${kind}-s0`, AFTER, (r) => r.fieldWakesPerAssign);
  const pw = fig(`A-${size}-${content}-${kind}-s0`, AFTER, (r) => r.parentWakesPerAssign), pa = fig(`A-${size}-${content}-${kind}-s1`, AFTER, (r) => r.patchesPerAssign);
  const ok = w && Math.abs(w.med - exp) < 0.01 && w.lo === w.hi && fw && fw.med === 1 && (kind === 'through' || (pw && pw.med === 1)) && pa && pa.med === 1;
  check(`A.1 counts ${size} ${content} ${kind}`, ok, `woken ${w && w.med} expected ${exp}, field ${fw && fw.med}, parent ${pw && pw.med}, patches ${pa && pa.med}`);
  P(`| ${size} | ${content} | ${kind} | ${f(w && w.med, 2)} | ${exp} | ${f(fw && fw.med, 2)} | ${kind === 'holders' ? f(pw && pw.med, 2) : '-'} | ${f(pa && pa.med, 2)} |`);
}
P();
P('Criterion 2 (time):');
P();
P('| check | size | content | ratio | threshold | verdict |');
P('|---|---|---|---|---|---|');
for (const size of ['small', 'large']) for (const content of ['same', 'one', 'all']) {
  const e = A[`${size}-${content}`];
  if (e.through && e.bThrough) {
    const r = e.through.med / e.bThrough.med;
    const v = check(`A.2 through/before ${size} ${content}`, r <= 1.10, `ratio ${f(r, 3)}`);
    P(`| through, after / before | ${size} | ${content} | ${f(r, 3)} | <= 1.10 | ${v} |`);
  }
  if (e.holders && e.through) {
    const r = e.holders.med / e.through.med;
    let thr, ok;
    if (content !== 'all' && size === 'large') { thr = '<= 0.6'; ok = r <= 0.6; }
    else if (content !== 'all') { thr = 'not slower (<= 1 or overlap)'; ok = r <= 1 || overlap(e.holders, e.through); }
    else { thr = '<= 1.10'; ok = r <= 1.10; }
    const v = check(`A.2 holders/through ${size} ${content}`, ok, `ratio ${f(r, 3)}`);
    P(`| holders / through (same build) | ${size} | ${content} | ${f(r, 3)} | ${thr} | ${v} |`);
  }
  if (e.holders && e.bHolders) {
    const r = e.holders.med / e.bHolders.med;
    const v = content === 'same' ? check(`A.2 holders/before holders ${size} same`, r <= 1.5, `ratio ${f(r, 3)}`) : 'info';
    P(`| holders, after / before holders | ${size} | ${content} | ${f(r, 3)} | ${content === 'same' ? '<= 1.5' : '(no threshold)'} | ${v} |`);
  }
  for (const [lab, m] of [['mobx-replace', e.mr], ['mobx-select', e.ms]]) {
    if (m && lab === 'mobx-replace') {
      for (const kind of ['through', 'holders']) {
        const r = e[kind] && e[kind].med / m.med;
        if (r === undefined) continue;
        const v = check(`A.2 ${kind} vs ${lab} ${size} ${content}`, r < 1, `ratio ${f(r, 3)}`);
        P(`| ${kind} / ${lab} | ${size} | ${content} | ${f(r, 3)} | < 1 (faster) | ${v} |`);
      }
    }
  }
}
P();

// ---- B
P('## B. The real hand-over (large weapon; pair = assignment of equal content + one leaf written in place)');
P();
P('| kind | per leaf | holders / readers | pair us | assign us | write us | readers woken per pair | heap 1 000 | heap 6 000 | heap 11 000 (MB) |');
P('|---|---|---|---|---|---|---|---|---|---|');
const B = {};
for (const [kind, per] of [['through', 1], ['holders', 1], ['holders', 10]]) {
  const k = `B-${kind}-${per}`;
  const pair = fig(k, AFTER, (r) => r.assignUsMedian + r.writeUsMedian), as = fig(k, AFTER, (r) => r.assignUsMedian), wr = fig(k, AFTER, (r) => r.writeUsMedian);
  const wk = fig(k, AFTER, (r) => r.wakesPerAssign), h1 = fig(k, AFTER, (r) => r.heapAt1000), h6 = fig(k, AFTER, (r) => r.heapAt6000), h11 = fig(k, AFTER, (r) => r.heapAt11000);
  B[`${kind}-${per}`] = { pair, as, h1, h11 };
  P(`| ${kind} | ${per} | ${300 * per} | ${cell(pair)} | ${cell(as)} | ${cell(wr)} | ${f(wk && wk.med, 2)} | ${f(h1 && h1.med, 2)} | ${f(h6 && h6.med, 2)} | ${f(h11 && h11.med, 2)} |`);
}
P();
P('| check | measure | threshold | verdict |');
P('|---|---|---|---|');
if (B['holders-1'].pair && B['through-1'].pair) {
  const r = B['holders-1'].pair.med / B['through-1'].pair.med;
  P(`| pair with holders / pair with readers through | ${f(r, 3)} | <= 1 | ${check('B.3 pair', r <= 1, `ratio ${f(r, 3)}`)} |`);
}
for (const key of ['through-1', 'holders-1', 'holders-10']) {
  const b = B[key];
  if (!b.h1 || !b.h11) continue;
  const d = (b.h11.med - b.h1.med);
  const ok = Math.abs(d) <= Math.max(0.01 * b.h1.med, 0.1);
  P(`| heap 11 000 against 1 000, ${key} | ${f(d, 2)} MB (${f((100 * d) / b.h1.med, 1)} %) | within 1 % or 0.1 MB | ${check(`B.3 heap ${key}`, ok, `${f(d, 2)} MB`)} |`);
}
if (B['holders-10'].as && B['holders-1'].as) {
  const r = B['holders-10'].as.med / B['holders-1'].as.med;
  P(`| assignment, 3 000 holders (10 per leaf) / 300 | ${f(r, 3)} | <= 1.5 | ${check('B.3 3000 holders', r <= 1.5, `ratio ${f(r, 3)}`)} |`);
}
P();

// ---- C
P('## C. Few readers on a large instance (holders; us per assignment; d(S, C) = t(S, C) - t(S, 0))');
P();
P('| protocol | content | C | t(1 000, C) | t(10 000, C) | d(1 000, C) | d(10 000, C) | ratio d | verdict |');
P('|---|---|---|---|---|---|---|---|---|');
for (const protocol of ['create', 'moved']) for (const content of ['same', 'one']) {
  const t = (S, C) => us(`C-${S}-${C}-${content}-${protocol}`, AFTER);
  const t0 = { 1000: t(1000, 0), 10000: t(10000, 0) };
  for (const C of [0, 10, 100, 1000]) {
    const a = t(1000, C), b = t(10000, C);
    if (!a || !b) { P(`| ${protocol} | ${content} | ${C} | ${cell(a)} | ${cell(b)} | - | - | - | missing |`); continue; }
    if (C === 0) { P(`| ${protocol} | ${content} | 0 | ${cell(a)} | ${cell(b)} | - | - | - | reference |`); continue; }
    const d = (x, z) => ({ med: x.med - z.med, lo: x.lo - z.hi, hi: x.hi - z.lo });
    const da = t0[1000] ? d(a, t0[1000]) : undefined, db = t0[10000] ? d(b, t0[10000]) : undefined;
    if (!da || !db) continue;
    const ratio = db.med / da.med;
    const ok = ratio <= 1.5 || overlap(da, db);
    const v = check(`C.4 d ratio ${protocol} ${content} C=${C}`, ok, `d(10000)=${f(db.med)} d(1000)=${f(da.med)} ratio ${f(ratio, 2)}`);
    P(`| ${protocol} | ${content} | ${C} | ${cell(a)} | ${cell(b)} | ${f(da.med)} [${f(da.lo)}, ${f(da.hi)}] | ${f(db.med)} [${f(db.lo)}, ${f(db.hi)}] | ${f(ratio, 2)} | ${v} |`);
  }
}
P();
P('`create` protocol, `t(10 000, 10)` within 3 % of `t(10 000, 0)` or overlapping ranges:');
P();
for (const content of ['same', 'one']) {
  const a = us(`C-10000-10-${content}-create`, AFTER), z = us(`C-10000-0-${content}-create`, AFTER);
  if (!a || !z) continue;
  const r = a.med / z.med;
  P(`- ${content}: ${f(a.med)} against ${f(z.med)} us, ratio ${f(r, 3)}, ranges ${overlap(a, z) ? 'overlap' : 'do not overlap'}: ${check(`C.4 t(10000,10) ${content}`, r <= 1.03 || overlap(a, z), `ratio ${f(r, 3)}`)}`);
}
P();

// ---- D
P('## D. The pairs of a long list (no reader; ms per step)');
P();
P('| mode | build | t(1 000) | t(10 000) | ratio | threshold | verdict |');
P('|---|---|---|---|---|---|---|');
for (const mode of ['push', 'assign']) for (const build of [AFTER, BEFORE]) {
  const a = us(`D-1000-${mode}`, build), b = us(`D-10000-${mode}`, build);
  if (!a || !b) continue;
  const r = b.med / a.med;
  const v = build === AFTER ? check(`D.6 ${mode}`, r <= 15, `ratio ${f(r, 2)}`) : 'info';
  P(`| ${mode} | ${build} | ${f(a.med / 1000, 2)} | ${f(b.med / 1000, 2)} | ${f(r, 2)} | ${build === AFTER ? '<= 15' : '(reference)'} | ${v} |`);
}
P();
P('Loss against the build before (criterion 5; D):');
P();
for (const mode of ['push', 'assign']) for (const n of [1000, 10000]) {
  const a = us(`D-${n}-${mode}`, AFTER), b = us(`D-${n}-${mode}`, BEFORE);
  if (!a || !b) continue;
  const x = verdictRatio(a, b);
  if (x.v === 'LOSS') fails.push(`D loss ${mode} ${n}: ${f(x.ratio, 3)}`);
  P(`- ${mode}, N = ${n}: ${f(a.med / 1000, 2)} ms against ${f(b.med / 1000, 2)} ms, ratio ${f(x.ratio, 3)}, ${x.v}`);
}
P();

// ---- A loss (criterion 5 is the judge; the time of A through is criterion 2)
// ---- G (choice 63)
P('## Choice 63: `getById` (get-by-id.js)');
P();
P('Without readers (ns per lookup; median over the passes [min, max]):');
P();
P('| N | variant | present | absent |');
P('|---|---|---|---|');
const G = {};
for (const n of [500, 50000]) for (const variant of ['find', 'loop', 'getById']) {
  const k = `G-${n}-r0-${variant}`;
  const p = fig(k, AFTER, (r) => r.presentNs.median), a = fig(k, AFTER, (r) => r.absentNs.median);
  G[`${n}-${variant}`] = { p, a };
  P(`| ${n} | ${variant} | ${cell(p)} | ${cell(a)} |`);
}
P();
{
  const g5 = G['500-getById'], g50 = G['50000-getById'], f50 = G['50000-find'];
  if (g5.p && g50.p) {
    const r = g50.p.med / g5.p.med;
    P(`- (2) getById at 50 000 / at 500, present: ${f(r, 2)} (<= 1.5 or overlap): ${check('G.2 flat', r <= 1.5 || overlap(g50.p, g5.p), `ratio ${f(r, 2)}`)}`);
    const ra = g50.a.med / g5.a.med;
    P(`- (2) the same for the absent id: ${f(ra, 2)}: ${check('G.2 flat absent', ra <= 1.5 || overlap(g50.a, g5.a), `ratio ${f(ra, 2)}`)}`);
    const sp = f50.p.med / g50.p.med;
    P(`- (2) find / getById at 50 000, present: ${f(sp, 0)} times (>= 100): ${check('G.2 100x', sp >= 100, `${f(sp, 0)}x`)}`);
  }
}
P();
P('With 1 000 readers (us per step; readers woken per step; heap retained by the 1 000 readers):');
P();
P('| N | variant | push | remove | write | woken push | woken remove | woken write (readers on the element) | heap of the readers (KB) |');
P('|---|---|---|---|---|---|---|---|---|');
for (const n of [500, 50000]) for (const variant of ['find', 'getById']) {
  const k = `G-${n}-r1000-${variant}`;
  const x = { push: fig(k, AFTER, (r) => r.pushUs.median), rem: fig(k, AFTER, (r) => r.removeUs.median), wr: fig(k, AFTER, (r) => r.writeUs.median),
    wp: fig(k, AFTER, (r) => r.wakesPerPush), wq: fig(k, AFTER, (r) => r.wakesPerRemove), ww: fig(k, AFTER, (r) => r.wakesPerWrite), heap: fig(k, AFTER, (r) => r.heapReadersKB),
    on: fig(k, AFTER, (r) => r.readersOnWritten) };
  G[`${n}-${variant}-r`] = x;
  P(`| ${n} | ${variant} | ${cell(x.push)} | ${cell(x.rem)} | ${cell(x.wr)} | ${f(x.wp && x.wp.med, 2)} | ${f(x.wq && x.wq.med, 2)} | ${f(x.ww && x.ww.med, 2)} (${x.on ? x.on.med : '-'}) | ${f(x.heap && x.heap.med, 0)} |`);
}
P();
for (const n of [500, 50000]) {
  const g = G[`${n}-getById-r`], fd = G[`${n}-find-r`];
  if (!g || !fd || !g.wp || !fd.wp) continue;
  const c1 = g.wp.med === 0 && g.wq.med === 0 && g.ww.med === g.on.med && fd.wp.med === 1000 && fd.wq.med === 1000 && fd.ww.med >= 1;
  P(`- (1) counts at N = ${n}: ${check(`G.1 counts ${n}`, c1, `getById ${g.wp.med}/${g.wq.med}/${g.ww.med}, find ${fd.wp.med}/${fd.wq.med}/${fd.ww.med}`)}`);
  const base = G[`${n}-getById`];
  const noReader = { push: null, rem: null };
  void base; void noReader;
  P(`- (4) heap of the 1 000 readers, getById ${f(g.heap.med, 0)} KB against find ${f(fd.heap.med, 0)} KB: ${check(`G.4 heap ${n}`, g.heap.med < fd.heap.med, 'getById retains more')}`);
}
P();
// (3): the push and the removal with 1 000 getById readers against the same step with no reader (the readers 0 run of the same variant)
for (const n of [500, 50000]) {
  const withR = G[`${n}-getById-r`];
  const k0 = `G-${n}-r0-getById`;
  const p0 = fig(k0, AFTER, (r) => r.pushUs.median), q0 = fig(k0, AFTER, (r) => r.removeUs.median);
  if (!withR || !p0) continue;
  for (const [lab, a, b] of [['push', withR.push, p0], ['removal', withR.rem, q0]]) {
    const r = a.med / b.med;
    P(`- (3) N = ${n}, ${lab} with 1 000 getById readers / with none: ${f(r, 3)} (<= 1.10 or overlap): ${check(`G.3 ${lab} ${n}`, r <= 1.10 || overlap(a, b), `ratio ${f(r, 3)}`)}`);
  }
}
P();

// ---- bench.js: choice 64 and the no-loss cases
P('## `bench.js`: `list replaceAt` against `list splice` (choice 64), and the cases most exposed to H22 (no loss: after / before)');
P();
const benchRows = [];
for (const nodes of [2000, 50000]) for (const build of [AFTER, BEFORE]) {
  for (let p = 1; p <= 99; p++) {
    const fn = path.join(dir, `bench-n${nodes}-${build}-p${p}.bench.json`);
    if (!fs.existsSync(fn)) continue;
    try { benchRows.push({ nodes, build, pass: p, j: JSON.parse(fs.readFileSync(fn, 'utf8')) }); } catch (e) { /* partial */ }
  }
}
const bfig = (nodes, build, key) => { const xs = benchRows.filter((x) => x.nodes === nodes && x.build === build).map((x) => x.j.cases[key] && x.j.cases[key].crafter).filter((v) => typeof v === 'number'); return xs.length ? rng(xs.map((v) => v * 1000)) : undefined; };
const keys = new Set();
for (const x of benchRows) for (const k of Object.keys(x.j.cases)) keys.add(k);
P('| n | case | after (us) | before (us) | ratio | verdict |');
P('|---|---|---|---|---|---|');
for (const nodes of [2000, 50000]) for (const k of [...keys].sort()) {
  const a = bfig(nodes, AFTER, k), b = bfig(nodes, BEFORE, k);
  if (!a || !b) continue;
  const x = verdictRatio(a, b);
  if (x.v === 'LOSS') fails.push(`bench n=${nodes} ${k}: ${f(x.ratio, 3)}`);
  P(`| ${nodes} | ${k} | ${f(a.med, 3)} [${f(a.lo, 3)}, ${f(a.hi, 3)}] | ${f(b.med, 3)} [${f(b.lo, 3)}, ${f(b.hi, 3)}] | ${f(x.ratio, 3)} | ${x.v} |`);
}
P();
for (const nodes of [2000, 50000]) for (const build of [AFTER, BEFORE]) {
  const s = bfig(nodes, build, 'list splice [0 readers]'), r = bfig(nodes, build, 'list replaceAt [0 readers]');
  if (!s || !r) continue;
  const ok = r.med <= s.med || overlap(r, s);
  P(`- n = ${nodes}, ${build}: \`list replaceAt\` ${f(r.med, 3)} us [${f(r.lo, 3)}, ${f(r.hi, 3)}] against \`list splice\` ${f(s.med, 3)} us [${f(s.lo, 3)}, ${f(s.hi, 3)}], ratio ${f(r.med / s.med, 3)}: ${build === AFTER ? check(`64 replaceAt n=${nodes}`, ok, `ratio ${f(r.med / s.med, 3)}`) : (ok ? 'ok' : 'slower')}`);
}
P();

P('## Criteria not met or losses');
P();
if (fails.length) for (const x of fails) P(`- ${x}`); else P('None.');
console.log(out.join('\n'));
