// Throwaway micro-bench of the representation study: candidate (e), representation by reconciliation, on a
// representation whose shape is NOT the shape of the model. Not product code. Same protocol as bench.js.
//
//   node --expose-gc bench-rec.js --variant <name> --n <items> [--json file] [--cases a,b]
//
// Model: a list of n items { title, qty, price, done, cat (one of 20), note } and a root counter.
// Representation (it groups, filters, sorts and aggregates):
//   groups : the 20 categories, larger total first; each { name, count, total, top: its 3 largest items { label, total } }
//   open   : the items not done (two thirds of them), larger total first, ties by id; each { label, total }
//   sum, remaining
//
// Variants:
//   none        model step only
//   rec         (e) ONE function returns the whole representation as plain data (with ids); it is assigned to a
//               second Crafter container, which reconciles it by id (choice 55): only what differs is written
//   fnonly      the same function, no reconciliation: its result replaces the previous one and a version number is
//               bumped, so every reader runs again (the floor of any full recomputation)
//   computeds   a hand-written tree of Crafter computed values for the same representation
//   mobx        the same tree with MobX computed values, on a MobX model
//   mobx19      Ravioli 1.9: MobX model, `derivate(representation, fn(model))` (arrays matched by index)
//
// Readers, the same in every variant: one per group position (20), one per position of the first 50 of `open`, one
// for the two aggregates. `wakes` is the number of reader runs per step.
const path = require('path')
const fs = require('fs')
const os = require('os')

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k)
  return i < 0 ? d : process.argv[i + 1]
}
const VARIANT = arg('variant', 'rec')
const N = Number(arg('n', '2000'))
const OUT = arg('json', '')
const WINDOW_US = Number(arg('window', '50000'))
const ONLY = arg('cases', '')
const COMPARE = arg('compare', 'default') // default | reference | content: the option of the computed values of the tree
const G = 20
const VISIBLE = 50
const FEW = 10

const gc = () => {
  if (global.gc) {
    global.gc()
    global.gc()
  }
}
const heap = () => {
  gc()
  return process.memoryUsage().heapUsed
}
const now = () => Number(process.hrtime.bigint()) / 1e3
const spin = () => {
  let best = Infinity
  for (let k = 0; k < 3; k++) {
    const a = Number(process.hrtime.bigint())
    let x = 0
    for (let i = 0; i < 2e7; i++) x = (x + i * 7) % 1000003
    best = Math.min(best, (Number(process.hrtime.bigint()) - a) / 1e6 + (x & 0))
  }
  return best
}
const spinStart = spin()
const loadStart = os.loadavg()[0]

const itemInput = (i) => ({ title: 'item ' + i, qty: (i % 9) + 1, price: (i % 13) + 1, done: i % 3 === 0, cat: i % G, note: '' })
const pick = (s) => (s * 7919) % N
let sink = 0
let wakes = 0
let recomputes = 0 // runs of a computed function (any computed of the tree)
const acc = { fn: 0, rec: 0 }

/** Larger total first, ties by id: a total order. */
const before = (ta, ida, tb, idb) => ta > tb || (ta === tb && ida < idb)

/**
 * The representation as ONE function of the model: plain data, with the ids of its elements.
 * `items` is any iterable of items, `getId` gives the id of one.
 */
function represent(items, getId) {
  const groups = []
  const tops = []
  for (let g = 0; g < G; g++) {
    groups.push({ $id: 'g' + g, name: 'cat ' + g, count: 0, total: 0, top: null })
    tops.push([])
  }
  const open = []
  let sum = 0
  let remaining = 0
  for (const it of items) {
    const id = getId(it)
    const total = it.qty * it.price
    const label = it.title.toUpperCase()
    const g = groups[it.cat]
    g.count++
    g.total += total
    // the three largest of the group, kept in order
    const top = tops[it.cat]
    let at = top.length
    while (at > 0 && before(total, id, top[at - 1].total, top[at - 1].id)) at--
    if (at < 3) {
      top.splice(at, 0, { id, label, total })
      if (top.length > 3) top.pop()
    }
    sum += total
    if (!it.done) {
      remaining++
      open.push({ $id: 'o~' + id, label, total })
    }
  }
  for (let g = 0; g < G; g++) groups[g].top = tops[g].map((t) => ({ $id: 't~' + t.id, label: t.label, total: t.total }))
  groups.sort((a, b) => b.total - a.total || (a.$id < b.$id ? -1 : 1))
  open.sort((a, b) => b.total - a.total || (a.$id < b.$id ? -1 : 1))
  return { groups, open, sum, remaining }
}

