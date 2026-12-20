'use strict';
// Choice 62 of spec/API.md, "Bench" (instance assignment: `player.weapon = sword`). Public API only: the readers are autoruns of the
// core (never channels kept beside it, as in the spike `~/dev/_perf-ravioli/ivm/assign-bench.js`). One variant and one configuration
// per process, 5 passes, median and range in the JSON line printed at the end. Run under the lock of the judge
// (`flock ~/crafter.lock nice -n 10 node --expose-gc bench/assign.js ...`); `assign-run.sh` runs the whole matrix, `assign-agg.js` judges it.
//
//   node --expose-gc bench/assign.js --group A|B|C|D --variant <variant> --crafter <build folder> [--mobx <mobx folder>]
//        [--kind through|holders] [--passes 5] [--budget 3] [--fixed 0]
//   A  --size small|large --content same|one|all [--sub 0|1]
//   B  --kind ... [--per-leaf 1|10]         (large weapon, 300 leaves with a reader, `per-leaf` readers on each)
//   C  --leaves 1000|10000 --holders 0|10|100|1000 --content same|one --protocol create|moved [--within 1010]
//   D  --n 1000|10000 --mode push|assign    (no reader)
//
// Variants: `crafter` (the build given), `crafter-before` (the same code, the build before the lot: the label of the run only),
// `crafter-entry` (the plain input assigned, choice 55: a reference point, not the same semantics), `mobx-replace`, `mobx-select`
// (each deep reader reads through its own computed). The deep readers are of two kinds (`--kind`; MobX has `through` only):
//   through   each reads one leaf through the root: `() => root.weapon.g3.sub.f7`.
//   holders   each reads one leaf on a node it holds: `() => held[3].f7`. One parent autorun, created first, reads the field and the
//             places that lead to the nodes held, and writes them into a plain array at each run (the component that receives the
//             node and passes it on).
// One more autorun reads the field itself.
// Weapon (as in the spike): `small` = 5 number fields; `large` = 10 top fields and 10 groups of 20 fields, each with a nested node of
// 20 fields (410 leaves, 21 nodes). `C` widens the groups: S = 1 000 and 10 000 leaves (25 and 250 groups). Contents: `same` = the
// content of the old weapon; `one` = one leaf that has a reader differs; `all` = every leaf differs.
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const GROUP = opt('--group', 'A');
const VARIANT = opt('--variant', 'crafter');
const KIND = opt('--kind', 'through');
const CONTENT = opt('--content', 'same');
const SUB = Number(opt('--sub', 0));
const BUDGET = Number(opt('--budget', 3));
const PASSES = Number(opt('--passes', 5));
const FIXED = Number(opt('--fixed', 0));
const CRAFTER = opt('--crafter', undefined);
const MOBX = opt('--mobx', 'mobx');
const PROTOCOL = opt('--protocol', 'create');
const SIZE = GROUP === 'A' ? opt('--size', 'small') : 'large';
const F = 20;
let T = SIZE === 'small' ? 5 : 10, G = SIZE === 'small' ? 0 : 10;
if (GROUP === 'C') G = Math.round((Number(opt('--leaves', 1000)) - T) / (2 * F));
const LEAVES = T + G * 2 * F;
const HOLDERS_C = Number(opt('--holders', 10));
const PER_LEAF = Number(opt('--per-leaf', 1));
const LEAF_READERS = GROUP === 'C' ? HOLDERS_C : GROUP === 'B' ? 300 : (SIZE === 'small' ? 4 : 300);
const READERS = GROUP === 'D' ? 0 : LEAF_READERS * (GROUP === 'B' ? PER_LEAF : 1);
const N = Number(opt('--n', 1000));
const MODE = opt('--mode', 'push');

const gc = typeof global.gc === 'function' ? () => global.gc() : () => {};
const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };
const now = () => Number(process.hrtime.bigint()) / 1e6;
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mb = (b) => Math.round((b / 1048576) * 100) / 100;
let sink = 0;

