// Preload for the mixed-process measure (open-shape lot, round 3): warms an observable() workload in the SAME process
// as bench.js, before bench.js loads and runs the declared cases, so the declared cases run on code whose inline
// caches have already seen open-shape objects.
//
//   MIXED=warm|interleave MIXED_BUILD=<build folder> node --expose-gc --require ./bench/mixed-warm.js bench/bench.js
//        --crafter <the same build folder> ...
//
//   MIXED=warm        the workload runs once, before anything (rounds = MIXED_ROUNDS, default 40).
//   MIXED=interleave  the same warm-up, and global.gc() (which bench.js calls before every window, outside the timing)
//                     also runs a short observable workload first: observable steps sit between the declared windows.
//   MIXED unset       nothing (declared-only process).
//
// MIXED_BUILD must resolve to the same module file as bench.js's --crafter (same path), so both share the classes.
const path = require("path");
const MODE = process.env.MIXED || "";
if (MODE) {
  const b = path.resolve(process.env.MIXED_BUILD);
  const C = require(b.endsWith(".js") ? b : path.join(b, "index.js"));
  const { createObservableContainer, keys, remove } = C;
  const ROUNDS = Number(process.env.MIXED_ROUNDS || 40);
  let errors = 0, sink = 0;
  // MIXED_ONLY=a,b: only these parts run after the base (create + a field write). Parts: readers pending addkey coll drop
  // remove destroy replica objkey. Unset: all of them.
  const ONLY = process.env.MIXED_ONLY !== undefined ? new Set(process.env.MIXED_ONLY.split(",").filter(Boolean)) : null;
  const on = (p) => !ONLY || ONLY.has(p);
  const why = {};
  const tryit = (f) => { try { return f(); } catch (e) { errors++; const k = String((e && ((e.code || "") + " " + e.message)) || e).replace(/\d+/g, "#").slice(0, 80); why[k] = (why[k] || 0) + 1; return undefined; } };
  const plain = (i) => ({ id: i, name: `n${i}`, n: i, v: null, tags: [], m: new Map() });

  // one round: an observable container, a replica fed by applyBatch, and every open-shape path
  function round(N) {
    const S = createObservableContainer();
    const batches = [];
    S.subscribe((b) => { batches.push(JSON.parse(JSON.stringify(b))); });
    const objs = new Array(N);
    S.step(() => { for (let i = 0; i < N; i++) objs[i] = S.observable(plain(i)); });
    const stops = [];
    for (let i = 0; i < N; i++) { const o = objs[i]; tryit(() => S.step(() => { o.n = i + 3; })); } // base: a field written
    if (on("readers")) for (let i = 0; i < N; i += 7) { const o = objs[i]; stops.push(S.autorun(() => { sink += o.n + (o.v | 0) + (o.extra | 0) + o.tags.length + keys(o).length; })); }
    if (on("pending")) for (let i = 0; i < N; i++) { const o = objs[i]; tryit(() => S.step(() => { o.v = i + 1; })); }           // waiting null, type fixed
    if (on("addkey")) for (let i = 0; i < N; i++) { const o = objs[i]; tryit(() => S.step(() => { o.extra = i; })); }         // added key
    if (on("coll")) for (let i = 0; i < N; i++) { const o = objs[i]; tryit(() => S.step(() => { o.tags.push(i);o.m.set("k0", i); })); } // collections
    if (on("addkey")) for (let i = 0; i < N; i++) { const o = objs[i]; tryit(() => S.step(() => { o.n = i + 5; o.extra = i + 1; })); }
    if (on("drop")) for (let i = 0; i < N; i += 2) { const o = objs[i]; tryit(() => S.step(() => { o.tags =[i, i + 1]; })); }  // a collection dropped by assignment
    if (on("remove")) for (let i = 0; i < N; i += 3) { const o = objs[i]; tryit(() => S.step(() => { remove(o, "extra"); })); }  // key removed
    if (on("destroy")) for (let i = 0; i < N; i += 11) { const o = objs[i]; tryit(() => S.step(() => { C.destroy(o); })); }
    // the replica: a fresh container that follows S from its first batch and replays the recorded batches (applyBatch)
    const S3 = createObservableContainer();
    const R3 = createObservableContainer({ hydration: S3.getHydration() });
    R3.subscribe((b) => { sink += b.patches.length; });
    if (on("replica")) for (const b of batches) if (tryit(() => { R3.applyBatch(b); return true; }) !== true) break; // stop at the first refusal (the next ones would be gaps)
    sink += R3.root.length;
    // keys added with an object value, not replayed: the replica refuses what follows an added object key (see bench/mixed-repro.js)
    if (on("objkey")) for (let i = 1; i < N; i += 11) { const o = objs[i]; tryit(() => S.step(() => { o.fresh = { a: i, l: [1, 2] }; })); }
    if (on("objkey")) for (let i = 1; i < N; i += 11) { const o = objs[i]; tryit(() => S.step(() => { o.fresh = { a: -i, l: [3] }; })); }
    for (const s of stops) s();
  }

  // the short workload that interleave runs at each gc: observable steps on a long-lived container
  let LIVE = null, liveObjs = null, tick = 0;
  function liveSteps() {
    if (!LIVE) {
      LIVE = createObservableContainer();
      liveObjs = [];
      LIVE.step(() => { for (let i = 0; i < 300; i++) liveObjs.push(LIVE.observable(plain(i))); });
    }
    for (let k = 0; k < 600; k++) {
      const o = liveObjs[(tick + k) % liveObjs.length];
      tryit(() => LIVE.step(() => { o.n = tick + k; o["x" + ((tick + k) % 3)] = k; o.tags.push(k); if (o.tags.length > 4) o.tags.pop(); }));
    }
    tick += 600;
  }

  for (let r = 0; r < ROUNDS; r++) round(r % 2 ? 400 : 1500);
  if (MODE === "interleave") {
    const realGc = global.gc;
    global.gc = function () { liveSteps(); return realGc ? realGc() : undefined; };
  }
  process.on("exit", () => { process.stderr.write(`[mixed-warm] mode=${MODE} rounds=${ROUNDS} errors=${errors} sink=${sink > 0} ${JSON.stringify(why)}\n`); });
}