/** A hand-written tree of computed values for the same representation; `mk` makes one computed value. */
function computedTree(mk, itemsOf, getId) {
  const totals = new WeakMap()
  const labels = new WeakMap()
  const totalOf = (it) => {
    let x = totals.get(it)
    if (!x) totals.set(it, (x = mk(() => it.qty * it.price)))
    return x
  }
  const labelOf = (it) => {
    let x = labels.get(it)
    if (!x) labels.set(it, (x = mk(() => it.title.toUpperCase())))
    return x
  }
  const byCat = mk(() => {
    const b = []
    for (let g = 0; g < G; g++) b.push([])
    for (const it of itemsOf()) b[it.cat].push(it)
    return b
  })
  const groups = []
  for (let g = 0; g < G; g++) {
    groups.push({
      name: 'cat ' + g,
      count: mk(() => byCat.get()[g].length),
      total: mk(() => {
        let s = 0
        for (const it of byCat.get()[g]) s += totalOf(it).get()
        return s
      }),
      top: mk(() => {
        const top = []
        for (const it of byCat.get()[g]) {
          const total = totalOf(it).get()
          const id = getId(it)
          let at = top.length
          while (at > 0 && before(total, id, top[at - 1].total, top[at - 1].id)) at--
          if (at < 3) {
            top.splice(at, 0, { it, id, total })
            if (top.length > 3) top.pop()
          }
        }
        return top
      }),
    })
  }
  const order = mk(() => {
    const t = groups.map((g, i) => ({ i, total: g.total.get() }))
    t.sort((a, b) => b.total - a.total || (('g' + a.i) < ('g' + b.i) ? -1 : 1))
    return t.map((x) => x.i)
  })
  const open = mk(() => {
    const o = []
    for (const it of itemsOf()) if (!it.done) o.push({ it, id: 'o~' + getId(it), total: totalOf(it).get() })
    o.sort((a, b) => b.total - a.total || (a.id < b.id ? -1 : 1))
    return o
  })
  const sum = mk(() => {
    let s = 0
    for (const g of groups) s += g.total.get()
    return s
  })
  const remaining = mk(() => {
    let k = 0
    for (const it of itemsOf()) if (!it.done) k++
    return k
  })
  return { groups, order, open, sum, remaining, labelOf }
}
const treeReaders = (autorun, tree) => {
  for (let k = 0; k < G; k++) {
    autorun(() => {
      wakes++
      const g = tree.groups[tree.order.get()[k]]
      sink += g.count.get() + g.total.get()
      const t = g.top.get()[0]
      if (t) sink += tree.labelOf(t.it).get().length
    })
  }
  for (let k = 0; k < VISIBLE; k++) {
    autorun(() => {
      wakes++
      const r = tree.open.get()[k]
      if (r) sink += tree.labelOf(r.it).get().length + r.total
    })
  }
  autorun(() => {
    wakes++
    sink += tree.sum.get() + tree.remaining.get()
  })
}
const treeCheck = (tree, want) => {
  const o = tree.open.get()
  if (o.length !== want.open.length) return false
  for (let i = 0; i < o.length; i++) if (o[i].id !== want.open[i].$id || o[i].total !== want.open[i].total) return false
  const ord = tree.order.get()
  for (let k = 0; k < G; k++) {
    const g = tree.groups[ord[k]]
    const w = want.groups[k]
    if (g.name !== w.name || g.count.get() !== w.count || g.total.get() !== w.total) return false
    const top = g.top.get()
    if (top.length !== w.top.length) return false
    for (let j = 0; j < top.length; j++) if ('t~' + top[j].id !== w.top[j].$id) return false
  }
  return tree.sum.get() === want.sum && tree.remaining.get() === want.remaining
}
/** Readers of a representation held as a plain tree (`get()` gives its root; `at(list, k)` reads a position). */
const plainReaders = (autorun, get, at) => {
  for (let k = 0; k < G; k++) {
    autorun(() => {
      wakes++
      const g = at(get().groups, k)
      if (g) {
        sink += g.count + g.total
        const t = at(g.top, 0)
        if (t) sink += t.label.length
      }
    })
  }
  for (let k = 0; k < VISIBLE; k++) {
    autorun(() => {
      wakes++
      const r = at(get().open, k)
      if (r) sink += r.label.length + r.total
    })
  }
  autorun(() => {
    wakes++
    const r = get()
    sink += r.sum + r.remaining
  })
}

