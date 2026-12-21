'use strict'
// Nested-transaction bench (spec/API.md choice 61, point 4; section 4 "Cost"): the cases of the arbitration of the atomic
// zones (`atomic/arbiter/real.js`, the field cases) and the ones the spike never covered (lists, maps, sets, links, references,
// computed values, a Ravioli proposal, the guard of the log), on the public API only (no `c.core`).
//
//   node --expose-gc bench/nested.js <build folder> --k 1|8 --pass N [--set nested|nullify|bytes] [--only a,b] [--sub] [--quick]
//
// One process = one build, one K (number of model types the 4 096 field nodes are spread over, so the write path is
// megamorphic for K > 4), one set. One JSON line on stdout: { build, k, pass, set, sub, node, ns, lo, hi, bytes, skipped }.
//   ns / lo / hi   median, min and max of 5 windows, in ns per iteration (one root transaction)
//   bytes          bytes allocated per iteration (set bytes only; run it with --min-semi-space-size=128 so no scavenge runs inside a window)
//   peakHeap       heapUsed growth over the guard cases (alt2x500000, innerx10000) with no gc: live and garbage
//   retained       what the same two cases leave alive inside the level after a forced gc (untimed, after the figures)
// Sets:
//   nested    every nested case below (field cases of real.js, then collections, links, references, computed, proposal, guard)
//   nullify   no nesting: a target removed with 1, 1 000 and 10 000 `nullify` referrers (the removal alone is timed)
//   bytes     bytes per iteration of a few nested cases
// `--sub`: the container has one batch subscriber that reads batch.patches.length (patches are written).
//
// Shim: on a build with no `transaction` (c0d72c8) `c.step` is used, so a nested call runs inline and a kept case does the same
// writes on both sides: the difference is the cost of the level. `refuse` does not exist there: the refused and failed cases
// are skipped (listed under `skipped`), and the refusing acceptors of the proposal do not run.
//
// Two timing modes. win: S iterations in one window (the figure of real.js). iter: S iterations, each one timed alone around
// the root transaction; an untimed root transaction then undoes the net change (a kept case that pushes would grow forever).
const path = require('path')
const { performance } = require('perf_hooks')

const args = process.argv.slice(2)
const dir = path.resolve(args[0])
const opt = (n, f) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : f }
const K = Number(opt('--k', 1))
const PASS = Number(opt('--pass', 0))
const SET = opt('--set', 'nested')
const ONLY = opt('--only') ? opt('--only').split(',').map((s) => s.trim()) : undefined
const SUB = args.includes('--sub')
const QUICK = args.includes('--quick')
const C = require(dir)
const { createContainer, model, list, map, set, num, str, reference } = C
const levels = typeof C.refuse === 'function'
const refuse = levels ? C.refuse : undefined

const N = 4096
const N1 = N - 1
const BOOM = { boom: true }
const REFS = SET !== 'nullify'

function world(k) {
  const T = []
  for (let i = 0; i < k; i++) T.push(model(`T${i}`, { a: num, b: num, c: num, d: num, [`p${i}`]: num }))
  const Item = model('NItem', { n: num })
  const Person = model('NPerson', { name: str })
  const Pointer = model('NPointer', { soft: reference(Person, { onDelete: 'nullify' }) })
  const Cell = model('NCell', { v: num })
  const props = { items: list(Item), big: list(Item), other: list(Item), nm: map(num), ns: set(num), people: list(Person), pointers: list(Pointer), cells: list(Cell) }
  for (let i = 0; i < k; i++) props[`l${i}`] = list(T[i])
  const Root = model(`NRoot${k}`, props)
  const input = {
    items: Array.from({ length: 50 }, (_, i) => ({ n: i })),
    big: Array.from({ length: 500 }, (_, i) => ({ n: i })),
    other: Array.from({ length: 50 }, (_, i) => ({ n: i })),
    nm: {},
    ns: [],
    people: Array.from({ length: 3 }, (_, i) => ({ name: `p${i}` })),
    pointers: [],
    cells: Array.from({ length: 100 }, () => ({ v: 0 })),
  }
  for (let i = 0; i < k; i++) input[`l${i}`] = Array.from({ length: Math.ceil(N / k) }, () => ({ a: 0, b: 0, c: 0, d: 0, [`p${i}`]: 0 }))
  const c = createContainer(Root, { input })
  const box = { sink: 0 }
  if (SUB) c.subscribe((bt) => { box.sink += bt.patches.length })
  const lists = []
  for (let i = 0; i < k; i++) lists.push(c.root[`l${i}`].toArray())
  const nodes = []
  for (let q = 0; q < N; q++) nodes.push(lists[q % k][Math.floor(q / k)])
  return { c, nodes, box, Item, Person, Pointer }
}

