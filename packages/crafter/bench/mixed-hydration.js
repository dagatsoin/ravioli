// Hydration of a declared model from its wire form, in the process that mixed-warm.js prepared (or not).
//   MIXED=warm|interleave MIXED_BUILD=<build> node --expose-gc --require ./bench/mixed-warm.js bench/mixed-hydration.js <build> <n> [reps] [out.json]
// Figure: ms per hydration of a world of n objects { id, name, n, v, tags: list(num), m: map(num) } (median of reps, 3 dropped).
const path = require("path");
const build = path.resolve(process.argv[2]);
const N = Number(process.argv[3] || 2000);
const REPS = Number(process.argv[4] || 15);
const OUT = process.argv[5];
const C = require(build);
const { createContainer, model, list, map, num, str } = C;
const Obj = model("Obj", { id: num, name: str, n: num, v: num, tags: list(num), m: map(num) });
const Root = model("Root", { items: list(Obj) });
const input = { items: Array.from({ length: N }, (_, i) => ({ id: i, name: `n${i}`, n: i, v: 0, tags: [i, i + 1], m: { k0: i } })) };
const hydration = JSON.parse(JSON.stringify(createContainer(Root, { input }).getHydration()));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const t = [];
let sink = 0;
for (let r = 0; r < REPS + 3; r++) {
  if (global.gc) global.gc();
  const t0 = process.hrtime.bigint();
  const c = createContainer(Root, { hydration });
  const dt = Number(process.hrtime.bigint() - t0) / 1e6;
  sink += c.root.items.length;
  if (r >= 3) t.push(dt);
}
const res = { n: N, mode: process.env.MIXED || "none", ms: med(t), min: Math.min(...t), max: Math.max(...t), sink: sink > 0 };
console.log(JSON.stringify(res));
if (OUT) require("fs").writeFileSync(OUT, JSON.stringify(res));
