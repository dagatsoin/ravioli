// Minimal repro found by bench/mixed-warm.js: applyBatch on an observable() replica, key added with an object value
// and then replaced.   node bench/mixed-repro.js <build folder>
const path = require("path");
const C = require(path.resolve(process.argv[2]));
function run(label, fn) {
  const S = C.createObservableContainer();
  const batches = [];
  S.subscribe((b) => batches.push(JSON.parse(JSON.stringify(b))));
  const R = C.createObservableContainer({ hydration: C.createObservableContainer().getHydration() });
  fn(S);
  let out = "ok";
  for (const b of batches) { try { R.applyBatch(b); } catch (e) { out = `${e.code}: ${e.message}`; break; } }
  const same = JSON.stringify(R.getSnapshot()) === JSON.stringify(S.getSnapshot());
  console.log(label.padEnd(60), out, same ? "(replica equals source)" : "(REPLICA DIFFERS)");
  if (!same && process.argv[3] === "-v") console.log("   source ", JSON.stringify(S.getSnapshot()), "\n   replica", JSON.stringify(R.getSnapshot()), "\n   batches", JSON.stringify(batches).slice(0, 600));
}
const plain = () => ({ a: 1 });
run("added key = object, same step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = { z: 0 }; }); });
run("added key = object, replaced next step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = { z: 0 }; }); S.step(() => { o.k = { z: 1 }; }); });
run("added key = object, field of it written next step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = { z: 0 }; }); S.step(() => { o.k.z = 5; }); });
run("added key = scalar, replaced next step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = 1; }); S.step(() => { o.k = 2; }); });
run("added key = object, removed next step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = { z: 0 }; }); S.step(() => { C.remove(o, "k"); }); });
run("added key = list, pushed next step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = [1]; }); S.step(() => { o.k.push(2); }); });
run("added key = object and replaced in the same step", (S) => { const o = S.observable(plain()); S.step(() => { o.k = { z: 0 }; o.k = { z: 1 }; }); });