const { c, nodes, box, Item, Person, Pointer } = world(K)
const tx = c.transaction ? (fn) => c.transaction(fn) : (fn) => c.step(fn)
const root = c.root
const pnames = nodes.map((_, q) => `p${q % K}`)

// references: people[0] has 10 referrers, people[1] has 10 000, holders [10 010, 10 014) point at nothing
const people = root.people.toArray()
let holders
if (REFS) {
  tx((r) => { for (let i = 0; i < 10014; i++) r.pointers.push(c.create(Pointer, { soft: null })) })
  holders = root.pointers.toArray()
  tx(() => { for (let i = 0; i < 10; i++) holders[i].soft = people[0]; for (let i = 10; i < 10010; i++) holders[i].soft = people[1] })
} else {
  tx((r) => { for (let i = 0; i < 10000; i++) r.pointers.push(c.create(Pointer, { soft: null })) })
  holders = root.pointers.toArray()
}

// ---------------------------------------------------------------------------------------------------------------------
let b = 0
let cnt = 1
const items = root.items
const big = root.big
const other = root.other
const nm = root.nm
const ns = root.ns
const cells = root.cells.toArray()
const caught = (fn) => { try { tx(fn) } catch (e) { if (e !== BOOM) throw e } }

const root100 = () => { for (let i = 0; i < 100; i++) nodes[(b + i) & N1].a = ++cnt }
const own100 = () => { for (let i = 100; i < 200; i++) nodes[(b + i) & N1].a = ++cnt }
const own100T = () => { own100(); throw BOOM }
const same100T = () => { root100(); throw BOOM }
const own100R = () => { own100(); return refuse() }
const same100R = () => { root100(); return refuse() }
const rew = () => { const n = nodes[b]; for (let i = 0; i < 200; i++) n.a = ++cnt }
const alt = () => { const n = nodes[b]; for (let i = 0; i < 100; i++) { n.a = ++cnt; n.b = ++cnt } }
const act5 = () => {
  const n = nodes[(b + 1) & N1]
  n.a = ++cnt; n.b = ++cnt; n.c = ++cnt; n.d = ++cnt
  nodes[(b + 2) & N1].a = ++cnt
}
const act5T = () => { act5(); throw BOOM }
const act5R = () => { act5(); return refuse() }
const noop = () => {}
const noopR = () => refuse()
// peak: heapUsed at the end of the guard cases minus at their start, no gc in between (the logs of the level at their largest;
// a scavenge inside the case would lower it, the largest figure of the windows is kept)
const peak = {}
const keepPeak = (name, h0) => { const d = process.memoryUsage().heapUsed - h0; if (!(peak[name] >= d)) peak[name] = d }
const alt500k = () => {
  const h0 = process.memoryUsage().heapUsed
  const n = nodes[b]
  for (let i = 0; i < 500000; i++) { n.a = ++cnt; n.b = ++cnt }
  keepPeak('alt2x500000', h0)
}
const alt500kAll = () => { tx(alt500k) }
const two = () => { const n = nodes[b]; n.a = ++cnt; n.b = ++cnt }
const inner10k = () => {
  const h0 = process.memoryUsage().heapUsed
  for (let i = 0; i < 10000; i++) tx(two)
  keepPeak('innerx10000', h0)
}

// case: { name, S, mode, needs, root, clean, writes }
const SC = []
const win = (name, writes, fn, needs, S) => SC.push({ name, mode: 'win', writes, S: S || Math.max(200, Math.round(100000 / writes)), root: fn, needs })
// iter: kept case (nested body kept, then undone by `undo`) and refused case (body then refuse, nothing to undo)
const iter = (name, S, body, undo) => {
  const keptFn = () => { body() }
  const refFn = () => { body(); return refuse() }
  const undoFn = undo ? () => { undo() } : undefined
  const rootKept = () => { tx(keptFn) }
  const rootRef = () => { tx(refFn) }
  SC.push({ name, mode: 'iter', S, root: rootKept, clean: undoFn })
  SC.push({ name: `${name}Refuse`, mode: 'iter', S, root: rootRef, needs: 'refuse' })
  // the same body at the root of the same build, no level (NESTED-ARBITRATION-2, M2): the reference of a kept level that creates
  if (ROOT_VARIANTS.includes(name)) SC.push({ name: `${name}Root`, mode: 'iter', S, root: keptFn, clean: undoFn })
}
const ROOT_VARIANTS = ['push5', 'map5', 'unshift1', 'relabel64', 'set1']