// ---- the weapon: leaf number -> path
function leafPath(i) {
  if (i < T) return [`t${i}`];
  const j = i - T, g = Math.floor(j / (2 * F)), r = j % (2 * F);
  return r < F ? [`g${g}`, `f${r}`] : [`g${g}`, 'sub', `f${r - F}`];
}
// `--within W` (case C of choice 62, corrected: `--within 1010`) spreads the holders over the first W leaves only, so that two sizes
// of the instance carry the same readers on the same nodes and only the part nobody reads grows. Without it: every leaf (unchanged).
const WITHIN = Math.min(LEAVES, Number(opt('--within', LEAVES)));
const readerLeaf = (j) => (LEAF_READERS === 0 ? 0 : Math.floor(((j % LEAF_READERS) * WITHIN) / LEAF_READERS) % WITHIN);
const TARGET = LEAF_READERS === 0 ? 0 : readerLeaf(LEAF_READERS - 1); // the leaf that differs in the case `one`
const WRITE_LEAF = TARGET;
let wcur = null; // B: the value the last in-place write gave to the written leaf (the next assignment has equal content)
function contentAt(s) {
  const val = (i) => (wcur !== null && i === WRITE_LEAF ? wcur : CONTENT === 'all' ? i + (s + 2) * 1000 : CONTENT === 'one' && i === TARGET ? i + (s + 2) * 1000 : i);
  const w = {};
  for (let i = 0; i < T; i++) w[`t${i}`] = val(i);
  for (let g = 0; g < G; g++) {
    const grp = {}, sub = {}, base = T + g * 2 * F;
    for (let f = 0; f < F; f++) { grp[`f${f}`] = val(base + f); sub[`f${f}`] = val(base + F + f); }
    grp.sub = sub;
    w[`g${g}`] = grp;
  }
  return w;
}
const getter = (p) => (p.length === 1 ? (w) => w[p[0]] : p.length === 2 ? (w) => w[p[0]][p[1]] : (w) => w[p[0]][p[1]][p[2]]);
const nodeOf = (w, place) => { let n = w; for (let i = 0; i < place.length; i++) n = n[place[i]]; return n; };

// ---- variants: { step(s, input), write(s)?, wakes(), parentWakes(), fieldWakes(), patches(), reset() }
function mobxVariant(select) {
  const M = require(path.resolve(MOBX));
  M.configure({ enforceActions: 'never' });
  const player = M.observable({ name: 'p', weapon: contentAt(-1) });
  let wakes = 0, fieldWakes = 0;
  M.autorun(() => { fieldWakes++; sink += player.weapon ? 1 : 0; });
  for (let j = 0; j < READERS; j++) {
    const get = getter(leafPath(readerLeaf(j)));
    if (select) {
      const sel = M.computed(() => get(player.weapon));
      M.autorun(() => { wakes++; sink += sel.get(); });
    } else M.autorun(() => { wakes++; sink += get(player.weapon); });
  }
  const wp = getter(leafPath(WRITE_LEAF));
  return {
    step(s, input) { M.runInAction(() => { player.weapon = input; }); },
    write(s) { M.runInAction(() => { const p = leafPath(WRITE_LEAF); let n = player.weapon; for (let i = 0; i < p.length - 1; i++) n = n[p[i]]; n[p[p.length - 1]] = s; }); },
    wakes: () => wakes, parentWakes: () => 0, fieldWakes: () => fieldWakes, patches: () => 0,
    reset() { wakes = 0; fieldWakes = 0; },
  };
}

