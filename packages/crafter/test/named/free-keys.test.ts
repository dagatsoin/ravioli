/**
 * Keys come and go in a free container (spec/API.md section 5, rules RC15 to RC17, RC19, RC27, RC13; choice 68, lot C68b;
 * tests 37 to 42 of its list, in its order). Each case runs at the root, in a nested object and in a row of a list: the
 * object under test is `at(place, root)`, and a second object (`other`) sits beside it in the same entry. Public API only,
 * through `any` (c68-rig.ts). Red today: `createFreeContainer` is not exported.
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say.
 */
import { setFlagsFromString } from 'v8'
import { runInNewContext } from 'vm'
import { getSnapshot, idOf, isAlive, keys } from '../../src'
import { copyOf, expectCode, makeFree, watch } from './c68-rig'

type Place = 'root' | 'nested' | 'row'
const PLACES: Place[] = ['root', 'nested', 'row']

/** The whole entry that holds `obj` at the place, and `other` beside it. */
const wrap = (p: Place, obj: any, other: any = {}): any =>
  p === 'root' ? { ...obj, x: other } : p === 'nested' ? { o: obj, x: other } : { rows: [obj, other] }
/** The object under test, and the other one. */
const at = (p: Place, root: any): any => (p === 'root' ? root : p === 'nested' ? root.o : root.rows.at(0))
const otherAt = (p: Place, root: any): any => (p === 'row' ? root.rows.at(1) : root.x)

/** The keys of the entry that belong to the container's own frame, not to the object under test. */
const frameKeys = (p: Place): string[] => (p === 'root' ? ['x'] : [])

function start(p: Place, obj: any, other: any = {}, options: any = {}): { owner: any; c: any; root: any } {
  const owner = makeFree({ origin: 'o', input: wrap(p, obj, other), ...options })
  return { owner, c: owner.container, root: owner.container.root }
}

