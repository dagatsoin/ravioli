// Batch sizes of list reverse, sort ascending and sort descending: patches and bytes of JSON.stringify(patches), with and
// without `inverse: true`, at n = 2 000 and 50 000 (list of n / 8 items, as bench.js).
//   node bench/reorder/reorder-sizes.js label=BUILD [label=BUILD ...]
// One JSON line per (build, n, inverse, operation). Deterministic: two runs of one build give the same bytes.
const path = require("path");
const out = [];
for (const arg of process.argv.slice(2)) {
  const [v, p] = arg.split("=");
  const C = require(path.resolve(p));
  const { createContainer, model, list, map, set, num, str } = C;
  const Meta = model("Meta", { v: num });
  const Item = model("Item", { name: str, n: num, meta: Meta });
  const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });
  const itemInput = (id) => ({ name: "n" + id, n: id, meta: { v: id } });
  for (const nodes of [2000, 50000]) {
    for (const inverse of [false, true]) {
      const items = Math.max(2, Math.floor(nodes / 4));
      const listLen = Math.ceil(items / 2);
      const input = { counter: 0, list: Array.from({ length: listLen }, (_, id) => itemInput(id)), byId: {}, party: [] };
      const c = createContainer(Root, { input, inverse });
      const batches = [];
      c.subscribe((b) => batches.push(b));
      const ops = {
        reverse: () => c.transaction((r) => { r.list.reverse(); }),
        "sort asc": () => c.transaction((r) => { r.list.sort((a, b) => a.n - b.n); }),
        "sort desc": () => c.transaction((r) => { r.list.sort((a, b) => b.n - a.n); }),
      };
      for (const name of Object.keys(ops)) {
        batches.length = 0;
        ops[name]();
        const b = batches[0];
        if (!b) { out.push({ v, nodes, inverse, name, none: true }); continue; }
        const count = {};
        for (const q of b.patches) count[q.op] = (count[q.op] || 0) + 1;
        out.push({ v, nodes, listLen, inverse, name, patches: b.patches.length, bytes: JSON.stringify(b.patches).length, inverseBytes: b.inverse ? JSON.stringify(b.inverse).length : null, ops: count });
      }
    }
  }
}
for (const o of out) console.log(JSON.stringify(o));
