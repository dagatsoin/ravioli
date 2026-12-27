// Crafter against MobX: cost of one step, case by case, on the same model and the same operations.
//
//   node bench/bench.js [--steps 1000] [--nodes 50000] [--json file] [--lib both|crafter|mobx]
//        [--variants mobx,crafter,crafterSub]
//        [--readers 0,1000] [--only "root field,list reverse"] [--sort-steps N]
//        [--crafter <build folder or its index.js>] [--no-stop] [--stop-ratio 2]
//        [--warm 6] [--windows 1] [--rotate] [--bytes]
//
// Two protocols, same code:
//   cold (default)  --warm 6 --windows 1, variants always in the same order: the historical protocol,
//                   kept as is for continuity with the earlier results.
//   warm            e.g. --warm 3000 --windows 7 --rotate (run with node --expose-gc): every variant gets
//                   --warm steps of warm-up, then --windows windows of --steps steps each; the figure is the
//                   median of the windows. --rotate turns the order of the variants from one window and
//                   one case to the next, so no variant is always first. global.gc() runs before every
//                   window when node has --expose-gc. Same numbers for the three variants.
//
// Run it through the heavy-job wrapper: ~/dev/_perf-ravioli/lourd.sh node bench/bench.js ...
// (bench/median.sh does that for the 5-pass median.)
//
// Crafter is loaded from bench/.build/index.js (made by bench/build.sh: tsc over src/, public API only),
// or from --crafter. If it is missing or does not load, the run goes on with MobX alone.
//
// Three variants are timed on every case:
//   mobx        runInAction(...) per step
//   crafter     container.transaction(...) per step, no subscriber (patches are not written)
//   crafterSub  same, with one batch subscriber that reads batch.patches.length (patches are written)
//
// Every case runs with 0 readers and with N autoruns that each read the name of a different element
// (at most one reader is concerned by a write): the cost must not depend on the number of observers.
//
// Exit code 3 = stopped because Crafter was more than --stop-ratio times slower than MobX on a case
// (the partial JSON is still written).
//
// Fourth variant, opt-in (never in the default set, so the historical tables keep their three columns):
//   crafterInv  same as crafterSub, with the container option `inverse: true` (the batch carries the inverse
//               patches): the time of a step with an inverse batch, for the subscriber column.
//
// Extended cases (completion of the bench, before the Crafter / Ravioli split). They never touch the cases above
// (same names, same code, same order: the extended ones come last), and each one builds its own small world, so they
// run with no reader, once, after the readers passes; their key is "<name> [0 readers]".
//   types xK field write / read (100) / create   K = 1, 4, 8, 16 distinct model types written in turn in one process
//                                                (the megamorphic case). x1 and x4 are the controls. A "read (100)"
//                                                case does 100 reads per operation (figure = us per 100 reads).
//   frozen write / frozen read (100)             MobX equivalent: an observable.ref field
//   reference write                              a nullify reference goes null -> target -> null (MobX: observable.ref)
//   reference retarget                           a plain reference changes target (MobX: observable.ref)
//   reference read (100)
//   reference nullify (add target / delete target)   push a target and point to it, then pop it (nullify) in turn
//                                                (MobX: the same two steps by hand, no integrity check: a lower bound)
//   person add / delete (no reference)           the control of the previous one
//   custom signal / custom replace object / custom read (100)   MobX: a nested observable
//   opaque write / opaque read (100)             MobX: an observable.ref field
//   root reconcile [tree plain|tree create] <identical|one field changed|all changed> [$id] [(20 readers)]
//                                                choice 68 (C68a), Crafter only (n/a in the mobx column): the whole tree of the
//                                                `branch replace` cases (branch + filler list) given as one plain entry to
//                                                container.reconcile(entry) at the root; "tree plain" = the same entry assigned at a
//                                                field of a wrapper (beside `branch plain`); "tree create" = c.create(...) assigned
//                                                at that field. $id: every model of the tree carries one (matching by id).
//   applyBatch <case>                            Crafter only (MobX has no batch to apply): for each case of the
//                                                list above that writes, the batches of the source container are
//                                                recorded (JSON round trip) and applied one per operation on a twin
//                                                made from the source's hydration; figure = us per batch. The twin
//                                                of crafterSub and crafterInv has a batch subscriber.
//   applyPatches root field                      Crafter only: the batches of "root field", their `patches` written by
//                                                container.applyPatches, one transaction per batch (API.md, AP-G2).
//   root field, fork                             Crafter only (lot 2): each operation is `container.fork` that writes the root
//                                                field (beside `root field`).
//   root field, epoch 1 / push, epoch 1          Crafter only (lot 2): the cases `root field` and `push / pop` on a container
//                                                that has had one `fork` before its warm-up.
//                                                On a build without `fork` these three say so (`error: ...`).
// A case that has no MobX equivalent is n/a in the mobx column; the table says so.
// These names hold a comma: an --only list with a "|" is split on "|" alone (one name: --only "push, epoch 1|").
//
// Group the extended cases by process (--only) when the megamorphic effect must be isolated: the kernel functions
// see every model type of the process, so the "types x16" cases leave the process megamorphic for all that follows.
const fs = require("fs");
const path = require("path");
const v8 = require("v8");