describe.each(PLACES)('free keys, at the %s', place => {
  // 37
  it('37. a key appears, disappears and comes back: it reads undefined while absent; its reader runs at each of the three, a reader of another key at none; the same key appearing on another object wakes nobody (RC15)', () => {
    const { owner, c, root } = start(place, { a: 1 })
    const seen: any[] = []
    const onK = watch(c, () => { seen.push(at(place, root).k) })
    const onA = watch(c, () => { void at(place, root).a })
    expect(seen).toEqual([undefined])
    expect(at(place, root).k).toBeUndefined()

    owner.reconcile(wrap(place, { a: 1, k: 'v' }))
    expect(at(place, root).k).toBe('v')
    expect(onK.runs).toBe(2)
    owner.reconcile(wrap(place, { a: 1 }))
    expect(at(place, root).k).toBeUndefined()
    expect(onK.runs).toBe(3)
    owner.reconcile(wrap(place, { a: 1, k: 'w' }))
    expect(at(place, root).k).toBe('w')
    expect(onK.runs).toBe(4)
    expect(seen).toEqual([undefined, 'v', undefined, 'w'])
    expect(onA.runs).toBe(1)

    // the same key on another object
    const n = c.batchId
    owner.reconcile(wrap(place, { a: 1, k: 'w' }, { k: 1 }))
    expect(c.batchId).toBe(n + 1)
    expect(otherAt(place, root).k).toBe(1)
    expect(onK.runs).toBe(4)
    expect(onA.runs).toBe(1)
  })

  // 38
  it('38. keys(obj): the keys kept stay where they are and the new ones go to the end; its reader runs when a key appears or disappears, not at a value; the same keys in another order are no change and no batch (RC15) [Q 6]', () => {
    const { owner, c, root } = start(place, { a: 1, b: 2, c: 3 }, {}, { alwaysEmit: true })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    expect(own()).toEqual(['a', 'b', 'c'])
    const onKeys = watch(c, () => { void keys(at(place, root)) })
    const onValue = watch(c, () => { void at(place, root).a })

    owner.reconcile(wrap(place, { a: 9, b: 2, c: 3 })) // a value only
    expect(onKeys.runs).toBe(1)
    expect(onValue.runs).toBe(2)
    expect(own()).toEqual(['a', 'b', 'c'])

    owner.reconcile(wrap(place, { c: 3, d: 4, a: 9, e: 5 })) // b leaves, d and e arrive
    expect(own()).toEqual(['a', 'c', 'd', 'e'])
    expect(onKeys.runs).toBe(2)
    expect(Object.keys(getSnapshot(at(place, root))).filter(k => !frameKeys(place).includes(k))).toEqual(['a', 'c', 'd', 'e'])

    // the same keys given in another order: no change, no batch, nobody woken
    const n = c.batchId
    const last = c.lastBatch
    owner.reconcile(wrap(place, { e: 5, a: 9, d: 4, c: 3 }))
    expect(c.batchId).toBe(n)
    expect(c.lastBatch).toBe(last)
    expect(onKeys.runs).toBe(2)
    expect(own()).toEqual(['a', 'c', 'd', 'e'])
    // the order did not change in the snapshot either
    expect(Object.keys(getSnapshot(at(place, root))).filter(k => !frameKeys(place).includes(k))).toEqual(['a', 'c', 'd', 'e'])
  })

  // 39
  it('39. null at any key: after a string, after an object, after a list, and back to each; keys(obj) lists a null key and the snapshot holds it; a key given as undefined is absent (RC16) [Q 3]', () => {
    for (const value of ['s', { z: 1 }, [1, 2]]) {
      const { owner, c, root } = start(place, { a: 1, k: value })
      const onK = watch(c, () => { void at(place, root).k })
      const mine = (): any => getSnapshot(at(place, root))
      owner.reconcile(wrap(place, { a: 1, k: null }))
      expect(at(place, root).k).toBeNull()
      expect(keys(at(place, root))).toContain('k')
      expect(mine().k).toBeNull()
      expect('k' in mine()).toBe(true)
      expect(onK.runs).toBe(2)
      // and back to the same kind of value
      owner.reconcile(wrap(place, { a: 1, k: value }))
      expect(mine().k).toEqual(value)
      expect(onK.runs).toBe(3)
      // null again, and then another kind than the first
      owner.reconcile(wrap(place, { a: 1, k: null }))
      owner.reconcile(wrap(place, { a: 1, k: 5 }))
      expect(at(place, root).k).toBe(5)
      // null is a key: given as undefined it is absent
      owner.reconcile(wrap(place, { a: 1, k: undefined }))
      expect(at(place, root).k).toBeUndefined()
      expect(keys(at(place, root))).not.toContain('k')
      expect('k' in mine()).toBe(false)
      // null where nothing was
      owner.reconcile(wrap(place, { a: 1, k: null }))
      expect(keys(at(place, root))).toContain('k')
      expect(at(place, root).k).toBeNull()
    }
  })

  // 40
  it('40. a kind changes: a number then a string, a leaf then an object, an object then a list, a list of numbers then of strings, then of objects, a list emptied then given another kind: what stood there is dead after the commit, the key holds the new value at the same rank, its reader ran once each time and a reader of keys(obj) never (RC17, RC27) [Q 3]', () => {
    // every step is a change of kind (an emptied list that keeps its kind is the next case)
    const sequence: any[] = [1, 'two', { x: 1 }, [1, 2], ['a'], [{ y: 1 }], 5, new Map([['m', 1]]), new Set(['s']), 'end']
    const { owner, c, root } = start(place, { a: 1, k: sequence[0], z: 1 })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    const onK = watch(c, () => { void at(place, root).k })
    const onKeys = watch(c, () => { void keys(at(place, root)) })
    expect(own()).toEqual(['a', 'k', 'z'])
    let previous: any = at(place, root).k
    for (let i = 1; i < sequence.length; i++) {
      const runs = onK.runs
      owner.reconcile(wrap(place, { a: 1, k: sequence[i], z: 1 }))
      const now = at(place, root).k
      expect([i, onK.runs]).toEqual([i, runs + 1])
      expect([i, onKeys.runs]).toEqual([i, 1])
      expect([i, own()]).toEqual([i, ['a', 'k', 'z']]) // the same rank
      if (typeof previous === 'object' && previous !== null) expect([i, isAlive(previous)]).toEqual([i, false])
      expect(now).not.toBe(previous)
      previous = now
    }
    expect(at(place, root).k).toBe('end')
  })

  // 40 (the part of the rule about collections that keep their kind)
  it('40. a collection that never held an item takes the kind of the first one in place, and one that was emptied keeps its kind: the same instance (RC17) [Q 3]', () => {
    const { owner, root } = start(place, { k: [] })
    const list0 = at(place, root).k
    owner.reconcile(wrap(place, { k: ['a'] })) // the first item gives the kind
    expect(at(place, root).k).toBe(list0)
    expect(list0.toArray()).toEqual(['a'])
    owner.reconcile(wrap(place, { k: [] })) // emptied: still strings
    expect(at(place, root).k).toBe(list0)
    owner.reconcile(wrap(place, { k: ['b', 'c'] }))
    expect(at(place, root).k).toBe(list0)
    expect(list0.toArray()).toEqual(['b', 'c'])
    owner.reconcile(wrap(place, { k: [] }))
    owner.reconcile(wrap(place, { k: [1] })) // emptied, then another kind: replaced
    expect(at(place, root).k).not.toBe(list0)
    expect(isAlive(list0)).toBe(false)
    expect(at(place, root).k.toArray()).toEqual([1])
  })

  // 41
  it('41. a key that changes kind keeps the object the entry names elsewhere: { a: { $id: x } } then { a: 5, b: { $id: x } } leaves the same object under b (RC17, RC19)', () => {
    const { owner, root } = start(place, { a: { $id: 'x', v: 1 } })
    const x = at(place, root).a
    expect(idOf(x)).toBe('x')
    owner.reconcile(wrap(place, { a: 5, b: { $id: 'x', v: 1 } }))
    expect(at(place, root).a).toBe(5)
    expect(at(place, root).b).toBe(x)
    expect(isAlive(x)).toBe(true)
    expect(idOf(x)).toBe('x')
    expect(keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))).toEqual(['a', 'b'])
  })

  // 42
  it('42. a refused reconcile gives the keys and the kinds back: an entry that changes a kind, removes a key and then holds a function leaves the object as it was, and the next reconcile is judged against that (RC13)', () => {
    const { owner, c, root } = start(place, { a: 1, b: 's', c: [1], d: { j: 1 } }, {}, { alwaysEmit: true })
    const own = (): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))
    const list0 = at(place, root).c
    const d0 = at(place, root).d
    const before = copyOf(c.getHydration())
    expectCode(() => owner.reconcile(wrap(place, { a: 'now a string', c: { not: 'a list' }, d: [1], e: () => 1 })), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(own()).toEqual(['a', 'b', 'c', 'd'])
    expect(at(place, root).a).toBe(1)
    expect(at(place, root).b).toBe('s')
    expect(at(place, root).c).toBe(list0)
    expect(at(place, root).d).toBe(d0)
    expect(isAlive(list0)).toBe(true)
    expect(isAlive(d0)).toBe(true)
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    // the next reconcile is judged against the kinds that stand: a stays a number, so this is one replace
    owner.reconcile(wrap(place, { a: 2, b: 's', c: [1], d: { j: 1 } }))
    expect(c.batchId).toBe(1)
    const patches: any[] = c.lastBatch.patches
    expect(patches).toHaveLength(1)
    expect(patches[0].op).toBe('replace')
    expect(patches[0].value).toBe(2)
    expect(String(patches[0].path).endsWith('/a')).toBe(true)
    expect(at(place, root).c).toBe(list0)
    expect(at(place, root).d).toBe(d0)
  })
})