// ---- fields (real.js); the order is the one of real.js: no second field name is written before the refusals
win('flat10', 10, () => { for (let i = 0; i < 10; i++) nodes[(b + i) & N1].a = ++cnt })
win('flat200', 200, () => { root100(); own100() })
win('keepOwn', 200, () => { root100(); tx(own100) })
win('keepSame', 200, () => { root100(); tx(root100) })
win('throwOwn', 200, () => { root100(); caught(own100T) }, 'refuse')
win('throwSame', 200, () => { root100(); caught(same100T) }, 'refuse')
win('refuseOwn', 200, () => { root100(); tx(own100R) }, 'refuse')
win('refuseSame', 200, () => { root100(); tx(same100R) }, 'refuse')
win('rewrite', 200, () => { tx(rew) })
win('alt2', 200, () => { tx(alt) })
win('action5', 6, () => { nodes[b].a = ++cnt; tx(act5) })
win('action5throw', 6, () => { nodes[b].a = ++cnt; caught(act5T) }, 'refuse')
win('action5refuse', 6, () => { nodes[b].a = ++cnt; tx(act5R) }, 'refuse')
win('empty', 1, () => { nodes[b].a = ++cnt; tx(noop) })
win('emptyRefuse', 1, () => { nodes[b].a = ++cnt; tx(noopR) }, 'refuse')
win('flatAfter10', 10, () => { for (let i = 0; i < 10; i++) nodes[(b + i) & N1].a = ++cnt })
win('flatAfter200', 200, () => { root100(); own100() })

// ---- lists, maps, sets
iter('push5', 2000,
  () => { for (let i = 0; i < 5; i++) items.push(c.create(Item, { n: ++cnt })) },
  () => { tx(() => { for (let i = 0; i < 5; i++) items.pop() }) })
iter('move1', 2000, () => { items.move(0, 10) }, () => { tx(() => { items.move(10, 0) }) })
iter('unshift1', 2000, () => { items.unshift(c.create(Item, { n: ++cnt })) }, () => { tx(() => { items.shift() }) })
iter('relabel64', 300,
  () => { for (let i = 0; i < 64; i++) items.insert(5, c.create(Item, { n: ++cnt })) },
  () => { tx(() => { items.splice(5, 64) }) })
iter('reverse500', 300, () => { big.reverse() }, () => { tx(() => { big.reverse() }) })
iter('map5', 2000,
  () => { for (let i = 0; i < 5; i++) nm.set(`k${i}`, ++cnt) },
  () => { tx(() => { for (let i = 0; i < 5; i++) nm.delete(`k${i}`) }) })
iter('set1', 2000, () => { ns.add(7) }, () => { tx(() => { ns.delete(7) }) })

// ---- links: a node moved to another list and back (the link log has no skip)
const across = (times) => () => {
  for (let i = 0; i < times; i++) {
    other.push(items.at(0))
    items.unshift(other.at(other.length - 1))
  }
}
iter('across1', 2000, across(1))
iter('across100', 200, across(100))

// ---- references: a holder pointed at a target that has 10 or 10 000 referrers, another one retargeted away
if (REFS) {
  const refCase = (name, targetIndex, firstReferrer, freeHolder) => {
    iter(name, 1500,
      () => { holders[freeHolder].soft = people[targetIndex]; holders[firstReferrer].soft = people[2] },
      () => { tx(() => { holders[freeHolder].soft = null; holders[firstReferrer].soft = people[targetIndex] }) })
  }
  refCase('refx10', 0, 0, 10010)
  refCase('refx10000', 1, 10, 10011)
  // only the write of a reference TO the target (no retarget away): the cost of the level must not depend on the referrers.
  // refx10 and refx10000 also retarget a holder away from the target, which copies the referrers of the old target in every
  // build (the build of before included), so their raw figures grow with the referrers whatever the level costs.
  const refTo = (name, targetIndex, freeHolder) => {
    iter(name, 1500,
      () => { holders[freeHolder].soft = people[targetIndex] },
      () => { tx(() => { holders[freeHolder].soft = null }) })
  }
  refTo('refTox10', 0, 10012)
  refTo('refTox10000', 1, 10013)
  // the same write at the root, no nesting at all: tells a cost of the level from a cost of the write itself
  const refToRoot = (name, targetIndex, freeHolder) => {
    SC.push({ name, mode: 'iter', S: 1500, root: () => { holders[freeHolder].soft = people[targetIndex] }, clean: () => { tx(() => { holders[freeHolder].soft = null }) } })
  }
  refToRoot('refToRootx10', 0, 10012)
  refToRoot('refToRootx10000', 1, 10013)
}