const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const STEPS = Number(opt("--steps", 1000));
const SORT_STEPS = Number(opt("--sort-steps", STEPS));
const NODES = Number(opt("--nodes", 50000));
const JSON_OUT = opt("--json", undefined);
const LIBS = opt("--lib", "both");
// --variants mobx,crafter,crafterSub: only these variants are created and measured (default: the three, or
// what --lib allows). A variant left out has no key in cases / wakes / creation / windows of the JSON.
const VARIANTS = opt("--variants", undefined) ? opt("--variants").split(",").map((s) => s.trim()).filter(Boolean) : undefined;
if (VARIANTS) {
  const bad = VARIANTS.filter((v) => !["mobx", "crafter", "crafterSub", "crafterInv"].includes(v));
  if (bad.length || !VARIANTS.length) { console.error(`--variants: unknown ${bad.join(", ") || "(empty)"}; use mobx, crafter, crafterSub, crafterInv`); process.exit(1); }
}
// crafterInv is opt-in: the default set stays mobx, crafter, crafterSub.
const wants = (name) => (name === "crafterInv" ? !!VARIANTS && VARIANTS.includes(name) : !VARIANTS || VARIANTS.includes(name));
const READERS =opt("--readers", "0,1000").split(",").map(Number);
const ONLY = opt("--only", undefined) ? opt("--only").split(opt("--only").includes("|") ? "|" : ",").map((s) => s.trim()) : undefined;
const CRAFTER_PATH = path.resolve(opt("--crafter", path.join(__dirname, ".build", "index.js")));
const STOP = !has("--no-stop");
const STOP_RATIO = Number(opt("--stop-ratio", 2));
const WARMUP = Number(opt("--warm", 6)); // even: the first measured step is a push / unshift / move-out, never a pop of a reader's element
const WINDOWS = Math.max(1, Number(opt("--windows", 1)));
const ROTATE = has("--rotate");
const GC = typeof global.gc === "function" ? () => global.gc() : () => {};
// --bytes: the figure of a case is the bytes allocated per step (heapUsed before and after a window, after a forced gc),
// not the time. Run node with --expose-gc --min-semi-space-size=128 so that no scavenge runs inside a window (a window
// that allocates more than the semi-space gives a negative figure: lower --steps). The wake counts and the keys are unchanged;
// the console prints the figure with a time unit (an "ms" is a byte), the JSON holds the plain number.
const BYTES = has("--bytes");
// a bytes window inside which a GC ran is run again with half the steps (down to one); the JSON counts these reruns in `gcTainted`
if (BYTES && typeof v8.GCProfiler !== "function") throw new Error("--bytes needs v8.GCProfiler (node 18.15 or later)");
const SEMI_MB = Number(opt("--semi-mb", 256)); // size of the young generation the bytes windows are guarded against
const TYPE_COUNTS = [1, 4, 8, 16];
const WRITES = 200; // distinct nodes written by the case "writes x200"
const READS = 100; // reads per operation of the "read (100)" cases
const typeInput = (i, s) => ({ v: s, name: `t${s}`, [`p${i}`]: s });
// A model branch of realistic size for the "branch replace" cases: two leaves, a nested model of two leaves and a list of
// 10 models of three leaves. mode: "same" (identical content each time), "one" (one field changes each step),
// "all" (every leaf changes each step). Assigned from a plain input.
const BRANCH_READERS = 20;
const branchInput = (mode, s) => {
  const all = mode === "all";
  return {
    title: mode === "one" ? `t${s & 1}` : all ? `t${s}` : "t",
    count: all ? s : 7,
    nested: { a: all ? s : 1, b: all ? `b${s}` : "b" },
    items: Array.from({ length: 10 }, (_, i) => ({ id: i, label: all ? `l${s}-${i}` : `l${i}`, qty: all ? s + i : i })),
  };
};

// The "root reconcile" cases (choice 68, C68a): the same branch as above, with an optional $id on every model of the tree (the
// root, the branch, the nested model, the 10 pieces, the filler items and their meta), so that the reconcile matches by id.
const reconBranchInput = (mode, s, ids) => {
  const o = branchInput(mode, s);
  if (ids) { o.$id = "br"; o.nested.$id = "bn"; o.items.forEach((x, i) => { x.$id = `bp${i}`; }); }
  return o;
};
const reconItemInput = (id, ids) => (ids ? { $id: `f${id}`, name: `n${id}`, n: id, meta: { $id: `fm${id}`, v: id } } : itemInput(id));

const now = () => Number(process.hrtime.bigint()) / 1e6;
const fmt = (ms) => (ms === undefined || ms === null ? "-" : ms < 1 ? `${(ms * 1000).toFixed(1)} us` : `${ms.toFixed(2)} ms`);

// ---------------------------------------------------------------------------------------------------
// Model: four nodes per element (the element, its name, its n, its meta.v). Half of the elements in a
// list, half in a map, and a set of at most 1 000 numbers.

function sizes(nodes) {
  const items = Math.max(2, Math.floor(nodes / 4));
  return { listLen: Math.ceil(items / 2), mapLen: Math.floor(items / 2), setLen: Math.min(1000, items) };
}
const itemInput = (id) => ({ name: `n${id}`, n: id, meta: { v: id } });
const rootInput = (nodes) => {
  const { listLen, mapLen, setLen } = sizes(nodes);
  const byId = {};
  for (let id = 0; id < mapLen; id++) byId[`k${id}`] = itemInput(id);
  return {
    counter: 0,
    list: Array.from({ length: listLen }, (_, id) => itemInput(id)),
    byId,
    party: Array.from({ length: setLen }, (_, id) => id),
  };
};

// ---------------------------------------------------------------------------------------------------
// Adapters. Each returns a handle: the same operations, each one doing its whole step.

function loadCrafter() {
  if (LIBS === "mobx" || (!wants("crafter") && !wants("crafterSub") && !wants("crafterInv"))) return undefined;
  try {
    const C = require(CRAFTER_PATH);
    // A build from before the `transaction` lot (e.g. c0d72c8) has `step` only: give its container the same method, at the same
    // call depth (container -> core), so that the cases below run on it unchanged.
    const probe = C.createContainer(C.model("ShimProbe", { x: C.num }), { input: { x: 0 } });
    if (typeof probe.transaction !== "function") {
      Object.getPrototypeOf(probe).transaction = function (fn, o) { return this.core.step(fn, o); };
    }
    return C;
  } catch (e) {
    console.log(`crafter not loaded (${CRAFTER_PATH}): ${String(e.message).split("\n")[0]}`);
    return undefined;
  }
}

