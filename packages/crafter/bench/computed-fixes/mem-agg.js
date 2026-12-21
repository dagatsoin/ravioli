#!/usr/bin/env node
// mem-agg.js: table of the results of mem.js (heap per node and per channel). Runs on the Mac.
//   node bench/computed-fixes/mem-agg.js <folder>
const fs = require('fs');
const dir = process.argv[2];
if (!dir) { console.error('usage: mem-agg.js <folder>'); process.exit(2); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rows = [];
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^mem-(\w+)-(\w+)-p(\d+)\.json$/);
  if (!m) continue;
  let j; try { j = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8')); } catch (e) { continue; }
  rows.push({ mode: m[1], sha: m[2], j });
}
const shas = [...new Set(rows.map((r) => r.sha))];
const get = (mode, sha, k) => { const v = rows.filter((r) => r.mode === mode && r.sha === sha).map((r) => r.j[k]); return v.length ? [med(v), Math.min(...v), Math.max(...v), v.length] : null; };
const f1 = (x) => (x === null ? '-' : x[0].toFixed(0) + ' (' + x[1].toFixed(0) + '..' + x[2].toFixed(0) + ', ' + x[3] + ')');
console.log(`| quantity (bytes, 50 000 items of 4 numbers) | ${shas.join(' | ')} |`);
console.log(`|---|${shas.map(() => '---').join('|')}|`);
for (const [label, mode, key] of [
  ['heap per node, model alone (no reader)', 'none', 'modelBytesPerNode'],
  ['heap per node, model after a write step (no reader)', 'none', 'afterWriteBytesPerNode'],
  ['heap per node with 1 reader on 1 field (1 channel per node)', 'one', 'withReadersBytesPerNode'],
  ['  added per reader and channel', 'one', 'bytesPerChannel'],
  ['heap per node with 1 reader on 4 fields (4 channels per node)', 'all', 'withReadersBytesPerNode'],
  ['  added per channel (reader share included)', 'all', 'bytesPerChannel'],
  ['heap per node after a write step, 1 reader on 1 field', 'one', 'afterWriteBytesPerNode'],
]) console.log(`| ${label} | ${shas.map((s) => f1(get(mode, s, key))).join(' | ')} |`);