// ---- wide objects, the number of keys, names never given before (LY2 to LY4) --------------------------------------------

/** A replica made from the hydration of `owner`, and a function that feeds it the batches the owner builds. */
function followed(owner: any): { rep: any; sync: () => void } {
  const rep = makeFree({ hydration: copyOf(owner.container.getHydration()), origin: 'r' })
  const fed: any[] = []
  owner.container.subscribe((b: any) => { fed.push(copyOf(b)) })
  let n = 0
  return {
    rep,
    sync: () => {
      for (; n < fed.length; n++) rep.applyBatch(copyOf(fed[n]))
    },
  }
}

describe.each(['root', 'nested'] as const)('64. a wide object, at the %s', place => {
  it('64. a wide object, 10 000 keys of leaves, at the root and in a nested object: every key reads back and keys(obj) has them in order; one value changed: one replace, one reader run; the first key removed and a new one given: a remove and an add whose after is the last key, the readers of those two keys and of keys(obj) run and no other; a replica follows; a refused entry gives everything back (RC15, RC13, LY2)', () => {
    const N = 10000
    const mid = 'k' + N / 2
    const last = 'k' + (N - 1)
    const names = (): string[] => Array.from({ length: N }, (_, i) => 'k' + i)
    const wide = (): any => Object.fromEntries(names().map((k, i) => [k, i]))
    const entry = (obj: any): any => (place === 'root' ? obj : { o: obj })
    const prefix = place === 'root' ? '' : '/o'
    // The budgets follow from LY2 to LY4: a wide object holds one layout of its own, in proportion to its keys, and the
    // table holds at most 1 024 layouts of at most 32 keys. So the heap of the whole test stays far under 512 MB (a
    // bounded design needs tens of MB; a layout kept for every prefix of the keys, which is n squared, needs about 3 GB
    // at 10 000 and kills the process). The creation is one synchronous call that cannot be watched from inside, so a
    // pre-flight creates one object of 2 000 keys first (names of its own: a table that outlives the container, which LY1
    // forbids, would otherwise hand the second run the layouts of the first and hide the growth), between two full collections so that the figure is what it
    // retains: n squared retains about 90 MB there, a linear design a few MB; 512 MB at 10 000 keys, scaled down by the
    // square of the ratio (1/5), is 20 MB. Either budget missed, the test fails by assertion with the figures, and the
    // process lives.
    const HEAP_BUDGET_MB = 512
    const TIME_BUDGET_MS = 60000
    const started = Date.now()
    const withinBudget = (what: string): void => {
      const mb = Math.round(process.memoryUsage().heapUsed / 1e6)
      const ms = Date.now() - started
      if (mb > HEAP_BUDGET_MB) throw new Error('layout growth: heap ' + mb + ' MB ' + what + ', budget ' + HEAP_BUDGET_MB + ' MB')
      if (ms > TIME_BUDGET_MS) throw new Error('layout growth: ' + ms + ' ms ' + what + ', budget ' + TIME_BUDGET_MS + ' ms')
    }
    {
      const PROBE = 2000
      const PROBE_BUDGET_MB = 20
      const PROBE_BUDGET_MS = 5000
      setFlagsFromString('--expose_gc')
      const gc: () => void = runInNewContext('gc')
      gc()
      const before = process.memoryUsage().heapUsed
      const t0 = Date.now()
      const probe = makeFree({ origin: 'o', input: entry(Object.fromEntries(Array.from({ length: PROBE }, (_, i) => ['probe' + place + i, i]))), inverse: true })
      const took = Date.now() - t0
      gc()
      const grown = Math.round((process.memoryUsage().heapUsed - before) / 1e6)
      if (grown > PROBE_BUDGET_MB || took > PROBE_BUDGET_MS) {
        throw new Error('layout growth: heap +' + grown + ' MB and ' + took + ' ms creating ' + PROBE + ' keys, budget ' + PROBE_BUDGET_MB + ' MB and ' + PROBE_BUDGET_MS + ' ms (10 000 keys would not fit in ' + HEAP_BUDGET_MB + ' MB)')
      }
      void probe
    }
    const owner = makeFree({ origin: 'o', input: entry(wide()), inverse: true })
    withinBudget('after creating ' + N + ' keys')
    const c = owner.container
    const obj = (): any => (place === 'root' ? c.root : c.root.o)
    const got: any[] = []
    c.subscribe((b: any) => { got.push(copyOf(b)) })
    const { rep, sync } = followed(owner)

    for (let i = 0; i < N; i++) {
      if (obj()['k' + i] !== i) throw new Error('key k' + i + ' does not read back')
      if (i % 500 === 0) withinBudget('after ' + i + ' keys read')
    }
    expect(keys(obj())).toEqual(names())

    const w = {
      first: watch(c, () => { void obj().k0 }),
      second: watch(c, () => { void obj().k1 }),
      middle: watch(c, () => { void obj()[mid] }),
      last: watch(c, () => { void obj()[last] }),
      fresh: watch(c, () => { void obj().knew }),
      list: watch(c, () => { void keys(obj()) }),
    }
    const runs = (): number[] => [w.first.runs, w.second.runs, w.middle.runs, w.last.runs, w.fresh.runs, w.list.runs]
    expect(runs()).toEqual([1, 1, 1, 1, 1, 1])

    // one value changed: one replace, one reader
    owner.reconcile(entry({ ...wide(), [mid]: -1 }))
    expect(got).toHaveLength(1)
    expect(got[0].patches).toEqual([{ op: 'replace', path: prefix + '/' + mid, value: -1 }])
    expect(got[0].inverse).toEqual([{ op: 'replace', path: prefix + '/' + mid, value: N / 2 }])
    expect(runs()).toEqual([1, 1, 2, 1, 1, 1])
    sync()

    // the first key removed, a new one given
    const next: any = wide()
    delete next.k0
    next[mid] = -1
    next.knew = 7
    owner.reconcile(entry(next))
    expect(got).toHaveLength(2)
    expect(got[1].patches.map((x: any) => x.op).sort()).toEqual(['add', 'remove'])
    expect(got[1].patches.find((x: any) => x.op === 'remove').path).toBe(prefix + '/k0')
    const add = got[1].patches.find((x: any) => x.op === 'add')
    expect([add.path, add.value, add.after]).toEqual([prefix + '/knew', 7, last])
    expect(got[1].inverse.map((x: any) => x.op).sort()).toEqual(['add', 'remove'])
    expect(runs()).toEqual([2, 1, 2, 1, 2, 2]) // k0, knew and keys(obj) ran; no other
    expect(keys(obj())).toEqual([...names().slice(1), 'knew'])
    expect(obj().k0).toBeUndefined()
    expect(obj().knew).toBe(7)
    sync()
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))
    expect(keys(place === 'root' ? rep.container.root : rep.container.root.o)).toEqual([...names().slice(1), 'knew'])

    // a refused entry gives everything back
    const before = copyOf(c.getHydration())
    const refused: any = wide()
    delete refused.k1
    refused.other = 1
    refused.bad = () => 1
    expectCode(() => owner.reconcile(entry(refused)), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(keys(obj())).toEqual([...names().slice(1), 'knew'])
    expect(obj().k1).toBe(1)
    expect(c.batchId).toBe(2)
    expect(runs()).toEqual([2, 1, 2, 1, 2, 2])
    // and the next reconcile is judged against what stands
    owner.reconcile(entry({ ...next, k1: 100 }))
    expect(got[got.length - 1].patches).toEqual([{ op: 'replace', path: prefix + '/k1', value: 100 }])
    sync()
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))
  }, 120000)
})