// `inverse`: crafterInv, the container option `inverse: true` (always with the batch subscriber).
function crafterAdapter(C, withSubscriber, inverse = false) {
  const { createContainer, model, list, map, set, num, str, frozen, reference, custom, opaque, idOf } = C;
  const Meta = model("Meta", { v: num });
  const Item = model("Item", { name: str, n: num, meta: Meta });
  const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });
  const subscribed = withSubscriber || inverse;
  const open = (Schema, input) => {
    const c = createContainer(Schema, inverse ? { input, inverse: true } : { input });
    const box = { sink: 0 };
    if (subscribed) c.subscribe((b) => { box.sink += b.patches.length; });
    return { c, box };
  };
  const world = crafterWorlds();
  function crafterWorlds() {
    // ---- types: K distinct model types (different prop names, so different classes) written in turn
    const T = Array.from({ length: Math.max(...TYPE_COUNTS) }, (_, i) => model(`T${i}`, { v: num, name: str, [`p${i}`]: num }));
    const typeRoots = new Map();
    const typeRoot = (K) => {
      if (!typeRoots.has(K)) typeRoots.set(K, model(`TypesRoot${K}`, Object.fromEntries(T.slice(0, K).map((t, i) => [`m${i}`, t]))));
      return typeRoots.get(K);
    };
    // ---- frozen
    const Fz = model("Fz", { n: num, blob: frozen({ a: 0, b: "x" }) });
    // ---- references
    const Person = model("RPerson", { name: str });
    const Pointer = model("RPointer", { who: reference(Person), soft: reference(Person, { onDelete: "nullify" }) });
    const RefRoot = model("RefRoot", { people: list(Person), pointers: list(Pointer) });
    // ---- custom and opaque
    class Gauge {
      constructor() { this.n = 0; this.ls = null; }
      hydrate(st) { this.n = st.n; }
      subscribe(l) { this.ls = l; return () => { if (this.ls === l) this.ls = null; }; }
      set(n) { this.n = n; if (this.ls) this.ls({ n }); }
    }
    const Co = model("Co", { gauge: custom("Gauge", Gauge), sock: opaque("Socket", () => ({ id: 0 })) });
    // ---- branch replacement: a root with a branch (2 leaves, a nested model, a list of 10 models) and a filler list
    // that brings the world to NODES nodes
    const BPiece = model("BPiece", { id: num, label: str, qty: num });
    const BNested = model("BNested", { a: num, b: str });
    const Branch = model("Branch", { title: str, count: num, nested: BNested, items: list(BPiece) });
    const BranchRoot = model("BranchRoot", { branch: Branch, filler: list(Item) });
    const Wrap = model("ReconWrap", { tree: BranchRoot });
    return {
      // Replacement of the branch from a plain input: today a new instance each time. With readers: autoruns reading
      // leaves of the branch through the root (re-resolved at each run).
      // plain = false: the branch is a `c.create` instance (an instance assigned is a move by contract: the rebuild cost,
      // works today). plain = true: the plain input is assigned (reconciled by id by the contract of choice 55); the core
      // refuses it with INVALID_VALUE until the reconcile lot lands: the probe below then makes the case n/a (skipped).
      branch(mode, readers, plain) {
        const items = Math.max(2, Math.floor(NODES / 4));
        const { c, box } = open(BranchRoot, { branch: branchInput("same", 0), filler: Array.from({ length: items }, (_, id) => itemInput(id)) });
        const root = c.root;
        if (plain) {
          try { c.transaction((r) => { r.branch = branchInput("same", 0); }); } catch (e) { return undefined; }
        }
        for (let i = 0; i < readers; i++) {
          const j = i % 10;
          if (i % 3 === 0) c.autorun(() => { box.sink += root.branch.title.length; });
          else if (i % 3 === 1) c.autorun(() => { box.sink += root.branch.nested.a + root.branch.count; });
          else c.autorun(() => { box.sink += root.branch.items.at(j).qty; });
        }
        if (plain) return { replace: (s) => c.transaction((r) => { r.branch = branchInput(mode, s); }) };
        return { replace: (s) => c.transaction((r) => { r.branch = c.create(Branch, branchInput(mode, s)); }) };
      },
      // choice 68 (C68a): the whole tree of `branch replace` (branch + filler list, one model of NODES nodes) is the entry.
      //   kind "root"   : c.transaction(() => c.reconcile(entry)) at the root of a BranchRoot container
      //   kind "plain"  : the same plain entry assigned at the field `tree` of a wrapper container (choice 55 walk)
      //   kind "create" : r.tree = c.create(BranchRoot, entry) (an instance: the rebuild)
      // ids: a $id on every model (the entry carries the root's id). n/a (undefined) on a core without `reconcile` / without
      // plain assignment of a model, like the `branch plain` cases.
      rootReconcile(kind, mode, readers, ids) {
        const fill = Array.from({ length: Math.max(2, Math.floor(NODES / 4)) }, (_, id) => reconItemInput(id, ids));
        const treeInput = { branch: branchInput("same", 0), filler: Array.from({ length: fill.length }, (_, id) => itemInput(id)) };
        const { c, box } = open(kind === "root" ? BranchRoot : Wrap, kind === "root" ? treeInput : { tree: treeInput });
        if (kind === "root" && typeof c.reconcile !== "function") return undefined;
        const rt = kind === "root" ? () => c.root : () => c.root.tree;
        for (let i = 0; i < readers; i++) {
          const j = i % 10;
          if (i % 3 === 0) c.autorun(() => { box.sink += rt().branch.title.length; });
          else if (i % 3 === 1) c.autorun(() => { box.sink += rt().branch.nested.a + rt().branch.count; });
          else c.autorun(() => { box.sink += rt().branch.items.at(j).qty; });
        }
        const topId = ids ? idOf(rt()) : undefined;
        const entryOf = (s) => {
          const e = { branch: reconBranchInput(mode, s, ids), filler: fill };
          if (ids) e.$id = topId;
          return e;
        };
        let replace;
        if (kind === "root") replace = (s) => { const e = entryOf(s); c.transaction(() => { c.reconcile(e); }); };
        else if (kind === "plain") replace = (s) => { const e = entryOf(s); c.transaction((r) => { r.tree = e; }); };
        else replace = (s) => { const e = entryOf(s); c.transaction((r) => { r.tree = c.create(BranchRoot, e); }); };
        if (kind !== "create") {
          try { replace(0); } catch (e) { return undefined; }
        }
        return { replace };
      },
      types(K) {
        const keys = Array.from({ length: K }, (_, i) => `m${i}`);
        const { c, box } = open(typeRoot(K), Object.fromEntries(keys.map((k, i) => [k, typeInput(i, 0)])));
        const nodes = keys.map((k) => c.root[k]);
        return {
          write: (s) => c.transaction(() => { nodes[s % K].v = s; }),
          read: (s) => { let a = 0, i = s % K; for (let j = 0; j < READS; j++) { a += nodes[i].v; if (++i === K) i = 0; } box.sink += a; },
          create: (s) => c.transaction((r) => { const i = s % K; r[keys[i]] = c.create(T[i], typeInput(i, s)); }),
        };
      },
      frozen() {
        const { c, box } = open(Fz, { n: 0 });
        const r = c.root;
        return {
          write: (s) => c.transaction(() => { r.blob = { a: s, b: "x" }; }),
          read: () => { let a = 0; for (let j = 0; j < READS; j++) a += r.blob.a; box.sink += a; },
        };
      },
      refs() {
        const P = 1000;
        const { c, box } = open(RefRoot, { people: Array.from({ length: P }, (_, i) => ({ name: `p${i}` })) });
        const people = c.root.people.toArray();
        c.transaction((r) => { for (let i = 0; i < P; i++) r.pointers.push(c.create(Pointer, { who: { $ref: idOf(people[i]) }, soft: null })); });
        const holders = c.root.pointers.toArray();
        return {
          write: (s) => c.transaction(() => { holders[s % 100].soft = ((s / 100) | 0) % 2 === 0 ? people[(s * 13 + 5) % P] : null; }),
          retarget: (s) => c.transaction(() => { holders[s % 100].who = people[(s * 13 + 5) % P]; }),
          read: (s) => { let a = 0, i = s % 100; for (let j = 0; j < READS; j++) { if (holders[i].who) a++; if (++i === 100) i = 0; } box.sink += a; },
          nullify: (s) => c.transaction((r) => {
            if (s % 2 === 0) { const p = c.create(Person, { name: `d${s}` }); r.people.push(p); holders[0].soft = p; } else r.people.pop();
          }),
          plain: (s) => c.transaction((r) => {
            if (s % 2 === 0) r.people.push(c.create(Person, { name: `d${s}` })); else r.people.pop();
          }),
        };
      },
      co() {
        const { c, box } = open(Co, { gauge: { $custom: "Gauge", state: { n: 0 } } });
        const r = c.root;
        const pool = [{ id: 1 }, { id: 2 }];
        return {
          signal: (s) => c.transaction(() => { r.gauge.set(s); }),
          replace: (s) => c.transaction(() => { const g = new Gauge(); r.gauge = g; g.set(s + 1); }),
          readCustom: () => { let a = 0; for (let j = 0; j < READS; j++) a += r.gauge.n; box.sink += a; },
          opaqueWrite: (s) => c.transaction(() => { r.sock = pool[s & 1]; }),
          readOpaque: () => { let a = 0; for (let j = 0; j < READS; j++) a += r.sock.id; box.sink += a; },
        };
      },
      // lot 2 (TIME-TRAVEL.md, "The bench commit of lot 2"): the main world, for `fork` itself (epoch1 false) or after one
      // landing (epoch1 true).
      forked(epoch1) {
        const h = create(NODES);
        const c = h.container;
        if (typeof c.fork !== "function") throw new Error("this build has no fork() (lot 2)");
        if (epoch1) {
          c.fork(() => {}, { step: 0 });
          if (c.epoch !== 1) throw new Error(`the epoch is ${c.epoch}, 1 wanted`);
        }
        return h;
      },
      // The batches of `baseOp` on a source container, recorded as JSON, applied one per call on a twin.
      apply(baseOp, total) {
        const src = create(NODES);
        const hydration = JSON.parse(JSON.stringify(src.container.getHydration()));
        const batches = [];
        src.container.subscribe((b) => { batches.push(JSON.parse(JSON.stringify(b))); });
        // a step that changes nothing (the first ones of some cases, deletes of absent keys of the rotating set)
        // builds no batch: go on until there are enough
        for (let s = 0; batches.length < total && s < 4 * total + 1000; s++) baseOp(src, s);
        if (batches.length < total) throw new Error(`${batches.length} batches for ${total} wanted`);
        const twin = createContainer(Root, inverse ? { hydration, inverse: true } : { hydration });
        const box = { sink: 0 };
        if (subscribed) twin.subscribe((b) => { box.sink += b.patches.length; });
        return {
          apply: (s) => twin.applyBatch(batches[s]),
          applyPatches: (s) => twin.transaction(() => twin.applyPatches(batches[s].patches)),
        };
      },
    };
  }
  function create(nodes) {
      const c = createContainer(Root, inverse ? { input: rootInput(nodes), inverse: true } : { input: rootInput(nodes) });
      let sink = 0;
      if (subscribed) c.subscribe((batch) => { sink += batch.patches.length; });
      let fresh = 1e9;
      const root = c.root;
      const nativeReverse = typeof root.list.reverse === "function";
      const nativeSort = typeof root.list.sort === "function";
      const byN = (a, b) => a.n - b.n;
      return {
        can: { sort: nativeSort, applyBatch: true },
        reverseKind: nativeReverse ? "native reverse()" : "n/2 swap",
        sortKind: nativeSort ? "native sort(cmp)" : "n/a",
        autorun: (fn) => c.autorun(fn),
        items: () => root.list.toArray(),
        mapItems: () => Array.from(root.byId.values()),
        listLength: () => root.list.length,
        mapSize: () => root.byId.size,
        readName: (item) => item.name,
        setCounter: (v) => c.transaction((r) => { r.counter = v; }),
        noChange: () => c.transaction((r) => { r.counter = r.counter; }),
        renameItem: (i, v) => c.transaction((r) => { r.list.at(i).name = v; }),
        pushOrPop: (s) => c.transaction((r) => {
          if (s % 2 === 0) r.list.push(c.create(Item, itemInput(fresh++)));
          else r.list.pop();
        }),
        renameMapItem: (k, v) => c.transaction((r) => { r.byId.get(k).name = v; }),
        toggleSet: (s) => c.transaction((r) => { if (s % 2) r.party.delete(7); else r.party.add(7); }),
        // Rotating key: the same key is deleted then added back, the key moves every two steps.
        toggleSetRotating: (s) => c.transaction((r) => { const k = (s >> 1) % 1000; if (s % 2) r.party.add(k); else r.party.delete(k); }),
        // Native reverse when the list has one, else n/2 swaps (bench.reverseKind says which).
        reverse: () => c.transaction((r) => {
          const l = r.list;
          if (nativeReverse) { l.reverse(); return; }
          const n = l.length;
          for (let i = 0; i < n >> 1; i++) l.swap(i, n - 1 - i);
        }),
        // Ascending on even steps, descending on odd steps, on the field n.
        sort: nativeSort ? (s) => c.transaction((r) => { r.list.sort(s % 2 === 0 ? byN : (a, b) => b.n - a.n); }) : undefined,
        unshiftOrShift: (s) => c.transaction((r) => {
          if (s % 2 === 0) r.list.unshift(c.create(Item, itemInput(fresh++)));
          else r.list.shift();
        }),
        moveItem: (s) => c.transaction((r) => { if (s % 2 === 0) r.list.move(0, 10); else r.list.move(10, 0); }),
        // choice 64: one element replaced by a created instance, by `splice(i, 1, x)` and by `replaceAt(i, x)` (same effect, same cost wanted)
        spliceOne: () => c.transaction((r) => { r.list.splice(5, 1, c.create(Item, itemInput(fresh++))); }),
        replaceAtOne: () => c.transaction((r) => { r.list.replaceAt(5, c.create(Item, itemInput(fresh++))); }),
        // walker cost arbitration, item 0: one root transaction writes 200 distinct declared nodes (the field `n` of 200 elements)
        writeMany: (s) => c.transaction((r) => { const l = r.list; const n0 = l.length; for (let i = 0; i < WRITES; i++) l.at((s * 7 + i) % n0).n = s * 1000 + i + 1; }),
        // Computed cases on this world: an autorun reads `top`; the step writes the source (`counter`). Kinds: write,
        // inread (the step also reads `top`), switch (`top = gold >= 50 ? price : 0`, the step flips gold and reads
        // `top` inside the step: the sources of the computed change within the step), chain2, chain3.
        comp: (kind) => {
          let acc = 0;
          const item0 = root.list.at(0);
          let top;
          if (kind === "chain2") { const a = c.computed(() => root.counter * 2); top = c.computed(() => a.get() + 1); }
          else if (kind === "chain3") { const a = c.computed(() => root.counter * 2); const b2 = c.computed(() => a.get() + 1); top = c.computed(() => b2.get() + 1); }
          else if (kind === "switch") top = c.computed(() => (item0.n >= 50 ? root.counter : 0));
          else top = c.computed(() => root.counter * 2);
          c.autorun(() => { acc += top.get(); });
          if (kind === "inread") return { step: (s) => c.transaction((r) => { r.counter = s + 1; acc += top.get(); }) };
          if (kind === "switch") return { step: (s) => c.transaction((r) => { item0.n = s % 2 === 0 ? 60 : 40; r.counter = s + 1; acc += top.get(); }) };
          return { step: (s) => c.transaction((r) => { r.counter = s + 1; }) };
        },
        sink: () => sink,
        container: c,
      };
  }
  return { name: inverse ? "crafterInv" : withSubscriber ? "crafterSub" : "crafter", create, world };
}