function crafterWorld(kind) {
  const C = require(path.resolve(arg('crafter', path.join(__dirname, 'build-crafter'))))
  const { createContainer, model, list, num, str, bool, idOf } = C
  let c, root, items
  const makeModel = () => {
    const Item = model('Item', { title: str, qty: num, price: num, done: bool, cat: num, note: str })
    const Root = model('Root', { counter: num, items: list(Item) })
    c = createContainer(Root, { input: { counter: 0, items: Array.from({ length: N }, (_, i) => itemInput(i)) }, alwaysEmit: true })
    root = c.root
    items = root.items.toArray()
  }
  const steps = {
    noop: () => c.transaction((r) => { r.counter = r.counter }),
    note: (s) => c.transaction(() => { items[pick(s)].note = 'n' + s }),
    one: (s) => c.transaction(() => { items[pick(s)].qty = (s % 97) + 10 }),
    toggle: (s) => c.transaction(() => {
      const it = items[pick(s)]
      it.done = !it.done
    }),
    few: (s) => c.transaction(() => {
      const v = (s % 97) + 10
      const base = pick(s)
      for (let j = 0; j < FEW; j++) items[(base + j * 101) % N].qty = v
    }),
    all: (s) => c.transaction(() => {
      const v = (s % 97) + 10
      for (let i = 0; i < N; i++) items[i].qty = v
    }),
  }
  const full = () => represent(root.items, idOf)
  let seen = 0

  if (kind === 'none') return { makeModel, build: () => {}, readers: () => {}, steps, sync: () => {}, check: () => true }

  if (kind === 'rec') {
    let repr, rr
    const write = () => {
      const t0 = now()
      const out = full()
      const t1 = now()
      repr.transaction((r) => {
        r.step = seen
        r.groups = out.groups
        r.open = out.open
        r.sum = out.sum
        r.remaining = out.remaining
      })
      acc.fn += t1 - t0
      acc.rec += now() - t1
    }
    return {
      makeModel,
      build: () => {
        const Top = model('Top', { label: str, total: num })
        const Group = model('Group', { name: str, count: num, total: num, top: list(Top) })
        const Open = model('Open', { label: str, total: num })
        const Repr = model('Repr', { step: num, groups: list(Group), open: list(Open), sum: num, remaining: num })
        repr = createContainer(Repr, { origin: 'r', input: { step: 0, groups: [], open: [], sum: 0, remaining: 0 } })
        rr = repr.root
        seen = c.batchId
        write()
      },
      readers: () => plainReaders((fn) => repr.autorun(fn), () => rr, (l, k) => l.at(k)),
      steps,
      sync: () => {
        if (c.batchId === seen) return
        seen = c.batchId
        write()
      },
      check: () => {
        const want = full()
        const gs = rr.groups.toArray()
        const op = rr.open.toArray()
        if (gs.length !== G || op.length !== want.open.length) return false
        for (let k = 0; k < G; k++) {
          const g = gs[k]
          const w = want.groups[k]
          if (idOf(g) !== w.$id || g.name !== w.name || g.count !== w.count || g.total !== w.total) return false
          const top = g.top.toArray()
          if (top.length !== w.top.length) return false
          for (let j = 0; j < top.length; j++) if (idOf(top[j]) !== w.top[j].$id || top[j].total !== w.top[j].total) return false
        }
        for (let i = 0; i < op.length; i++) {
          if (idOf(op[i]) !== want.open[i].$id || op[i].total !== want.open[i].total || op[i].label !== want.open[i].label) return false
        }
        return rr.sum === want.sum && rr.remaining === want.remaining
      },
    }
  }

  if (kind === 'fnonly') {
    let ver, cur
    const write = () => {
      const t0 = now()
      cur = full()
      const t1 = now()
      ver.transaction((r) => { r.version = r.version + 1 })
      acc.fn += t1 - t0
      acc.rec += now() - t1
    }
    return {
      makeModel,
      build: () => {
        const V = model('V', { version: num })
        ver = createContainer(V, { origin: 'v', input: { version: 0 } })
        seen = c.batchId
        write()
      },
      readers: () => plainReaders((fn) => ver.autorun(fn), () => (ver.root.version, cur), (l, k) => l[k]),
      steps,
      sync: () => {
        if (c.batchId === seen) return
        seen = c.batchId
        write()
      },
      check: () => {
        const want = full()
        return cur.sum === want.sum && cur.open.length === want.open.length
      },
    }
  }

  if (kind === 'computeds') {
    let tree
    return {
      makeModel,
      build: () => {
        tree = computedTree((fn0) => { const fn = () => { recomputes++; return fn0() }; return COMPARE === 'default' ? c.computed(fn) : c.computed(fn, { compare: COMPARE }) },() => root.items, idOf)
        // everything is read once, as the readers of a whole view would
        for (const r of tree.open.get()) sink += r.total
        for (const g of tree.groups) sink += g.count.get() + g.total.get() + g.top.get().length
        sink += tree.order.get().length + tree.sum.get() + tree.remaining.get()
      },
      readers: () => treeReaders((fn) => c.autorun(fn), tree),
      steps,
      sync: () => {},
      check: () => treeCheck(tree, full()),
    }
  }
  throw new Error('unknown variant ' + kind)
}

