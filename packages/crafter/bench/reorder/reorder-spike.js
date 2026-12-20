// Reorder threshold bench (choice 52): step cost with a subscriber in the `move` form and in the `reorder` form, in the
// default form (what the build really does), `applyBatch` cost on a twin, and batch bytes, on a grid of r (residents of
// the collection) and m (residents that move), for a list, a Map and a Set.
//
// usage: node --expose-gc bench/reorder/reorder-spike.js BUILD KIND [--mode partial|full] [--rs 4,8,...] [--ms-list 1,3,8,...]
//                                                       [--win 5] [--ms 25]
//   BUILD  a build folder (the `tsc` output of bench/build.sh, or ~/crafter-builds/l0-build-<sha>)
//   KIND   list | map | set
//   --mode partial (default): m residents spread over the collection are moved (list: swapped pairwise; map / set:
//          deleted and re-added, so they end up last); a list also does one move of one element for m = 1.
//          full: the whole collection is reordered (list reverse; map / set clear and refill in reverse).
//   --rs        r values (default 4,8,16,32,64,128,256,512,1024,2048,6250)
//   --ms-list   m values to try (default 1,2,3,4,5,6,8,10,12,16,20,24,32,40,48,64,96,...,4096,6250), kept when m <= r
//               (and m <= r / 2 for map and set, where rotating m residents leaves at most r / 2 movers); r itself is added for lists
//   --win       windows per figure (default 5); --ms  target duration of a window in ms (default 25)
// One JSON line per (r, m) point on stdout: nosub_us, m_true (the real number of residents that moved, from the LIS of the
// order), and for each form {patches, bytes, ops, apply_us, step_us} (us per step with a subscriber; us per batch applied
// on a twin). Forms: move, reorder (forced), default (the build as it is).
//
// FORCING A FORM. The build has no switch for the form, and this bench does not touch `src/`. The form is forced IN MEMORY:
// while `emit.js` of the build is loaded (Module.prototype._compile), the constants of the rule are rewritten in the source
// text (`m >= 3` becomes `m >= MIN`, `8 * m > r` becomes `RATIO * m > r`, six places), with MIN = 1e9 for the move form and
// MIN = 1, RATIO = 1e9 for the reorder form, on a fresh load of the build for each form. Nothing is written on disk. The
// patches of each batch confirm the form (`ops`). The rewrite checks that every pattern is found exactly once: if a later
// version of emit.ts words the rule differently the bench prints `{"unpatchable": ...}` and measures the default form only
// (the figures of the default form stay comparable from one version to the next; update SUBS below to get the forced forms back).
const path = require("path");
const Module = require("module");
const BUILD = path.resolve(process.argv[2]);
const KIND = process.argv[3];
const argv = process.argv.slice(4);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const RS = opt("--rs", "4,8,16,32,64,128,256,512,1024,2048,6250").split(",").map(Number);
const MLIST = opt("--ms-list", "1,2,3,4,5,6,8,10,12,16,20,24,32,40,48,64,96,128,192,256,384,512,768,1024,1536,2048,3072,4096,6250").split(",").map(Number);
const WIN = Number(opt("--win", 5));
const WMS = Number(opt("--ms", 25));
const MODE = opt("--mode", "partial"); // partial | full
if (!["list", "map", "set"].includes(KIND)) { console.error("KIND: list | map | set"); process.exit(1); }

let params = null;
const origCompile = Module.prototype._compile;
const SUBS = [
  [/c\.\$cells\.length < 3/g, (p) => `c.$cells.length < ${p.min}`],
  [/stays < 3 \|\| 8 \* stays <=/g, (p) => `stays < ${p.min} || ${p.ratio} * stays <=`],
  [/d >= 3 && 8 \* d > r/g, (p) => `d >= ${p.min} && ${p.ratio} * d > r`],
  [/if \(n >= 3\)/g, (p) => `if (n >= ${p.min})`],
  [/n >= 3 && 8 \* n >/g, (p) => `n >= ${p.min} && ${p.ratio} * n >`],
  [/m < 3 \|\| 8 \* m <=/g, (p) => `m < ${p.min} || ${p.ratio} * m <=`],
];
Module.prototype._compile = function (content, filename) {
  if (params && !params.noPatch && filename.startsWith(BUILD) && filename.endsWith("/emit.js")) {
    for (const [re, to] of SUBS) {
      const found = (content.match(re) || []).length;
      if (found !== 1) throw new Error(`patch ${re} found ${found} times in ${filename}`);
      content = content.replace(re, () => to(params));
    }
  }
  return origCompile.call(this, content, filename);
};
function load(p) {
  params = p;
  for (const k of Object.keys(require.cache)) if (k.startsWith(BUILD)) delete require.cache[k];
  try { return require(BUILD); } finally { params = null; }
}
const FORMS = { move: { min: 1e9, ratio: 8 }, reorder: { min: 1, ratio: 1e9 }, default: { noPatch: true } };
let FORCED = true;
try { load(FORMS.move); load(FORMS.reorder); } catch (e) {
  FORCED = false;
  console.log(JSON.stringify({ kind: KIND, mode: MODE, unpatchable: String(e && e.message || e).slice(0, 200) }));
}