function mobxAdapter() {
  const mobx = require(path.resolve(__dirname, "../../../node_modules/mobx"));
  const { observable, runInAction, autorun, computed } = mobx;
  return {
    name: "mobx",
    version: require(path.resolve(__dirname, "../../../node_modules/mobx/package.json")).version,
    create(nodes) {
      const input = rootInput(nodes);
      const state = observable({
        counter: input.counter,
        list: input.list,
        byId: new Map(Object.entries(input.byId)),
        party: new Set(input.party),
      });
      let fresh = 1e9;
      return {
        can: { sort: true },
        reverseKind: "replace(slice().reverse())",
        sortKind: "replace(slice().sort(cmp))",
        autorun: (fn) => autorun(fn),
        items: () => state.list.slice(),
        mapItems: () => Array.from(state.byId.values()),
        listLength: () => state.list.length,
        mapSize: () => state.byId.size,
        readName: (item) => item.name,
        setCounter: (v) => runInAction(() => { state.counter = v; }),
        noChange: () => runInAction(() => { state.counter = state.counter; }),
        renameItem: (i, v) => runInAction(() => { state.list[i].name = v; }),
        pushOrPop: (s) => runInAction(() => {
          if (s % 2 === 0) state.list.push(itemInput(fresh++));
          else state.list.pop();
        }),
        renameMapItem: (k, v) => runInAction(() => { state.byId.get(k).name = v; }),
        toggleSet: (s) => runInAction(() => { if (s % 2) state.party.delete(7); else state.party.add(7); }),
        toggleSetRotating: (s) => runInAction(() => { const k = (s >> 1) % 1000; if (s % 2) state.party.add(k); else state.party.delete(k); }),
        reverse: () => runInAction(() => { state.list.replace(state.list.slice().reverse()); }),
        sort: (s) => runInAction(() => {
          const cmp = s % 2 === 0 ? (a, b) => a.n - b.n : (a, b) => b.n - a.n;
          state.list.replace(state.list.slice().sort(cmp));
        }),
        unshiftOrShift: (s) => runInAction(() => {
          if (s % 2 === 0) state.list.unshift(itemInput(fresh++));
          else state.list.shift();
        }),
        moveItem: (s) => runInAction(() => {
          const move = (from, to) => { const [x] = state.list.splice(from, 1); state.list.splice(to, 0, x); };
          if (s % 2 === 0) move(0, 10); else move(10, 0);
        }),
        spliceOne: () => runInAction(() => { state.list.splice(5, 1, itemInput(fresh++)); }),
        replaceAtOne: () => runInAction(() => { state.list[5] = itemInput(fresh++); }),
        writeMany: (s) => runInAction(() => { const l = state.list; const n0 = l.length; for (let i = 0; i < WRITES; i++) l[(s * 7 + i) % n0].n = s * 1000 + i + 1; }),
        comp: (kind) => {
          let acc = 0;
          let top;
          if (kind === "chain2") { const a = computed(() => state.counter * 2); top = computed(() => a.get() + 1); }
          else if (kind === "chain3") { const a = computed(() => state.counter * 2); const b2 = computed(() => a.get() + 1); top = computed(() => b2.get() + 1); }
          else if (kind === "switch") top = computed(() => (state.list[0].n >= 50 ? state.counter : 0));
          else top = computed(() => state.counter * 2);
          autorun(() => { acc += top.get(); });
          if (kind === "inread") return { step: (s) => runInAction(() => { state.counter = s + 1; acc += top.get(); }) };
          if (kind === "switch") return { step: (s) => runInAction(() => { state.list[0].n = s % 2 === 0 ? 60 : 40; state.counter = s + 1; acc += top.get(); }) };
          return { step: (s) => runInAction(() => { state.counter = s + 1; }) };
        },
        sink: () => 0,
      };
    },
    world: {
      // MobX replaces the branch: the plain input is converted to a new deep observable and assigned.
      branch(mode, readers) {
        const items = Math.max(2, Math.floor(NODES / 4));
        const state = observable({ branch: branchInput("same", 0), filler: Array.from({ length: items }, (_, id) => itemInput(id)) });
        let sink = 0;
        for (let i = 0; i < readers; i++) {
          const j = i % 10;
          if (i % 3 === 0) autorun(() => { sink += state.branch.title.length; });
          else if (i % 3 === 1) autorun(() => { sink += state.branch.nested.a + state.branch.count; });
          else autorun(() => { sink += state.branch.items[j].qty; });
        }
        return { replace: (s) => runInAction(() => { state.branch = branchInput(mode, s); }) };
      },
      types(K) {
        const keys = Array.from({ length: K }, (_, i) => `m${i}`);
        const state = observable(Object.fromEntries(keys.map((k, i) => [k, typeInput(i, 0)])));
        const nodes = keys.map((k) => state[k]);
        let sink = 0;
        return {
          write: (s) => runInAction(() => { nodes[s % K].v = s; }),
          read: (s) => { let a = 0, i = s % K; for (let j = 0; j < READS; j++) { a += nodes[i].v; if (++i === K) i = 0; } sink += a; },
          create: (s) => runInAction(() => { const i = s % K; state[keys[i]] = typeInput(i, s); }),
        };
      },
      frozen() {
        const state = observable({ n: 0, blob: { a: 0, b: "x" } }, { blob: observable.ref });
        let sink = 0;
        return {
          write: (s) => runInAction(() => { state.blob = { a: s, b: "x" }; }),
          read: () => { let a = 0; for (let j = 0; j < READS; j++) a += state.blob.a; sink += a; },
        };
      },
      // No reference type in MobX: a field that holds the object (observable.ref), no id, no integrity check.
      refs() {
        const P = 1000;
        const people = Array.from({ length: P }, (_, i) => observable({ name: `p${i}` }));
        const peopleArr = observable.array(people, { deep: false });
        const holders = people.map((p) => observable({ who: p, soft: null }, { who: observable.ref, soft: observable.ref }));
        let sink = 0;
        return {
          write: (s) => runInAction(() => { holders[s % 100].soft = ((s / 100) | 0) % 2 === 0 ? people[(s * 13 + 5) % P] : null; }),
          retarget: (s) => runInAction(() => { holders[s % 100].who = people[(s * 13 + 5) % P]; }),
          read: (s) => { let a = 0, i = s % 100; for (let j = 0; j < READS; j++) { if (holders[i].who) a++; if (++i === 100) i = 0; } sink += a; },
          // by hand: the referrer is known and cleared before the target leaves
          nullify: (s) => runInAction(() => {
            if (s % 2 === 0) { const p = observable({ name: `d${s}` }); peopleArr.push(p); holders[0].soft = p; } else { holders[0].soft = null; peopleArr.pop(); }
          }),
          plain: (s) => runInAction(() => {
            if (s % 2 === 0) peopleArr.push(observable({ name: `d${s}` })); else peopleArr.pop();
          }),
        };
      },
      co() {
        const state = observable({ gauge: { n: 0 }, sock: { id: 0 } }, { sock: observable.ref });
        const pool = [{ id: 1 }, { id: 2 }];
        let sink = 0;
        return {
          signal: (s) => runInAction(() => { state.gauge.n = s; }),
          replace: (s) => runInAction(() => { state.gauge = { n: s + 1 }; }),
          readCustom: () => { let a = 0; for (let j = 0; j < READS; j++) a += state.gauge.n; sink += a; },
          opaqueWrite: (s) => runInAction(() => { state.sock = pool[s & 1]; }),
          readOpaque: () => { let a = 0; for (let j = 0; j < READS; j++) a += state.sock.id; sink += a; },
        };
      },
      apply: undefined, // no batch to apply in MobX
    },
  };
}