function crafterVariant(kind) {
  const C = require(path.resolve(CRAFTER));
  const nums = (prefix, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, C.num]));
  const Sub = C.model('Sub', nums('f', F));
  const Group = C.model('Group', { ...nums('f', F), sub: Sub });
  const groups = Object.fromEntries(Array.from({ length: G }, (_, g) => [`g${g}`, Group]));
  const Weapon = C.model('Weapon', { ...nums('t', T), ...groups });
  const Player = C.model('Player', { name: C.str, weapon: Weapon, pool: C.list(Weapon) });
  const c = C.createContainer(Player, { input: { name: 'p', weapon: contentAt(-1), pool: [] } });
  const tx = typeof c.transaction === 'function' ? (fn) => c.transaction(fn) : (fn) => c.step(fn);
  const root = c.root;
  let wakes = 0, fieldWakes = 0, parentWakes = 0, patches = 0;
  if (SUB) c.subscribe((b) => { patches += b.patches.length; });
  const held = new Array(READERS);
  if (KIND === 'holders' && READERS > 0) {
    // the parent: created first, reads the field and the places that lead to the nodes held, writes them into `held`
    const places = new Map(); // key -> { place, js: [reader numbers] }
    for (let j = 0; j < READERS; j++) {
      const p = leafPath(readerLeaf(j)), place = p.slice(0, -1), key = place.join('.');
      if (!places.has(key)) places.set(key, { place, js: [] });
      places.get(key).js.push(j);
    }
    const list = [...places.values()];
    c.autorun(() => {
      parentWakes++;
      const w = root.weapon;
      for (let i = 0; i < list.length; i++) { const n = nodeOf(w, list[i].place); for (const j of list[i].js) held[j] = n; }
    });
  } else if (KIND === 'holders') {
    c.autorun(() => { parentWakes++; sink += root.weapon ? 1 : 0; });
  }
  c.autorun(() => { fieldWakes++; sink += root.weapon ? 1 : 0; });
  for (let j = 0; j < READERS; j++) {
    const p = leafPath(readerLeaf(j));
    if (KIND === 'holders') { const key = p[p.length - 1]; c.autorun(() => { wakes++; sink += held[j][key]; }); }
    else { const get = getter(p); c.autorun(() => { wakes++; sink += get(root.weapon); }); }
  }
  const out = {
    wakes: () => wakes, parentWakes: () => parentWakes, fieldWakes: () => fieldWakes, patches: () => patches,
    reset() { wakes = 0; fieldWakes = 0; parentWakes = 0; patches = 0; },
    write(s) { const p = leafPath(WRITE_LEAF); tx((r) => { let n = r.weapon; for (let i = 0; i < p.length - 1; i++) n = n[p[i]]; n[p[p.length - 1]] = s; }); },
    // instances built beforehand, in a list of the root (protocol `moved`)
    fill(k, inputAt) { tx((r) => { for (let i = 0; i < k; i++) r.pool.push(c.create(Weapon, inputAt(i))); }); },
    c, Weapon,
  };
  if (kind === 'entry') return { ...out, step(s, input) { tx((r) => { r.weapon = input; }); } };
  if (PROTOCOL === 'moved' && GROUP === 'C') return { ...out, step() { tx((r) => { r.weapon = r.pool.shift(); }); } };
  return { ...out, step(s, input) { tx((r) => { r.weapon = c.create(Weapon, input); }); } };
}

function crafterListVariant() { // group D
  const C = require(path.resolve(CRAFTER));
  const Todo = C.model('Todo', { title: C.str, done: C.bool, n: C.num });
  const Board = C.model('Board', { todos: C.list(Todo) });
  const todoInput = (i, s) => ({ title: `t${s}-${i}`, done: false, n: i });
  const c = C.createContainer(Board, { input: { todos: Array.from({ length: N }, (_, i) => todoInput(i, -1)) } });
  const tx = typeof c.transaction === 'function' ? (fn) => c.transaction(fn) : (fn) => c.step(fn);
  const base = { wakes: () => 0, parentWakes: () => 0, fieldWakes: () => 0, patches: () => 0, reset() {} };
  if (MODE === 'push') return { ...base, step(s) { tx((r) => { r.todos.clear(); for (let i = 0; i < N; i++) r.todos.push(c.create(Todo, todoInput(i, s))); }); } };
  return { ...base, step(s) { tx((r) => { const a = new Array(N); for (let i = 0; i < N; i++) a[i] = c.create(Todo, todoInput(i, s)); r.todos = a; }); } };
}

function build() {
  if (GROUP === 'D') return crafterListVariant();
  if (VARIANT === 'mobx-replace') return mobxVariant(false);
  if (VARIANT === 'mobx-select') return mobxVariant(true);
  if (VARIANT.startsWith('crafter')) return crafterVariant(VARIANT === 'crafter-entry' ? 'entry' : 'instance');
  throw new Error(`unknown variant ${VARIANT}`);
}