function lisLen(a) { // strictly increasing, patience
  const t = [];
  for (const x of a) {
    let lo = 0, hi = t.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (t[mid] < x) lo = mid + 1; else hi = mid; }
    t[lo] = x;
  }
  return t.length;
}
const hr = () => Number(process.hrtime.bigint());
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

function makeWorld(C, r, sub) {
  const { createContainer, model, list, map, set, num, str } = C;
  const Meta = model("Meta", { v: num });
  const Item = model("Item", { name: str, n: num, meta: Meta });
  const Root = model("Root", { list: list(Item), byId: map(Item), party: set(num) });
  const itemInput = (id) => ({ name: "n" + id, n: id, meta: { v: id } });
  const input = {
    list: KIND === "list" ? Array.from({ length: r }, (_, i) => itemInput(i)) : [],
    byId: {}, party: [],
  };
  if (KIND === "map") for (let i = 0; i < r; i++) input.byId["k" + i] = itemInput(i);
  if (KIND === "set") input.party = Array.from({ length: r }, (_, i) => i);
  const c = createContainer(Root, { input });
  const w = { c, batches: null, r };
  if (sub) c.subscribe((b) => { if (w.batches) w.batches.push(b); w.last = b; });
  return w;
}

// An operation returns step() and shadow() (the keys in the order after the step, to count the real movers).
function makeOp(w, m) {
  const { c, r } = w;
  if (KIND === "list") {
    let ord = Array.from({ length: r }, (_, i) => i); // ids by position
    const idx = Array.from({ length: m }, (_, k) => Math.floor((k * r) / m));
    if (m === 1 && MODE !== "full") { // one move, alternating: the first element to the middle, then back
      let flip = false, done = false;
      const mid = r >> 1;
      return {
        step: () => { done = flip; c.transaction((rr) => { if (!flip) rr.list.move(0, mid); else rr.list.move(mid, 0); }); flip = !flip; },
        shadow: () => { if (!done) { const x = ord.shift(); ord.splice(mid, 0, x); } else { const x = ord.splice(mid, 1)[0]; ord.unshift(x); } return ord; },
        order: () => ord,
      };
    }
    return {
      step: () => c.transaction((rr) => {
        if (MODE === "full") rr.list.reverse();
        else for (let a = 0, b = m - 1; a < b; a++, b--) rr.list.swap(idx[a], idx[b]);
      }),
      shadow: () => {
        if (MODE === "full") ord.reverse();
        else for (let a = 0, b = m - 1; a < b; a++, b--) { const t = ord[idx[a]]; ord[idx[a]] = ord[idx[b]]; ord[idx[b]] = t; }
        return ord;
      },
      order: () => ord,
    };
  }
  if (KIND === "map") {
    let ord = Array.from({ length: r }, (_, i) => "k" + i);
    let pick = null;
    return {
      step: () => c.transaction((rr) => {
        const mp = rr.byId;
        if (MODE === "full") {
          const ks = Array.from(mp.keys()).reverse();
          const vs = ks.map((k) => mp.get(k));
          mp.clear();
          ks.forEach((k, i) => mp.set(k, vs[i]));
        } else {
          const ks = Array.from(mp.keys());
          pick = Array.from({ length: m }, (_, k) => ks[Math.floor((k * r) / m)]);
          const vs = pick.map((k) => mp.get(k));
          pick.forEach((k) => mp.delete(k));
          pick.forEach((k, i) => mp.set(k, vs[i]));
        }
      }),
      shadow: () => {
        if (MODE === "full") ord = ord.slice().reverse();
        else { const s = new Set(pick); ord = ord.filter((k) => !s.has(k)).concat(pick); }
        return ord;
      },
      order: () => ord,
    };
  }
  let ord = Array.from({ length: r }, (_, i) => i); // set
  let pick = null;
  return {
    step: () => c.transaction((rr) => {
      const st = rr.party;
      if (MODE === "full") {
        const vs = Array.from(st.values()).reverse();
        st.clear();
        vs.forEach((v) => st.add(v));
      } else {
        const vs = Array.from(st.values());
        pick = Array.from({ length: m }, (_, k) => vs[Math.floor((k * r) / m)]);
        pick.forEach((v) => st.delete(v));
        pick.forEach((v) => st.add(v));
      }
    }),
    shadow: () => {
      if (MODE === "full") ord = ord.slice().reverse();
      else { const s = new Set(pick); ord = ord.filter((k) => !s.has(k)).concat(pick); }
      return ord;
    },
    order: () => ord,
  };
}