// ---------------------------------------------------------------------------------------------------
// Cases: [name, steps, operation(handle, step, sizes)]

const { listLen: L0, mapLen: M0 } = sizes(NODES);
const BASE_CASES = [
  ["root field", STEPS, (h, s) => h.setCounter(s)],
  ["element field", STEPS, (h, s) => h.renameItem(s % Math.min(100, L0), `x${s}`)],
  ["push / pop", STEPS, (h, s) => h.pushOrPop(s)],
  ["map value", STEPS, (h, s) => h.renameMapItem(`k${s % Math.min(50, M0)}`, `y${s}`)],
  ["set member", STEPS, (h, s) => h.toggleSet(s)],
  ["set member (rotating)", STEPS, (h, s) => h.toggleSetRotating(s)],
  ["step without change", STEPS, (h) => h.noChange()],
  ["list reverse", SORT_STEPS, (h) => h.reverse()],
  ["list sort", SORT_STEPS, (h, s) => h.sort(s), "sort"],
  ["insert at head", STEPS, (h, s) => h.unshiftOrShift(s)],
  ["move one element", STEPS, (h, s) => h.moveItem(s)],
  // choice 64: `list replaceAt` is `splice(i, 1, x)` said plainly: it must take no more than `list splice` (overlapping ranges)
  ["list splice", STEPS, (h) => h.spliceOne()],
  ["list replaceAt", STEPS, (h) => h.replaceAtOne()],
  // walker cost arbitration, item 0: 200 distinct declared nodes written in one root transaction (needs a list of at least 200 elements: --nodes 2000 and up)
  ["writes x200", STEPS, (h, s) => h.writeMany(s)],
];
const CASES = BASE_CASES.filter(([name]) => !ONLY || ONLY.includes(name));