function mobxWorld(kind) {
  const mobx = require(arg('mobx', 'mobx'))
  const { observable, runInAction, autorun, computed } = mobx
  let state
  const makeModel = () => {
    state = observable({ counter: 0, items: Array.from({ length: N }, (_, i) => Object.assign({ id: 'm' + i }, itemInput(i))) })
  }
  const steps = {
    noop: () => runInAction(() => { state.counter = state.counter }),
    note: (s) => runInAction(() => { state.items[pick(s)].note = 'n' + s }),
    one: (s) => runInAction(() => { state.items[pick(s)].qty = (s % 97) + 10 }),
    toggle: (s) => runInAction(() => {
      const it = state.items[pick(s)]
      it.done = !it.done
    }),
    few: (s) => runInAction(() => {
      const v = (s % 97) + 10
      const base = pick(s)
      for (let j = 0; j < FEW; j++) state.items[(base + j * 101) % N].qty = v
    }),
    all: (s) => runInAction(() => {
      const v = (s % 97) + 10
      for (let i = 0; i < N; i++) state.items[i].qty = v
    }),
  }
  const getId = (it) => it.id
  const full = () => represent(state.items, getId)

  if (kind === 'mobx') {
    let tree
    return {
      makeModel,
      build: () => {
        tree = computedTree((fn0) => computed(() => { recomputes++; return fn0() }),() => state.items, getId)
      },
      readers: () => treeReaders(autorun, tree),
      steps,
      sync: () => {},
      check: () => treeCheck(tree, full()),
    }
  }
  if (kind === 'mobx19') {
    const { derivate } = require(path.resolve(__dirname, 'build-r19/derivate'))
    let repr
    return {
      makeModel,
      build: () => { repr = observable(full()) },
      readers: () => plainReaders(autorun, () => repr, (l, k) => l[k]),
      steps,
      sync: (name) => {
        if (name === 'noop') return
        const t0 = now()
        const out = full()
        const t1 = now()
        derivate(repr, out)
        acc.fn += t1 - t0
        acc.rec += now() - t1
      },
      check: () => {
        const want = full()
        if (repr.open.length !== want.open.length) return false
        for (let i = 0; i < want.open.length; i++) if (repr.open[i].$id !== want.open[i].$id || repr.open[i].total !== want.open[i].total) return false
        return repr.sum === want.sum && repr.remaining === want.remaining
      },
    }
  }
  throw new Error('unknown variant ' + kind)
}

