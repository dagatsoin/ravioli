'use strict'
// Judges two builds on the no-nesting cases of bench/bench.js run by nested-fixes-run.sh (or by nested-run.sh: same file names).
//   node bench/nested-fixes-agg.js <out folder> <before name> <after name>      names: build folder names, e.g. build-c0d72c8
// Per case: median over the passes of each build (figure: ms per step, shown in ns), range of the passes, ratio after / before.
// Verdict (the rule of bench/judge/judge-agg.js): LOSS when the median ratio is above 1.05 and the ranges of the passes do not
// overlap (min after > max before); gain at 0.90 or less without overlap; slow? above 1.05 with overlap; else ok.
const fs = require('fs')
const path = require('path')

const dir = path.resolve(process.argv[2])
const [B, A] = [process.argv[3], process.argv[4]]
const files = fs.readdirSync(dir).filter((f) => /^b-.*-p\d+\.json$/.test(f))
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const f1 = (x) => (x >= 1000 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 10) / 10).toString())

const figs = { [B]: {}, [A]: {} } // build -> case -> [values by pass]
for (const f of files) {
  const m = /^b-(.+)-(build-[^-]+)-p(\d+)\.json$/.exec(f)
  if (!m || (m[2] !== B && m[2] !== A)) continue
  let j
  try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch (e) { continue }
  for (const [k, v] of Object.entries(j.cases || {})) {
    const val = v.crafter ?? v.crafterSub
    if (typeof val !== 'number') continue
    const key = (m[1] === 'sub-main' ? '[sub] ' : '') + k.replace(/ \[0 readers\]$/, '')
    ;(figs[m[2]][key] = figs[m[2]][key] || []).push(val * 1e6)
  }
}
const keys = Object.keys(figs[B]).filter((k) => figs[A][k])
const rows = []
let loss = 0
for (const k of keys) {
  const b = figs[B][k], a = figs[A][k]
  const mb = median(b), ma = median(a), r = ma / mb
  const apart = Math.min(...a) > Math.max(...b)
  const lowApart = Math.max(...a) < Math.min(...b)
  let v = 'ok'
  if (r > 1.05) v = apart ? 'LOSS' : 'slow?'
  else if (r <= 0.9 && lowApart) v = 'gain'
  if (v === 'LOSS') loss++
  rows.push([k, `${f1(mb)} (${f1(Math.min(...b))}-${f1(Math.max(...b))})`, `${f1(ma)} (${f1(Math.min(...a))}-${f1(Math.max(...a))})`, r.toFixed(3), v, `${b.length}/${a.length}`])
}
console.log(`| case | ${B} ns | ${A} ns | ratio | verdict | passes |`)
console.log('|---|---:|---:|---:|---|---:|')
for (const r of rows) console.log(`| ${r.join(' | ')} |`)
console.log()
console.log(`${keys.length} cases, ${loss} LOSS, ${rows.filter((r) => r[4] === 'slow?').length} slow?, ${rows.filter((r) => r[4] === 'gain').length} gain.`)