// Extended cases: [name, steps, operation(handle, step), make(adapter) -> handle or undefined (n/a)].
// One fresh world per case and per variant; no reader.
const w = (name, steps, op, make) => [name, steps, op, make];
const EXT_ALL = [];
for (const K of TYPE_COUNTS) {
  EXT_ALL.push(w(`types x${K} field write`, STEPS, (h, s) => h.write(s), (a) => a.world.types(K)));
  EXT_ALL.push(w(`types x${K} field read (${READS})`, STEPS, (h, s) => h.read(s), (a) => a.world.types(K)));
  EXT_ALL.push(w(`types x${K} create`, STEPS, (h, s) => h.create(s), (a) => a.world.types(K)));
}
EXT_ALL.push(
  w("frozen write", STEPS, (h, s) => h.write(s), (a) => a.world.frozen()),
  w(`frozen read (${READS})`, STEPS, (h, s) => h.read(s), (a) => a.world.frozen()),
  w("reference write", STEPS, (h, s) => h.write(s), (a) => a.world.refs()),
  w("reference retarget", STEPS, (h, s) => h.retarget(s), (a) => a.world.refs()),
  w(`reference read (${READS})`, STEPS, (h, s) => h.read(s), (a) => a.world.refs()),
  w("reference nullify (add target / delete target)", STEPS, (h, s) => h.nullify(s), (a) => a.world.refs()),
  w("person add / delete (no reference)", STEPS, (h, s) => h.plain(s), (a) => a.world.refs()),
  w("custom signal", STEPS, (h, s) => h.signal(s), (a) => a.world.co()),
  w("custom replace object", STEPS, (h, s) => h.replace(s), (a) => a.world.co()),
  w(`custom read (${READS})`, STEPS, (h, s) => h.readCustom(s), (a) => a.world.co()),
  w("opaque write", STEPS, (h, s) => h.opaqueWrite(s), (a) => a.world.co()),
  w(`opaque read (${READS})`, STEPS, (h, s) => h.readOpaque(s), (a) => a.world.co()),
);
// Computed cases (a computed read by an autorun, its source written in a step; the world is the main world of n nodes).
for (const [label, kind] of [["write", "write"], ["write + read in step", "inread"], ["switches sources in step", "switch"], ["chain x2", "chain2"], ["chain x3", "chain3"]]) {
  EXT_ALL.push(w(`computed ${label}`, STEPS, (h, s) => h.step(s), (a) => a.create(NODES).comp(kind)));
}
// Branch replacement (baseline of the reconcile-by-id lot, decision D7): a branch of 2 leaves + a nested model + a list of
// 10 models is assigned from a plain input, with identical content, one field changed, or every leaf changed; with
// 0 or BRANCH_READERS autoruns reading its leaves. Crafter makes a new instance (c.create) each time; MobX replaces the
// branch by a new observable. n sets the size of the world around the branch (a filler list of n / 4 models).
for (const [label, mode] of [["identical", "same"], ["one field changed", "one"], ["all changed", "all"]]) {
  for (const readers of [0, BRANCH_READERS]) {
    const suffix = readers ? ` (${readers} readers)` : "";
    // rebuild: an instance made by c.create is assigned (today's cost; MobX: a new observable replaces the branch)
    EXT_ALL.push(w(`branch replace ${label}${suffix}`, STEPS, (h, s) => h.replace(s), (a) => a.world.branch(mode, readers, false)));
    // plain: the plain input is assigned and reconciled by id (choice 55); n/a on a core that refuses it
    EXT_ALL.push(w(`branch plain ${label}${suffix}`, STEPS, (h, s) => h.replace(s), (a) => a.world.branch(mode, readers, true)));
  }
}
// Root reconcile (choice 68, C68a), Crafter only (MobX has no reconcile: n/a). The whole tree (branch + filler) is given as one
// plain entry: `root reconcile` = container.reconcile(entry) at the root; `root reconcile tree plain` = the same entry assigned
// at a field of a wrapper (the choice 55 walk, beside `branch plain`); `root reconcile tree create` = c.create(...) assigned at
// that field (beside `branch replace`; no $id variant, an instance has none). With and without $id, 0 and BRANCH_READERS readers.
for (const [label, mode] of [["identical", "same"], ["one field changed", "one"], ["all changed", "all"]]) {
  for (const readers of [0, BRANCH_READERS]) {
    const suffix = readers ? ` (${readers} readers)` : "";
    for (const ids of [false, true]) {
      const tag = ids ? " $id" : "";
      EXT_ALL.push(w(`root reconcile ${label}${tag}${suffix}`, STEPS, (h, s) => h.replace(s), (a) => (a.world.rootReconcile ? a.world.rootReconcile("root", mode, readers, ids) : undefined)));
      EXT_ALL.push(w(`root reconcile tree plain ${label}${tag}${suffix}`, STEPS, (h, s) => h.replace(s), (a) => (a.world.rootReconcile ? a.world.rootReconcile("plain", mode, readers, ids) : undefined)));
    }
    EXT_ALL.push(w(`root reconcile tree create ${label}${suffix}`, STEPS, (h, s) => h.replace(s), (a) => (a.world.rootReconcile ? a.world.rootReconcile("create", mode, readers, false) : undefined)));
  }
}
// applyBatch: one case per case above that writes (reverse and sort keep their own step count).
for (const [name, steps, op, needs] of BASE_CASES) {
  if (name === "step without change") continue; // emits no batch
  // --bytes: a window run again after a GC takes further batches, less than as many again (steps/2 + steps/4 + ...)
  const total = WARMUP + WINDOWS * steps * (BYTES ? 2 : 1);
  EXT_ALL.push(w(`applyBatch ${name}`, steps, (h, s) => h.apply(s),
    (a) => (a.world.apply && (!needs || a.create(Math.min(NODES, 200)).can[needs]) ? a.world.apply(op, total) : undefined)));
  // AP-G2 (API.md): the same batches of "root field", their patches alone written by applyPatches in a transaction
  if (name === "root field") {
    EXT_ALL.push(w(`applyPatches ${name}`, steps, (h, s) => h.applyPatches(s), (a) => (a.world.apply ? a.world.apply(op, total) : undefined)));
  }
}
// lot 2, last so that no case above moves; MobX has no fork (n/a)
for (const [name, epoch1, op] of [
  ["root field, fork", false, (h, s) => h.container.fork((r) => { r.counter = s; }, { step: s })],
  ["root field, epoch 1", true, (h, s) => h.setCounter(s)],
  ["push, epoch 1", true, (h, s) => h.pushOrPop(s)],
]) {
  EXT_ALL.push(w(name, STEPS, op, (a) => (a.world.forked ? a.world.forked(epoch1) : undefined)));
}
const EXT = EXT_ALL.filter(([name]) => !ONLY || ONLY.includes(name));

