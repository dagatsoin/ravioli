'use strict';
// Choice 63 of spec/API.md, "Bench": `list.getById(id)` against a search of the list. Public API only, one variant and one configuration
// per process, 5 passes, median and range in the JSON line printed at the end. Run under the lock of the judge
// (`flock ~/crafter.lock nice -n 10 node --expose-gc bench/get-by-id.js ...`); `assign-run.sh` runs the matrix, `assign-agg.js` judges it.
//
//   node --expose-gc bench/get-by-id.js --variant find|loop|getById --n 500|50000 --readers 0|1000 --crafter <build folder>
//        [--passes 5] [--budget 2]
//
// A list of N todos; the element looked for sits in the middle. Variants: `find` (`list.toArray().find(t => idOf(t) === id)`), `loop` (a
// `for...of` that stops at the element), `getById`.
//   --readers 0     ns per lookup outside any reader, for an id that is present and for one that is absent; the three steps with no reader
//                   (the reference of criterion 3).
//   --readers 1000  1 000 autoruns that each show the title of one element, found by the variant (`find` or `getById`); three steps are
//                   timed and the readers woken counted: a push of one todo, the removal of one todo that no reader shows (the one pushed
//                   before), the write of one title; and the heap retained after gc by the 1 000 readers.
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const VARIANT = opt('--variant', 'getById');
const N = Number(opt('--n', 500));
const READERS = Number(opt('--readers', 0));
const PASSES = Number(opt('--passes', 5));
const BUDGET = Number(opt('--budget', 2)); // seconds per measure, all passes together
const CRAFTER = opt('--crafter', undefined);

const gc = typeof global.gc === 'function' ? () => global.gc() : () => {};
const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };
const now = () => Number(process.hrtime.bigint()) / 1e6;
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r2 = (x) => Math.round(x * 100) / 100;
let sink = 0;

const C = require(path.resolve(CRAFTER));
const Todo = C.model('Todo', { title: C.str, done: C.bool, n: C.num });
const Board = C.model('Board', { todos: C.list(Todo) });
const todoInput = (i) => ({ title: `t${i}`, done: false, n: i });
const c = C.createContainer(Board, { input: { todos: Array.from({ length: N }, (_, i) => todoInput(i)) } });
const tx = typeof c.transaction === 'function' ? (fn) => c.transaction(fn) : (fn) => c.step(fn);
const root = c.root;
const idOf = C.idOf;
const middle = idOf(root.todos.at(N >> 1));

const lookup = {
  find: (id) => root.todos.toArray().find((t) => idOf(t) === id),
  loop: (id) => { for (const t of root.todos) if (idOf(t) === id) return t; return undefined; },
  getById: (id) => root.todos.getById(id),
}[VARIANT];
if (!lookup) throw new Error(`unknown variant ${VARIANT}`);

/** Repeats `fn` until a pass has run for BUDGET / PASSES seconds (at least `min` times); 5 passes, ns per call, median and range. */
function timed(fn, min) {
  let reps = min, t0 = now();
  for (let i = 0; i < min; i++) fn(i);
  const first = (now() - t0) / min;
  reps = Math.max(min, Math.min(1e6, Math.round((BUDGET * 1000) / PASSES / first)));
  const per = [];
  for (let p = 0; p < PASSES; p++) {
    gc();
    const a = now();
    for (let i = 0; i < reps; i++) fn(i);
    per.push(((now() - a) / reps) * 1e6);
  }
  return { median: r2(median(per)), min: r2(Math.min(...per)), max: r2(Math.max(...per)), reps };
}

const res = { variant: VARIANT, n: N, readers: READERS, node: process.version };
let wakes = 0;
sink += lookup(middle) ? 1 : 0; sink += c.autorun(() => { sink += 0; }) ? 1 : 0; // warm the paths the readers use, so the heap difference is the readers'
heap();
const h0 = heap();
if (READERS > 0) {
  // each reader shows the title of one element, spread over the list (never the last ones: the steps push and pop there)
  let onWritten = 0;
  for (let j = 0; j < READERS; j++) {
    const pos = Math.floor((j * (N - 1)) / READERS); // N < 1 000: several readers share an element
    if (pos === 0) onWritten++;
    const el = root.todos.at(pos);
    const id = idOf(el);
    c.autorun(() => { wakes++; const t = lookup(id); sink += t ? t.title.length : 0; });
  }
  res.heapReadersKB = r2((heap() - h0) / 1024);
  res.readersOnWritten = onWritten; // the readers that show the element whose title is written: the wakes of a write
}
res.readerCount = READERS;

// ---- lookups outside any reader (readers 0 only: with readers, `autorun` has no part in it either, but the cost is the same)
if (READERS === 0) {
  res.presentNs = timed(() => { sink += lookup(middle) ? 1 : 0; }, 5);
  res.absentNs = timed(() => { sink += lookup('nope') ? 1 : 0; }, 5);
}

// ---- the three steps: push one todo, remove the one pushed (no reader shows it), write one title (the first reader's element)
let fresh = N;
const writeEl = root.todos.at(0);
function steps() {
  const push = [], pop = [], write = [];
  let wPush = 0, wPop = 0, wWrite = 0, total = 0;
  // size one pair, then spend BUDGET / PASSES per pass
  const probe = () => { const a = now(); tx((r) => { r.todos.push(c.create(Todo, todoInput(fresh++))); }); tx((r) => { r.todos.pop(); }); return now() - a; };
  probe();
  const one = Math.max(probe(), 0.001);
  const reps = Math.max(2, Math.min(5000, Math.round((BUDGET * 1000) / PASSES / one)));
  for (let p = 0; p < PASSES; p++) {
    gc();
    let tp = 0, tq = 0, tw = 0;
    wakes = 0; let wp = 0, wq = 0, ww = 0;
    for (let i = 0; i < reps; i++) {
      let w0 = wakes, a = now();
      tx((r) => { r.todos.push(c.create(Todo, todoInput(fresh++))); });
      tp += now() - a; wp += wakes - w0;
      w0 = wakes; a = now();
      tx((r) => { r.todos.pop(); });
      tq += now() - a; wq += wakes - w0;
      w0 = wakes; a = now();
      tx(() => { writeEl.title = `w${fresh++}`; });
      tw += now() - a; ww += wakes - w0;
    }
    push.push((tp / reps) * 1000); pop.push((tq / reps) * 1000); write.push((tw / reps) * 1000);
    wPush += wp; wPop += wq; wWrite += ww; total += reps;
  }
  const stat = (xs) => ({ median: r2(median(xs)), min: r2(Math.min(...xs)), max: r2(Math.max(...xs)) });
  return { pushUs: stat(push), removeUs: stat(pop), writeUs: stat(write), wakesPerPush: r2(wPush / total), wakesPerRemove: r2(wPop / total), wakesPerWrite: r2(wWrite / total), reps };
}
Object.assign(res, steps());
res.sink = sink % 1000;
console.log(JSON.stringify(res));