// 65
const SIZES = [8, 31, 32, 33, 64, 65, 200]
const padNames = (n: number): any => Object.fromEntries(Array.from({ length: n }, (_, i) => ['pad' + i, i]))
/** The number of pad keys that bring `initial` to `size` keys at the place (0: no padding). The pad comes first. */
const padCount = (p: Place, size: number, initial: any): number =>
  size === 0 ? 0 : Math.max(0, size - Object.keys(initial).length - (p === 'root' ? 1 : 0))
/** The batches without the name of the key at its left when that key is a pad: the pad is the only thing a small object lacks. */
const normal = (ps: any[]): any[] => ps.map((x: any) => (x.after === undefined ? x : { ...x, after: typeof x.after === 'string' && x.after.startsWith('pad') ? null : x.after }))

/** What the cases 37, 38, 40 and 42 show, collected on an object padded to `size` keys (0: not padded). */
function observed(p: Place, size: number): any {
  const out: any = {}
  const own = (root: any): string[] => keys(at(p, root)).filter((k: string) => !frameKeys(p).includes(k) && !k.startsWith('pad'))
  let pad = 0
  const put = (obj: any, other: any = {}): any => wrap(p, { ...padNames(pad), ...obj }, other)
  const make = (obj: any, other: any = {}): { owner: any; c: any; root: any; batches: any[] } => {
    pad = padCount(p, size, obj)
    const owner = makeFree({ origin: 'o', input: put(obj, other), inverse: true })
    const batches: any[] = []
    owner.container.subscribe((b: any) => { batches.push(copyOf({ patches: normal(b.patches), inverse: normal(b.inverse) })) })
    return { owner, c: owner.container, root: owner.container.root, batches }
  }

  // 37: a key appears, disappears, comes back; the same key on another object
  {
    const { owner, c, root, batches } = make({ a: 1 })
    const seen: any[] = []
    const onK = watch(c, () => { seen.push(at(p, root).k) })
    const onA = watch(c, () => { void at(p, root).a })
    const runs: number[] = []
    for (const k of ['v', undefined, 'w']) {
      owner.reconcile(put({ a: 1, k }))
      runs.push(onK.runs)
    }
    owner.reconcile(put({ a: 1, k: 'w' }, { k: 1 }))
    runs.push(onK.runs, onA.runs)
    out.s37 = { seen, runs, batches: copyOf(batches) }
  }
  // 38: the order of the keys
  {
    const { owner, c, root, batches } = make({ a: 1, b: 2, c: 3 })
    const onKeys = watch(c, () => { void keys(at(p, root)) })
    const onValue = watch(c, () => { void at(p, root).a })
    const log: any[] = []
    for (const o of [{ a: 9, b: 2, c: 3 }, { c: 3, d: 4, a: 9, e: 5 }, { e: 5, a: 9, d: 4, c: 3 }]) {
      owner.reconcile(put(o))
      log.push([own(root), onKeys.runs, onValue.runs, c.batchId])
    }
    out.s38 = { log, batches: copyOf(batches) }
  }
  // 40: a kind changes
  {
    const sequence: any[] = [1, 'two', { x: 1 }, [1, 2], ['a'], [{ y: 1 }], 5, new Map([['m', 1]]), new Set(['s']), 'end']
    const { owner, c, root, batches } = make({ a: 1, k: sequence[0], z: 1 })
    const onK = watch(c, () => { void at(p, root).k })
    const onKeys = watch(c, () => { void keys(at(p, root)) })
    const log: any[] = []
    let previous: any = at(p, root).k
    for (let i = 1; i < sequence.length; i++) {
      owner.reconcile(put({ a: 1, k: sequence[i], z: 1 }))
      const dead = typeof previous === 'object' && previous !== null ? !isAlive(previous) : null
      log.push([onK.runs, onKeys.runs, own(root), dead])
      previous = at(p, root).k
    }
    out.s40 = { log, batches: copyOf(batches) }
  }
  // 42: a refused reconcile
  {
    const { owner, c, root, batches } = make({ a: 1, b: 's', c: [1], d: { j: 1 } })
    const before = copyOf(c.getHydration())
    const list0 = at(p, root).c
    let code = ''
    try {
      owner.reconcile(put({ a: 'now a string', c: { not: 'a list' }, d: [1], e: () => 1 }))
    } catch (e: any) {
      code = e.code
    }
    const same = JSON.stringify(copyOf(c.getHydration())) === JSON.stringify(before)
    owner.reconcile(put({ a: 2, b: 's', c: [1], d: { j: 1 } }))
    out.s42 = { code, same, keptList: at(p, root).c === list0, own: own(root), batches: copyOf(batches) }
  }
  return out
}