function setup(adapter, readers) {
  const h = adapter.create(NODES);
  const wakes = { n: 0 };
  let readerCount = 0;
  if (readers > 0) {
    // Alternate list and map elements so that both kinds have readers; every reader owns a different element.
    const a = h.items();
    const b = h.mapItems();
    const pool = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i < a.length) pool.push(a[i]);
      if (i < b.length) pool.push(b[i]);
    }
    for (const item of pool.slice(0, readers)) {
      let sink;
      h.autorun(() => { sink = h.readName(item); wakes.n++; });
      readerCount++;
    }
  }
  return { h, wakes, readerCount };
}

// One rig keeps its own step counter across windows (push / pop parity and so on continue).
function warmUp(rig, op) {
  rig.step = 0;
  for (; rig.step < WARMUP; rig.step++) op(rig.h, rig.step);
}

function window_(rig, op, steps) {
  GC();
  rig.wakes.n = 0;
  if (BYTES) {
    for (let n = steps, tainted = 0; ; n = Math.floor(n / 2)) {
      if (tainted) { GC(); rig.wakes.n = 0; }
      const profiler = new v8.GCProfiler();
      profiler.start(); // after the forced gc: only what runs inside the window is counted
      const h0 = process.memoryUsage().heapUsed;
      const end0 = rig.step + n;
      for (; rig.step < end0; rig.step++) op(rig.h, rig.step);
      const delta = process.memoryUsage().heapUsed - h0;
      const ran = profiler.stop().statistics.length > 0;
      // guard (NESTED-ARBITRATION-2, M1): a window that allocates more than half the young generation may have run a scavenge inside it:
      // refuse the figure rather than print it (run node with --min-semi-space-size=256 --max-semi-space-size=256; --semi-mb says the size)
      if (delta > (SEMI_MB * 1048576) / 2) throw new Error(`bytes window of ${(delta / 1048576).toFixed(0)} MB is above half the ${SEMI_MB} MB young generation: lower --steps`);
      if (!ran) return { ms: delta / n, wakes: rig.wakes.n, tainted };
      tainted++;
      if (n === 1) throw new Error("a bytes window of one step has a GC inside: no figure");
    }
  }
  const start = now();
  const end = rig.step + steps;
  for (; rig.step < end; rig.step++) op(rig.h, rig.step);
  return { ms: (now() - start) / steps, wakes: rig.wakes.n };
}

const medianOf = (xs) => { xs = [...xs].sort((a, b) => a - b); return xs[Math.floor(xs.length / 2)]; };