function measureStep(op) {
  for (let i = 0; i < 12; i++) op.step();
  if (global.gc) global.gc();
  let t = hr(); op.step(); op.step(); op.step(); const one = Math.max(1, (hr() - t) / 3);
  const K = Math.max(5, Math.min(2000, Math.floor((WMS * 1e6) / one))); // a window lasts about WMS
  const xs = [];
  for (let wi = 0; wi < WIN; wi++) {
    t = hr();
    for (let i = 0; i < K; i++) op.step();
    xs.push((hr() - t) / K / 1000); // us per step
  }
  return median(xs);
}

function point(r, m) {
  const res = { r, m_req: m };
  const forms = FORCED ? ["move", "reorder", "default"] : ["default"];
  { // no subscriber: the mutation itself (nothing is emitted, so the form is irrelevant)
    const C = load(FORMS.default);
    const w = makeWorld(C, r, false);
    res.nosub_us = measureStep(makeOp(w, m));
  }
  for (const f of forms) {
    const C = load(FORMS[f]);
    const w = makeWorld(C, r, true);
    const op = makeOp(w, m);
    const twin = makeWorld(C, r, false); // same input, no subscriber: applies the batches of w
    for (let i = 0; i < 12; i++) { w.batches = []; op.step(); op.shadow(); for (const b of w.batches) twin.c.applyBatch(b); }
    const before = op.order().slice();
    w.batches = [];
    op.step();
    const after = op.shadow().slice();
    const bs = w.batches;
    for (const b of bs) twin.c.applyBatch(b);
    const pos = new Map(before.map((k, i) => [k, i]));
    res.m_true = after.length - lisLen(after.map((k) => pos.get(k)));
    const b = bs[0];
    const ops = {};
    if (b) for (const p of b.patches) ops[p.op] = (ops[p.op] || 0) + 1;
    res[f] = { patches: b ? b.patches.length : 0, bytes: b ? JSON.stringify(b.patches).length : 0, ops };
    // applyBatch on the twin: capture K batches from w (twin kept in step with w), then time their application
    const stepUs = (() => { const t = hr(); for (let i = 0; i < 3; i++) { w.batches = []; op.step(); for (const bb of w.batches) twin.c.applyBatch(bb); } return (hr() - t) / 3000; })();
    const K = Math.max(4, Math.min(300, Math.floor((WMS * 1e3) / Math.max(1, stepUs))));
    const xs = [];
    for (let wi = 0; wi < WIN; wi++) {
      w.batches = [];
      for (let i = 0; i < K; i++) op.step();
      const cap = w.batches;
      w.batches = null;
      const t = hr();
      for (const bb of cap) twin.c.applyBatch(bb);
      xs.push((hr() - t) / cap.length / 1000);
    }
    res[f].apply_us = median(xs);
    w.batches = null;
    res[f].step_us = measureStep(op); // step cost with the subscriber (twin no longer used)
  }
  return res;
}

function ms(r) {
  if (MODE === "full") return [r];
  const out = new Set(MLIST.filter((m) => m <= r && (KIND === "list" || m <= r / 2)));
  if (KIND === "list") out.add(r);
  return [...out].sort((a, b) => a - b);
}

for (const r of RS) {
  for (const m of ms(r)) {
    try {
      console.log(JSON.stringify({ kind: KIND, mode: MODE, ...point(r, m) }));
    } catch (e) {
      console.log(JSON.stringify({ kind: KIND, mode: MODE, r, m_req: m, error: String(e && e.message || e).slice(0, 200) }));
    }
  }
}