describe.each(PLACES)('65. the number of keys, at the %s', place => {
  const small = observed(place, 0)

  it('65. the small object gives what cases 37, 38, 40 and 42 say (the reference of the padded runs)', () => {
    expect(small.s37.seen).toEqual([undefined, 'v', undefined, 'w'])
    expect(small.s37.runs).toEqual([2, 3, 4, 4, 1])
    expect(small.s38.log.map((l: any[]) => l[0])).toEqual([['a', 'b', 'c'], ['a', 'c', 'd', 'e'], ['a', 'c', 'd', 'e']])
    expect(small.s38.log.map((l: any[]) => l[3])).toEqual([1, 2, 2])
    expect(small.s40.log.every((l: any[]) => l[1] === 1)).toBe(true)
    expect(small.s42.code).toBe('INVALID_VALUE')
    expect(small.s42.same).toBe(true)
    expect(small.s42.keptList).toBe(true)
    expect(small.s42.batches).toHaveLength(1)
  })

  it.each(SIZES)('65. the cases of 37, 38, 40 and 42 on an object padded to %i keys are those of a small object: the snapshot of keys, the readers run, the batches and their inverses (LY2)', size => {
    expect(observed(place, size)).toEqual(small)
  })
})

describe.each(PLACES)('65. an object that grows and shrinks, at the %s', place => {
  const names = (n: number): string[] => Array.from({ length: n }, (_, i) => 'g' + i)
  const upTo = (n: number): any => Object.fromEntries(names(n).map((k, i) => [k, i]))
  const own = (root: any): string[] => keys(at(place, root)).filter((k: string) => !frameKeys(place).includes(k))

  it('65. from 1 to 70 keys and back, one key per reconcile: the snapshot, keys(obj), the readers run, the batches and their inverses are those of a small object (LY2)', () => {
    const owner = makeFree({ origin: 'o', input: wrap(place, upTo(1)), inverse: true })
    const c = owner.container
    const root = c.root
    const batches: any[] = []
    c.subscribe((b: any) => { batches.push(copyOf(b)) })
    const { rep, sync } = followed(owner)
    const onFirst = watch(c, () => { void at(place, root).g0 })
    const onKeys = watch(c, () => { void keys(at(place, root)) })
    const path = (k: string): string => (place === 'root' ? '/' + k : place === 'nested' ? '/o/' + k : '/rows/' + idOf(at(place, root)) + '/' + k)
    const lastKeyBefore = (): string => keys(at(place, root)).slice(-1)[0]
    for (let n = 2; n <= 70; n++) {
      const left = lastKeyBefore()
      owner.reconcile(wrap(place, upTo(n)))
      const b = batches[batches.length - 1]
      expect([n, b.patches]).toEqual([n, [{ op: 'add', path: path('g' + (n - 1)), value: n - 1, after: left }]])
      expect([n, b.inverse]).toEqual([n, [{ op: 'remove', path: path('g' + (n - 1)) }]])
      expect([n, own(root)]).toEqual([n, names(n)])
      expect(Object.keys(getSnapshot(at(place, root))).filter(k => !frameKeys(place).includes(k))).toEqual(names(n))
      expect([n, onKeys.runs]).toEqual([n, n])
      sync()
    }
    for (let n = 69; n >= 1; n--) {
      owner.reconcile(wrap(place, upTo(n)))
      const b = batches[batches.length - 1]
      expect([n, b.patches]).toEqual([n, [{ op: 'remove', path: path('g' + n) }]])
      expect([n, b.inverse.map((x: any) => x.op)]).toEqual([n, ['add']])
      expect([n, own(root)]).toEqual([n, names(n)])
      sync()
    }
    expect(onFirst.runs).toBe(1)
    expect(onKeys.runs).toBe(1 + 69 + 69)
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))
  })

  it('65. both ways in one reconcile, in a refused one, and on a replica by its patches (LY2)', () => {
    const owner = makeFree({ origin: 'o', input: wrap(place, upTo(1)), inverse: true })
    const c = owner.container
    const root = c.root
    const batches: any[] = []
    c.subscribe((b: any) => { batches.push(copyOf(b)) })
    const { rep, sync } = followed(owner)
    const onFirst = watch(c, () => { void at(place, root).g0 })
    const onKeys = watch(c, () => { void keys(at(place, root)) })

    owner.reconcile(wrap(place, upTo(70)))
    expect(own(root)).toEqual(names(70))
    expect(batches[0].patches.map((x: any) => x.op)).toEqual(Array(69).fill('add'))
    expect(batches[0].inverse.map((x: any) => x.op)).toEqual(Array(69).fill('remove'))
    expect(onKeys.runs).toBe(2)
    sync()
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))

    // a refused one, at 70 keys: nothing moves, and the next is judged against what stands
    const before = copyOf(c.getHydration())
    expectCode(() => owner.reconcile(wrap(place, { ...upTo(1), bad: () => 1 })), 'INVALID_VALUE')
    expectCode(() => owner.reconcile(wrap(place, { ...upTo(100), bad: () => 1 })), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(own(root)).toEqual(names(70))
    expect(c.batchId).toBe(1)
    expect(onKeys.runs).toBe(2)

    owner.reconcile(wrap(place, upTo(1)))
    expect(own(root)).toEqual(names(1))
    expect(batches[1].patches.map((x: any) => x.op)).toEqual(Array(69).fill('remove'))
    expect(batches[1].inverse.map((x: any) => x.op)).toEqual(Array(69).fill('add'))
    expect(onKeys.runs).toBe(3)
    expect(onFirst.runs).toBe(1)
    sync()
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))
    expect(keys(at(place, rep.container.root)).filter((k: string) => !frameKeys(place).includes(k))).toEqual(names(1))
  })
})