// All variants of one case: windows in turn, the variants inside a window in a fixed or rotated order.
function runCase(rigs, op, steps, caseIndex, key, out) {
  const res = new Map(rigs.map((r) => [r, { ms: [], wakes: undefined, error: undefined, tainted: 0 }]));
  for (let w = 0; w < WINDOWS; w++) {
    const shift = ROTATE ? (caseIndex + w) % rigs.length : 0;
    for (let i = 0; i < rigs.length; i++) {
      const rig = rigs[(i + shift) % rigs.length];
      const r = res.get(rig);
      if (r.error) continue;
      try {
        if (w === 0) warmUp(rig, op);
        const m = window_(rig, op, steps);
        r.ms.push(m.ms);
        r.tainted += m.tainted || 0;
        if (w === 0) r.wakes = m.wakes;
      } catch (e) {
        r.error = String(e.message).split("\n")[0];
      }
    }
  }
  for (const rig of rigs) {
    const r = res.get(rig);
    if (r.tainted) ((out.gcTainted ||= {})[key] ||= {})[rig.a.name] = r.tainted;
    out.cases[key][rig.a.name] = r.error ? null : medianOf(r.ms);
    out.wakes[key][rig.a.name] = r.error ? `error: ${r.error}` : r.wakes;
    if (!r.error && r.ms.length > 1) (out.windows[key] ||= {})[rig.a.name] = r.ms;
  }
}

function main() {
  console.info = () => {};
  console.warn = () => {};
  const C = loadCrafter();
  const adapters = [];
  if (LIBS !== "crafter" && wants("mobx")) adapters.push(mobxAdapter());
  if (C && wants("crafter")) adapters.push(crafterAdapter(C, false));
  if (C && wants("crafterSub")) adapters.push(crafterAdapter(C, true));
  if (C && wants("crafterInv")) adapters.push(crafterAdapter(C, true, true));
  const out = {
    node: process.version,
    nodes: NODES,
    steps: STEPS,
    sortSteps: SORT_STEPS,
    mobx: adapters.find((a) => a.name === "mobx")?.version,
    crafter: !!C,
    variants: adapters.map((a) => a.name),
    crafterPath: C ? CRAFTER_PATH : undefined,
    warm: WARMUP,
    windowCount: WINDOWS,
    rotate: ROTATE,
    gc: typeof global.gc === "function",
    reverse: undefined,
    sort: undefined,
    cases: {},
    wakes: {},
    creation: {},
  };
  out.windows = {};
  const crafterAd = adapters.find((a) => a.name === "crafter") || adapters.find((a) => a.name === "crafterSub") || adapters.find((a) => a.name === "crafterInv");
  if (crafterAd) { const probe = crafterAd.create(Math.min(NODES, 200)); out.reverse = probe.reverseKind; out.sort = probe.sortKind; }
  console.log(`crafter bench: ${NODES} nodes, ${STEPS} steps per case, node ${process.version}, libs: ${adapters.map((a) => a.name).join(", ")}`);
  console.log(`  protocol: warm ${WARMUP}, ${WINDOWS} window(s), order ${ROTATE ? "rotated" : "fixed"}, gc ${out.gc ? "before each window" : "off (no --expose-gc)"}`);
  if (crafterAd) console.log(`  crafter reverse: ${out.reverse}; sort: ${out.sort}; build: ${CRAFTER_PATH}`);

  let stopped;
  const save = () => { if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...out, stopped }, null, 2)); };

  // Creation (no readers). Median of 3 builds; the last one is dropped.
  for (const a of adapters) {
    const xs = [];
    for (let i = 0; i < 3; i++) { const t = now(); a.create(NODES); xs.push(now() - t); }
    xs.sort((x, y) => x - y);
    out.creation[a.name] = xs[1];
  }
  console.log(`  creation: ${adapters.map((a) => `${a.name} ${fmt(out.creation[a.name])}`).join("  |  ")}`);

  for (const readers of CASES.length ? READERS : []) {
    const rigs = adapters.map((a) => ({ a, ...setup(a, readers) }));
    const label = rigs[0].readerCount ? `${rigs[0].readerCount} readers` : "0 readers";
    CASES.forEach(([name, steps, op, needs], caseIndex) => {
      const key = `${name} [${label}]`;
      out.cases[key] = {};
      out.wakes[key] = {};
      // A variant that lacks the operation is marked n/a and left out of the timing.
      const able = rigs.filter((r) => !needs || r.h.can[needs]);
      for (const rig of rigs) if (!able.includes(rig)) { out.cases[key][rig.a.name] = null; out.wakes[key][rig.a.name] = "n/a"; }
      runCase(able, op, steps, caseIndex, key, out);
      const c = out.cases[key];
      console.log(`  ${key}: ${adapters.map((a) => `${a.name} ${out.wakes[key][a.name] === "n/a" ? "n/a" : fmt(c[a.name])}`).join("  |  ")}`);
      if (STOP && c.mobx && c.crafter && c.crafter > STOP_RATIO * c.mobx) {
        stopped = `${key}: crafter ${fmt(c.crafter)} is more than ${STOP_RATIO}x mobx ${fmt(c.mobx)}`;
        console.log(`STOP: ${stopped}`);
        save();
        process.exit(3);
      }
    });
    save();
  }
  // Extended cases: after every readers pass, so that their model types never touch the figures above.
  EXT.forEach(([name, steps, op, make], i) => {
    const key = `${name} [0 readers]`;
    out.cases[key] = {};
    out.wakes[key] = {};
    const rigs = adapters.map((a) => {
      const rig = { a, h: undefined, wakes: { n: 0 }, readerCount: 0 };
      try { rig.h = make(a); } catch (e) { rig.error = String(e.message).split("\n")[0]; }
      return rig;
    });
    const able = rigs.filter((r) => r.h);
    for (const rig of rigs) if (!able.includes(rig)) { out.cases[key][rig.a.name] = null; out.wakes[key][rig.a.name] = rig.error ? `error: ${rig.error}` : "n/a"; }
    if (able.length) runCase(able, op, steps, CASES.length + i, key, out);
    const c = out.cases[key];
    console.log(`  ${key}: ${adapters.map((a) => `${a.name} ${typeof out.wakes[key][a.name] === "string" ? out.wakes[key][a.name] : fmt(c[a.name])}`).join("  |  ")}`);
    if (STOP && c.mobx && c.crafter && c.crafter > STOP_RATIO * c.mobx) {
      stopped = `${key}: crafter ${fmt(c.crafter)} is more than ${STOP_RATIO}x mobx ${fmt(c.mobx)}`;
      console.log(`STOP: ${stopped}`);
      save();
      process.exit(3);
    }
  });
  save();
}

main();
