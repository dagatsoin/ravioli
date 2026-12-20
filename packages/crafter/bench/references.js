'use strict'
// Reference reverse-index bench (lot 454ff1c against 157bc00): the cost of writing or retargeting a reference as a function of
// the number of referrers of the target, one write per transaction and 100 writes per transaction, in a root transaction and in
// a refused nested level; the death of a target with 10 000 `nullify` referrers (with and without a batch subscriber).
//
//   node --expose-gc bench/references.js <build folder> [--pass N] [--only a,b] [--quick]
//
// One process = one build, one pass: one JSON line on stdout { build, pass, node, us, lo, hi }. Figures are microseconds per
// reference write (the death cases: microseconds per death); us is the median of 5 windows, lo / hi their min and max.
// Case names: `<op> <where> R<referrers> W<writes per transaction>`
//   op      write      holders null -> target with R referrers, then target -> null (both directions are timed)
//           retarget   holders A -> B -> A, A and B with R referrers each
//           big2small  holders A (10 000 referrers) -> B (1 referrer) -> A
//   where   root       the writes in a root transaction (c.transaction)
//           nested     the writes in a refused nested level (the level is undone: one direction only, the rollback is timed)
//   R = 1 uses one target (pair) per mover so a transaction of W writes touches W targets with one referrer each; R >= 100 uses
//   one target (pair) whose referrers are shared by the W movers.
//   death      nullify x10000    pop of a target with 10 000 nullify referrers (setup untimed), no subscriber
//              nullify x10000 sub   the same with one batch subscriber
const path = require('path')
const { performance } = require('perf_hooks')

const args = process.argv.slice(2)
const dir = path.resolve(args[0])
const opt = (n, f) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : f }
const PASS = Number(opt('--pass', 0))
const ONLY = opt('--only') ? opt('--only').split(',').map((s) => s.trim()) : undefined
const QUICK = args.includes('--quick')
const C = require(dir)
const { createContainer, model, list, str, reference, refuse } = C

const Person = model('RfPerson', { name: str })
// a plain reference cannot hold null, so every case uses the nullable `nullify` kind (same index, same write path)
const Pointer = model('RfPointer', { soft: reference(Person, { onDelete: 'nullify' }) })
const Root = model('RfRoot', { people: list(Person), pointers: list(Pointer) })

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
let sink = 0
function open(sub) {
  const c = createContainer(Root, { input: { people: [], pointers: [] } })
  if (sub) c.subscribe((b) => { sink += b.patches.length })
  return c
}

// op: write | retarget | big2small ; returns { per, root(), nested() } with per = writes per call of root / nested
function worldFor(op, R, W) {
  const c = open(false)
  const groups = op === 'big2small' ? 1 : R === 1 ? W : 1
  const bigA = op === 'big2small' ? 10000 : R
  // holders: movers first, then the other referrers of A and of B
  c.transaction((r) => {
    for (let g = 0; g < groups * 2; g++) r.people.push(c.create(Person, { name: `p${g}` }))
  })
  const people = c.root.people.toArray()
  const A = (m) => people[2 * (groups === 1 ? 0 : m)]
  const B = (m) => people[2 * (groups === 1 ? 0 : m) + 1]
  const othersA = op === 'write' ? 0 : groups === 1 ? Math.max(0, bigA - W) : 0
  const othersT = op === 'write' ? (groups === 1 ? R : 1) : 0 // existing referrers of each write target
  const othersB = op === 'write' ? 0 : op === 'big2small' ? 1 : R // existing referrers of each B
  const total = W + groups * (othersT + othersB) + othersA
  c.transaction((r) => { for (let i = 0; i < total; i++) r.pointers.push(c.create(Pointer, { soft: null })) })
  const holders = c.root.pointers.toArray()
  const mov = holders.slice(0, W)
  let k = W
  c.transaction(() => {
    for (let g = 0; g < groups; g++) {
      const ta = people[2 * g]
      const tb = people[2 * g + 1]
      for (let i = 0; i < othersT; i++) holders[k++].soft = ta // write: the target is A
      for (let i = 0; i < othersB; i++) holders[k++].soft = tb
    }
    for (let i = 0; i < othersA; i++) holders[k++].soft = people[0]
    if (op !== 'write') for (let m = 0; m < W; m++) mov[m].soft = A(m)
  })
  const target = op === 'write' ? A : B
  const back = op === 'write' ? () => null : A
  const fwd = (m) => { mov[m].soft = target(m) }
  const rev = (m) => { mov[m].soft = back(m) }
  return {
    c,
    rootIter: () => { c.transaction(() => { for (let m = 0; m < W; m++) fwd(m) }); c.transaction(() => { for (let m = 0; m < W; m++) rev(m) }) },
    rootWrites: 2 * W,
    nestedIter: () => { c.transaction(() => { c.transaction(() => { for (let m = 0; m < W; m++) fwd(m); return refuse() }) }) },
    nestedWrites: W,
  }
}