// ---------------------------------------------------------------------------------------------------
const h0 = heap();
const v = build();
let stepNo = 0;
const inputsFor = (n) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = contentAt(stepNo++); return a; };
const PAIR = GROUP === 'B'; // an assignment of equal content, then a write of one leaf of the instance in place
let executed = 0; // assignments done so far (the heap checkpoints of B are at 1 000 and 11 000)
const one = (s, input, t) => { // one assignment (B: the pair, the two parts timed apart)
  executed++;
  if (!PAIR) { v.step(s, input); return; }
  input = contentAt(s); // built now, so that it holds the value of the last write
  const a = now(); v.step(s, input); const b = now(); wcur = 1e6 + executed; v.write(wcur); t.write += now() - b; t.assign += b - a;
};
const tm = { assign: 0, write: 0 };
let stepsPerPass, passes = PASSES;
const maxSteps = GROUP === 'D' ? 400 : GROUP === 'C' ? 400 : SIZE === 'small' ? 20000 : 2000;
const movedC = GROUP === 'C' && PROTOCOL === 'moved' && VARIANT !== 'crafter-entry';
let heapAt1000 = null, heapAt6000 = null, heapAt11000 = null;
if (movedC) {
  // every instance of the timed part is built before: probe (20) + warm + passes
  const probeN = 12;
  const total = (FIXED > 0 ? FIXED : 20) * (FIXED > 0 ? 1 : PASSES) + probeN + 8;
  stepsPerPass = FIXED > 0 ? FIXED : 20;
  v.fill(probeN, (i) => contentAt(i));
  for (let i = 0; i < probeN; i++) v.step(i, null);
  v.fill(stepsPerPass * passes, (i) => contentAt(probeN + i));
  stepNo = probeN + stepsPerPass * passes;
} else if (FIXED > 0) {
  stepsPerPass = FIXED;
  for (const input of inputsFor(Math.min(FIXED, 50))) one(0, input, tm);
} else {
  const probe = inputsFor(300);
  const t0 = now();
  let done = 0;
  while (done < probe.length && (done < 10 || now() - t0 < 400)) { one(done, probe[done], tm); done++; }
  const stepMs = (now() - t0) / done;
  stepsPerPass = Math.max(10, Math.min(maxSteps, Math.round((BUDGET * 1000) / PASSES / stepMs)));
}
if (GROUP === 'B') { // the heap after 1 000 assignments
  while (executed < 1000) one(executed, contentAt(executed), tm);
  heapAt1000 = mb(heap());
}
const h1 = heap();
v.reset();
tm.assign = 0; tm.write = 0;
const perStep = [], perAssign = [], perWrite = [];
let total = 0;
for (let p = 0; p < passes; p++) {
  const inputs = movedC ? null : inputsFor(stepsPerPass);
  gc();
  tm.assign = 0; tm.write = 0;
  const t0 = now();
  for (let s = 0; s < stepsPerPass; s++) one(s, movedC ? null : inputs[s], tm);
  perStep.push((now() - t0) / stepsPerPass);
  perAssign.push(tm.assign / stepsPerPass); perWrite.push(tm.write / stepsPerPass);
  total += stepsPerPass;
}
const counts = { wakes: v.wakes(), parent: v.parentWakes(), field: v.fieldWakes(), patches: v.patches() };
if (GROUP === 'B') { // top up to 11 000 assignments for the heap
  while (executed < 6000) one(executed, contentAt(executed), tm);
  heapAt6000 = mb(heap()); // a diagnostic between the two: a leak grows by steps, the JIT and the caches do not
  while (executed < 11000) one(executed, contentAt(executed), tm);
  heapAt11000 = mb(heap());
}
const r2 = (x) => Math.round(x * 100) / 100;
const res = {
  group: GROUP, variant: VARIANT, kind: VARIANT.startsWith('mobx') ? 'through' : KIND, size: SIZE, content: CONTENT, sub: SUB,
  leaves: GROUP === 'D' ? undefined : LEAVES, readers: READERS, leafReaders: LEAF_READERS, perLeaf: GROUP === 'B' ? PER_LEAF : undefined,
  protocol: GROUP === 'C' ? PROTOCOL : undefined, within: args.includes('--within') ? WITHIN : undefined, n: GROUP === 'D' ? N : undefined, mode: GROUP === 'D' ? MODE : undefined,
  steps: stepsPerPass, passes,
  usMedian: r2(median(perStep) * 1000), usMin: r2(Math.min(...perStep) * 1000), usMax: r2(Math.max(...perStep) * 1000),
  assignUsMedian: PAIR ? r2(median(perAssign) * 1000) : undefined, assignUsMin: PAIR ? r2(Math.min(...perAssign) * 1000) : undefined, assignUsMax: PAIR ? r2(Math.max(...perAssign) * 1000) : undefined,
  writeUsMedian: PAIR ? r2(median(perWrite) * 1000) : undefined,
  wakesPerAssign: r2(counts.wakes / total), parentWakesPerAssign: r2(counts.parent / total), fieldWakesPerAssign: r2(counts.field / total),
  patchesPerAssign: SUB ? r2(counts.patches / total) : undefined,
  retainedMB: mb(h1 - h0), heapEndMB: mb(heap()), heapAt1000, heapAt6000, heapAt11000,
  sink: sink % 1000, node: process.version,
};
console.log(JSON.stringify(res));
