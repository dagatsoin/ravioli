#!/usr/bin/env node
// references-agg.js <folder> [--threshold 0.05]: aggregate the figures of references-run.sh (references-pN-before|after.json).
// Per case: median over the passes of each build (a pass figure is the median of 5 windows), min-max of the passes, ratio
// after / before, verdict: LOSS (ratio above 1 + threshold and the ranges of the passes do not overlap), GAIN (ratio below
// 1 - threshold and no overlap), slow? / fast? (beyond the threshold but overlapping), ok. Prints a markdown table.
// The main set (main-n*-*.json) is judged by judge/judge-agg.js on the same folder.
const fs = require('fs')
const args = process.argv.slice(2)
const dir = args[0]
const T = Number((args.indexOf('--threshold') >= 0 ? args[args.indexOf('--threshold') + 1] : 0.05))
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const data = { before: new Map(), after: new Map() }
let passes = new Set()
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^references-p(\d+)-(before|after)\.json$/)
  if (!m) continue
  const j = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))
  passes.add(m[1])
  for (const k of Object.keys(j.us)) {
    if (!data[m[2]].has(k)) data[m[2]].set(k, [])
    data[m[2]].get(k).push(j.us[k])
  }
}
const fmt = (x) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(3))
console.log(`passes: ${passes.size}; figure: us per reference write (death: us per death); median [min-max] of the passes\n`)
console.log('| case | before 157bc00 | after 454ff1c | ratio | verdict |')
console.log('|---|---|---|---|---|')
const losses = []
const gains = []
for (const [k, b] of data.before) {
  const a = data.after.get(k)
  if (!a) continue
  const mb = med(b), ma = med(a)
  const ratio = ma / mb
  const overlap = !(Math.min(...a) > Math.max(...b) || Math.max(...a) < Math.min(...b))
  let v = 'ok'
  if (ratio > 1 + T) v = overlap ? 'slow?' : 'LOSS'
  else if (ratio < 1 - T) v = overlap ? 'fast?' : 'GAIN'
  if (v === 'LOSS') losses.push(k)
  if (v === 'GAIN') gains.push(k)
  console.log(`| ${k} | ${fmt(mb)} [${fmt(Math.min(...b))}-${fmt(Math.max(...b))}] | ${fmt(ma)} [${fmt(Math.min(...a))}-${fmt(Math.max(...a))}] | ${ratio.toFixed(2)} | ${v} |`)
}
console.log(`\nLOSS: ${losses.length ? losses.join('; ') : 'none'}\nGAIN: ${gains.length}`)