function measure(op) {
  let s = 0
  let t = now()
  op(s++)
  op(s++)
  let est = (now() - t) / 2
  const warm = (calls, budgetUs) => {
    const end = now() + budgetUs
    let k = 0
    while (k < calls && now() < end) {
      op(s++)
      op(s++)
      k += 2
    }
  }
  const probe = (calls) => {
    const a = now()
    for (let i = 0; i < calls; i++) op(s++)
    return (now() - a) / calls
  }
  if (est < 5000) {
    warm(2000, 300000)
    est = probe(200)
    if (est < 100) {
      warm(20000, 2000000)
      est = probe(1000)
    }
  }
  // a case slower than 0.1 s per step is measured on windows of two steps, slower than 1 s on windows of one step
  // (added after the first pass of the run: the computed tree at 50 000 items takes about 3 s per step)
  let iters = Math.max(est > 1000000 ? 1 : est > 100000 ? 2 : 4, Math.min(20000, Math.floor(WINDOW_US / Math.max(est, 0.05))))
  if (iters % 2 && iters > 1) iters++
  for (let i = 0; i < iters; i++) op(s++)
  // what the five windows add up: the time in the function, in the write of the second graph, and the reader runs
  acc.fn = 0
  acc.rec = 0
  wakes = 0
  recomputes = 0
  const wins = []
  for (let w = 0; w < 5; w++) {
    const a = now()
    for (let i = 0; i < iters; i++) op(s++)
    wins.push((now() - a) / iters)
  }
  const calls = 5 * iters
  wins.sort((x, y) => x - y)
  return { us: wins[2], min: wins[0], max: wins[4], iters, fnUs: acc.fn / calls, recUs: acc.rec / calls, wakes: wakes / calls, recomputes: recomputes / calls }
}

const isMobx = VARIANT === 'mobx' || VARIANT === 'mobx19'
const w = isMobx ? mobxWorld(VARIANT) : crafterWorld(VARIANT)
const h0 = heap()
w.makeModel()
const hModel = heap()
const t0 = now()
w.build()
const buildMs = (now() - t0) / 1e3
const hRepr = heap()
w.readers()

const CASES = ONLY ? ONLY.split(',') : ['noop', 'note', 'one', 'toggle', 'few', 'all']
const cases = {}
for (const name of CASES) {
  const step = w.steps[name]
  const sync = w.sync
  gc()
  cases[name] = measure((s) => {
    step(s)
    sync(name)
  })
}
const ok = w.check()
const result = {
  variant: VARIANT,
  n: N,
  node: process.version,
  buildMs,
  modelBytesPerElement: (hModel - h0) / N,
  reprBytesPerElement: (hRepr - hModel) / N,
  cases,
  ok,
  sink: sink % 7,
  spinStart,
  spinEnd: spin(),
  loadStart,
  loadEnd: os.loadavg()[0],
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result))
else console.log(JSON.stringify(result, null, 1))
if (!ok) {
  console.error(`CHECK FAILED: ${VARIANT} n=${N}`)
  process.exit(2)
}