// ---- guard of the log
win('alt2x500000', 1e6, alt500kAll, undefined, 3)
win('innerx10000', 20000, () => { tx(inner10k) }, undefined, 20)

// ---- computed values: 100 warm computed values, each over one field; written and read in a nested transaction
let acc = 0
const cc = cells.map((cell) => c.computed(() => cell.v * 2))
for (const x of cc) acc += x.get()
const wr100 = () => { for (let i = 0; i < 100; i++) cells[i].v = ++cnt; let s = 0; for (let i = 0; i < 100; i++) s += cc[i].get(); acc += s }
const wr100R = () => { wr100(); return refuse() }
const computedCases = (suffix) => {
  SC.push({ name: `computed100root${suffix}`, mode: 'win', writes: 100, S: 1000, root: () => { tx(wr100) } })
  SC.push({ name: `computed100keep${suffix}`, mode: 'win', writes: 100, S: 1000, root: () => { tx(() => { tx(wr100) }) } })
  SC.push({ name: `computed100refuse${suffix}`, mode: 'win', writes: 100, S: 1000, root: () => { tx(() => { tx(wr100R) }) }, needs: 'refuse' })
}
computedCases('')
let autorunsOn = false
const startAutoruns = () => { if (autorunsOn) return; autorunsOn = true; for (let i = 0; i < 100; i++) c.autorun(() => { acc += cc[i].get() }) }
computedCases('Ar')

// ---- a proposal of Ravioli: a root, a kept group, 10 acceptors of 5 writes of which 3 refuse
const acceptors = Array.from({ length: 10 }, (_, i) => {
  const refusing = i === 2 || i === 5 || i === 8
  const fn = () => {
    const q = (b + i) & N1
    const n = nodes[q]
    acc += n.d
    n.a = ++cnt; n.b = ++cnt; n.c = ++cnt; n.d = ++cnt; n[pnames[q]] = ++cnt
    if (refusing) return refuse('no')
  }
  return { fn, refusing }
})
const group = () => { for (const { fn, refusing } of acceptors) { if (refusing && !levels) continue; tx(fn) } }
win('proposal10', 50, () => { tx(group) }, undefined, 2000)

// ---- no nesting: a target removed with N `nullify` referrers (setup untimed, the removal alone timed)
const nullifyCase = (name, count, S) => {
  const setup = () => tx((r) => { const t = c.create(Person, { name: 't' }); r.people.push(t); for (let i = 0; i < count; i++) holders[i].soft = t })
  const remove = () => { root.people.pop() }
  const rootRemove = () => { tx(remove) }
  SC.push({ name, mode: 'iter', S, root: rootRemove, pre: setup })
}
nullifyCase('nullifyx1', 1, 2000)
nullifyCase('nullifyx1000', 1000, 100)
nullifyCase('nullifyx10000', 10000, 15)

// ---------------------------------------------------------------------------------------------------------------------
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]
let s = 0
const step = (sc) => {
  b = Math.imul(++s, 40503) & N1
  if (sc.pre) sc.pre()
}
function timeWin(sc, S) {
  const t0 = performance.now()
  for (let i = 0; i < S; i++) { step(sc); tx(sc.root) }
  return ((performance.now() - t0) * 1e6) / S
}
function timeIter(sc, S) {
  let sum = 0
  for (let i = 0; i < S; i++) {
    step(sc)
    const t0 = performance.now()
    tx(sc.root)
    sum += performance.now() - t0
    if (sc.clean) tx(sc.clean)
  }
  return (sum * 1e6) / S
}
function bytesOf(sc, S) {
  const run = () => { for (let i = 0; i < S; i++) { step(sc); tx(sc.root); if (sc.clean) tx(sc.clean) } }
  run(); run()
  const wins = []
  for (let x = 0; x < 5; x++) {
    if (global.gc) global.gc()
    const h0 = process.memoryUsage().heapUsed
    run()
    const h1 = process.memoryUsage().heapUsed
    wins.push((h1 - h0) / S)
  }
  return wins.every((w) => w >= 0) ? Math.round(median(wins) * 10) / 10 : null
}