function deathWorld(sub) {
  const c = open(sub)
  c.transaction((r) => { r.people.push(c.create(Person, { name: 'keep' })) })
  c.transaction((r) => { for (let i = 0; i < 10000; i++) r.pointers.push(c.create(Pointer, { soft: null })) })
  const holders = c.root.pointers.toArray()
  return { c, holders }
}

const out = { build: dir, pass: PASS, node: process.version, us: {}, lo: {}, hi: {} }
const record = (name, wins) => {
  const r = (x) => Math.round(x * 1000) / 1000
  out.us[name] = r(median(wins)); out.lo[name] = r(Math.min(...wins)); out.hi[name] = r(Math.max(...wins))
}
const want = (name) => !ONLY || ONLY.includes(name)
const WIN = QUICK ? 2 : 5
const WARM = QUICK ? 1 : 2

function timeCase(name, fn, writesPerCall, S) {
  const run = () => { const t0 = performance.now(); for (let i = 0; i < S; i++) fn(); return ((performance.now() - t0) * 1000) / (S * writesPerCall) }
  for (let x = 0; x < WARM; x++) run()
  if (global.gc) global.gc()
  const wins = []
  for (let x = 0; x < WIN; x++) wins.push(run())
  record(name, wins)
}

for (const op of ['write', 'retarget', 'big2small']) {
  const Rs = op === 'big2small' ? [10000] : [1, 100, 10000]
  for (const R of Rs) {
    for (const W of [1, 100]) {
      const names = { root: `${op} root R${R} W${W}`, nested: `${op} nested R${R} W${W}` }
      if (!want(names.root) && !want(names.nested)) continue
      const w = worldFor(op, R, W)
      const S = Math.max(5, Math.round((QUICK ? 3000 : 30000) / W))
      if (want(names.root)) timeCase(names.root, w.rootIter, w.rootWrites, S)
      if (want(names.nested)) timeCase(names.nested, w.nestedIter, w.nestedWrites, S)
    }
  }
}

for (const sub of [false, true]) {
  const name = sub ? 'death nullify x10000 sub' : 'death nullify x10000'
  if (!want(name)) continue
  const { c, holders } = deathWorld(sub)
  const iter = () => {
    c.transaction((r) => { const t = c.create(Person, { name: 't' }); r.people.push(t); for (let i = 0; i < 10000; i++) holders[i].soft = t })
    const t0 = performance.now()
    c.transaction((r) => { r.people.pop() })
    return (performance.now() - t0) * 1000
  }
  const S = QUICK ? 3 : 15
  for (let x = 0; x < WARM; x++) for (let i = 0; i < S; i++) iter()
  if (global.gc) global.gc()
  const wins = []
  for (let x = 0; x < WIN; x++) { let sum = 0; for (let i = 0; i < S; i++) sum += iter(); wins.push(sum / S) }
  record(name, wins)
}
out.sink = sink
if (opt('--json')) require('fs').writeFileSync(opt('--json'), JSON.stringify(out))
else console.log(JSON.stringify(out))
