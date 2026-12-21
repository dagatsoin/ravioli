// Steady-state cost of `root field` when K containers share the process (each one has its own node classes, so its own
// hidden classes), steps spread round-robin over the K containers. Prints us per step for the last blocks.
//   node --expose-gc rootreaders-multi.js <build folder>
const path = require("path");
const C = require(path.resolve(process.argv[2]));
const { createContainer, model, list, map, set, num, str } = C;
const Meta = model("Meta", { v: num });
const Item = model("Item", { name: str, n: num, meta: Meta });
const Root = model("Root", { counter: num, list: list(Item), byId: map(Item), party: set(num) });
const itemInput = (id) => ({ name: `n${id}`, n: id, meta: { v: id } });
const rootInput = (len) => {
  const byId = {};
  for (let id = 0; id < len; id++) byId[`k${id}`] = itemInput(id);
  return { counter: 0, list: Array.from({ length: len }, (_, id) => itemInput(id)), byId, party: [1, 2, 3] };
};
const now = () => Number(process.hrtime.bigint()) / 1e6;
const run = (K) => {
  const cs = Array.from({ length: K }, () => createContainer(Root, { input: rootInput(500) }));
  let s = 0;
  const blockUs = (n) => {
    global.gc();
    const t = now();
    for (let i = 0; i < n; i++, s++) { const v = s; cs[s % K].step((r) => { r.counter = v; }); }
    return ((now() - t) / n) * 1000;
  };
  for (let i = 0; i < 100; i++) blockUs(2000); // 200 000 steps of warm-up
  const xs = [];
  for (let i = 0; i < 9; i++) xs.push(blockUs(5000));
  xs.sort((a, b) => a - b);
  console.log(`K=${K} containers, round-robin: median ${xs[4].toFixed(2)} us per step (min ${xs[0].toFixed(2)}, max ${xs[8].toFixed(2)})`);
};
run(Number(process.argv[3] || 1));