const out = { build: path.basename(dir), k: K, pass: PASS, set: SET, sub: SUB, node: process.version, ns: {}, lo: {}, hi: {}, bytes: {}, skipped: [] }
const BYTE_CASES = ['flat10', 'keepOwn', 'empty', 'action5', 'action5refuse', 'action5throw', 'push5', 'push5Refuse', 'relabel64']
let sel = SC
if (SET === 'nullify') sel = SC.filter((x) => x.name.startsWith('nullify'))
else if (SET === 'bytes') sel = SC.filter((x) => BYTE_CASES.includes(x.name))
else sel = SC.filter((x) => !x.name.startsWith('nullify'))
if (ONLY) sel = sel.filter((x) => ONLY.includes(x.name))
// Warm-up (Daniel, spec/API.md choice 61 point 7, refx10): every refused case and its kept twin run the same unmeasured iterations
// (WARM windows of S) before any measured window, in this whole-list process: without it the refusal path was cold when its case
// came up and `refx10` read +1.3 us (refused - kept) against +0.2 us alone. Nothing else of the protocol changes; the cases that
// need the autoruns ('Ar') are left to their own warm-up, the autoruns would slow every case measured after them.
const KEPT_TWIN = { throwOwn: 'keepOwn', refuseOwn: 'keepOwn', throwSame: 'keepSame', refuseSame: 'keepSame', action5throw: 'action5', action5refuse: 'action5', emptyRefuse: 'empty', computed100refuse: 'computed100keep' }
const WARM = 2
if (levels && SET !== 'bytes') {
  const names = new Set()
  for (const sc of sel) {
    if (sc.needs !== 'refuse' || sc.name.endsWith('Ar')) continue
    names.add(sc.name)
    names.add(KEPT_TWIN[sc.name] || sc.name.replace(/Refuse$/, ''))
  }
  for (const sc of SC) {
    if (!names.has(sc.name)) continue
    const S = QUICK ? Math.max(2, Math.round(sc.S / 20)) : sc.S
    for (let x = 0; x < WARM; x++) (sc.mode === 'win' ? timeWin : timeIter)(sc, S)
  }
}
for (const sc of sel) {
  if (sc.needs === 'refuse' && !levels) { out.skipped.push(sc.name); continue }
  if (sc.name.endsWith('Ar')) startAutoruns()
  const S = QUICK ? Math.max(2, Math.round(sc.S / 20)) : sc.S
  if (SET === 'bytes') { out.bytes[sc.name] = bytesOf(sc, Math.min(S, 3000)); continue }
  const time = sc.mode === 'win' ? timeWin : timeIter
  for (let x = 0; x < (QUICK ? 1 : 3); x++) time(sc, S)
  if (global.gc) global.gc()
  const wins = []
  for (let x = 0; x < (QUICK ? 2 : 5); x++) wins.push(time(sc, S))
  out.ns[sc.name] = Math.round(median(wins) * 10) / 10
  out.lo[sc.name] = Math.round(Math.min(...wins) * 10) / 10
  out.hi[sc.name] = Math.round(Math.max(...wins) * 10) / 10
}
out.peakHeap = peak
// retained: what the guard cases leave alive inside the level after a forced gc (a log that grows with the writes would show here;
// peakHeap above counts garbage too). Untimed, after the figures.
if (SET === 'nested' && global.gc && (!ONLY || ONLY.includes('alt2x500000') || ONLY.includes('innerx10000'))) {
  out.retained = {}
  const retained = (name, body) => tx(() => tx(() => {
    global.gc()
    const h0 = process.memoryUsage().heapUsed
    body()
    global.gc()
    out.retained[name] = process.memoryUsage().heapUsed - h0
  }))
  b = 5
  retained('alt2x500000', () => { const n = nodes[b]; for (let i = 0; i < 500000; i++) { n.a = ++cnt; n.b = ++cnt } })
  retained('innerx10000', () => { for (let i = 0; i < 10000; i++) tx(two) })
}
out.sink = cnt + box.sink + acc
console.log(JSON.stringify(out))
