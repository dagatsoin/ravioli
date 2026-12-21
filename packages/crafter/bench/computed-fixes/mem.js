'use strict';
// mem.js: heap per node and per channel of a declared model, with readers. One build, one mode per process.
//   node --expose-gc mem.js --crafter <build folder> --n 50000 --mode none|one|all [--fields 4]
// The model is a list of n items of F fields (num) and a root counter. Modes:
//   none : no reader (the channels of a declared model are made on the first read or write of a field)
//   one  : n autoruns, each reads ONE field of its own item (n channels, n observers)
//   all  : one autorun per item reads all F fields of its item (F * n channels, n observers)
// Prints one JSON line: heap per node after the model is built, heap per node after the readers, and the
// difference per reader and per channel (bytes). Chan gained `dead`, `lastBy` and `dv` in 0283ffa.
const path = require('path');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const N = Number(opt('--n', 50000));
const MODE = opt('--mode', 'none');
const F = Number(opt('--fields', 4));
const C = require(path.resolve(opt('--crafter')));
const gc = () => { global.gc(); global.gc(); global.gc(); };
const heap = () => { gc(); return process.memoryUsage().heapUsed; };

const spec = {};
for (let f = 0; f < F; f++) spec['f' + f] = C.num;
const Item = C.model('Item', spec);
const Root = C.model('Root', { counter: C.num, items: C.list(Item) });
const h0 = heap();
const input = { counter: 0, items: Array.from({ length: N }, (_, i) => { const o = {}; for (let f = 0; f < F; f++) o['f' + f] = i + f; return o; }) };
const h1 = heap();
const c = C.createContainer(Root, { input });
const items = c.root.items.toArray();
const h2 = heap();
let sink = 0;
let readers = 0, channels = 0;
if (MODE === 'one') {
  for (let i = 0; i < N; i++) { const it = items[i]; c.autorun(() => { sink += it.f0; }); readers++; channels++; }
} else if (MODE === 'all') {
  for (let i = 0; i < N; i++) {
    const it = items[i];
    c.autorun(() => { for (let f = 0; f < F; f++) sink += it['f' + f]; });
    readers++; channels += F;
  }
}
const h3 = heap();
// the same world after a write step touching every item (the channels exist, the readers wake)
c.transaction(() => { for (let i = 0; i < N; i++) items[i].f0 = i + 1; });
const h4 = heap();
console.log(JSON.stringify({
  build: path.basename(opt('--crafter')), n: N, mode: MODE, fields: F, readers, channels,
  inputBytesPerNode: (h1 - h0) / N,
  modelBytesPerNode: (h2 - h1) / N,
  withReadersBytesPerNode: (h3 - h1) / N,
  readersBytesPerReader: readers ? (h3 - h2) / readers : 0,
  bytesPerChannel: channels ? (h3 - h2) / channels : 0,
  afterWriteBytesPerNode: (h4 - h1) / N,
  sink: sink % 7,
}));