// 66
describe('66. names never given before', () => {
  it('66. names never given before, 5 000 reconciles: at each, one row loses a key and gains one of a new name, another row gains a key of a new name that it loses at the next, and the first key of a record of 100 keys leaves while a new one arrives: after each the snapshot is the entry, and at the end the hydration of a replica fed by the batches is equal as JSON (LY4)', () => {
    const rows: any[] = Array.from({ length: 20 }, (_, i) => ({ $id: 'r' + i, base: i }))
    const extra: Array<string | undefined> = rows.map(() => undefined)
    const record: any = Object.fromEntries(Array.from({ length: 100 }, (_, i) => ['w' + i, i]))
    const entry = (): any => copyOf({ rows, record })
    const snapshotOf = (): any => ({ rows: rows.map(({ $id, ...rest }: any) => rest), record })
    const owner = makeFree({ origin: 'o', input: entry(), inverse: true })
    const c = owner.container
    const { rep, sync } = followed(owner)
    let counter = 0
    let temp: { row: number; name: string } | undefined
    for (let step = 1; step <= 5000; step++) {
      // one row loses a key and gains one of a new name
      const a = (step * 3) % 20
      if (extra[a] !== undefined) delete rows[a][extra[a] as string]
      extra[a] = 'n' + counter++
      rows[a][extra[a] as string] = step
      // another row gains a key of a new name, which it loses at the next reconcile
      if (temp !== undefined) {
        delete rows[temp.row][temp.name]
        temp = undefined
      } else {
        temp = { row: (step + 7) % 20, name: 't' + counter++ }
        rows[temp.row][temp.name] = step
      }
      // the first key of the record leaves while a new one arrives
      delete record[Object.keys(record)[0]]
      record['w' + (100 + step)] = step
      owner.reconcile(entry())
      if (JSON.stringify(c.getSnapshot()) !== JSON.stringify(snapshotOf())) expect([step, c.getSnapshot()]).toEqual([step, snapshotOf()])
      sync()
    }
    expect(c.getSnapshot()).toEqual(snapshotOf())
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(c.getHydration()))
  }, 120000)
})
