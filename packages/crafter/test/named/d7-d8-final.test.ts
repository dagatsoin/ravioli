/**
 * The four final decisions of Daniel, 2026-12-20, D7 and D8 (spec/API.md choice 60; section 5, "A list of
 * primitives", "Values the model refuses", "Date"). Public API only.
 *
 *  1. A plain array without ids given to a list of scalars is matched with the cells in place by value, with a Myers
 *     diff: kept cells keep their ids and have no patch, a changed or moved scalar is a removal and an insertion,
 *     duplicates match in order, the cost follows the number of differences. Plain objects without `$id` stay by
 *     position. RED today (the core reads the array by position: `replace` in place).
 *  2. `-0` is stored as `0`: no difference in the model, the patches, the snapshot and the comparisons. RED today.
 *     (The content comparison of computed values is tested in `computed-content.test.ts`, test changed; the number
 *     map keys are already tested in `map-number-keys.test.ts`; the text of a `custom` state is JSON, which already
 *     writes `-0` as `0`.)
 *  3. A date has no time zone. GREEN today (the code already follows the documentation, `b786b18`). The check runs
 *     in two child processes with `TZ` set before the process starts (see the comment of the test).
 *  4. `new CrafterDate()` is an empty date and nothing in Crafter reads the clock. GREEN today (`0cb3535`).
 */
import { spawnSync } from 'child_process'
import * as path from 'path'
import * as crafter from '../../src'
import {
  CrafterDate, createContainer, date, frozen, list, map, model, nullable, num, set, str,
} from '../../src'
import { newStats, runCase } from '../replay/tools/exec'
import { genCase } from '../replay/tools/ops'
import { boardRig, byPath, copyOf, expectBatchReplays, feed, idsOf, replicaOf, rigOf, todo, wireOf } from './fixtures'

// ---- 1. a list of scalars given an array: Myers ---------------------------------------------------------------------

const Nums = model('Nums', { xs: list(num), tags: list(str) })
const numsRig = (xs: number[]): any => rigOf(Nums, { xs, tags: [] }, { inverse: true })
const cellIds = (c: any): string[] => c.getHydration().state.xs.$list.map((x: any) => x.$id)
const valuesOf = (c: any): number[] => c.getHydration().state.xs.$list.map((x: any) => x.value)

describe('D7 final: a plain array given to a list of scalars is matched by value, with a Myers diff', () => {
  it('[1,2,3] given [0,1,2,3] is one insertion at the head: the three other cells keep their ids, no patch for them', () => {
    const { c, root, batches } = numsRig([1, 2, 3])
    const ids = cellIds(c)
    c.transaction(() => { root.xs = [0, 1, 2, 3] })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'add', path: '/xs/o:1:0', value: 0, after: null }])
    expect(cellIds(c)).toEqual(['o:1:0', ...ids])
    expect(valuesOf(c)).toEqual([0, 1, 2, 3])
  })

  it('a removal in the middle is one remove; the other cells keep their ids', () => {
    const { c, root, batches } = numsRig([1, 2, 3])
    const [a, b, d] = cellIds(c)
    c.transaction(() => { root.xs = [1, 3] })
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/xs/${b}` }])
    expect(cellIds(c)).toEqual([a, d])
  })

  it('several insertions: new cells take their ids in the order of the new array, left to right', () => {
    const { c, root, batches } = numsRig([3])
    const [three] = cellIds(c)
    c.transaction(() => { root.xs = [1, 2, 3, 4] })
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'add', path: '/xs/o:1:0', value: 1, after: null },
      { op: 'add', path: '/xs/o:1:1', value: 2, after: 'o:1:0' },
      { op: 'add', path: '/xs/o:1:2', value: 4, after: three },
    ]))
    expect(cellIds(c)).toEqual(['o:1:0', 'o:1:1', three, 'o:1:2'])
  })

  it('a changed value is a removal and an insertion (a new cell, another id), never a replace', () => {
    const { c, root, batches } = numsRig([1, 2, 3])
    const [a, b, d] = cellIds(c)
    c.transaction(() => { root.xs = [1, 9, 3] })
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'remove', path: `/xs/${b}` },
      { op: 'add', path: '/xs/o:1:0', value: 9, after: a },
    ]))
    expect(batches[0].patches.some((p: any) => p.op === 'replace')).toBe(false)
    expect(cellIds(c)).toEqual([a, 'o:1:0', d])
  })

  it('a move of a scalar is a removal and an insertion (Myers knows no move): [1,2,3] given [2,3,1]', () => {
    const { c, root, batches } = numsRig([1, 2, 3])
    const [one, two, three] = cellIds(c)
    c.transaction(() => { root.xs = [2, 3, 1] })
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'remove', path: `/xs/${one}` },
      { op: 'add', path: '/xs/o:1:0', value: 1, after: three },
    ]))
    expect(batches[0].patches.some((p: any) => p.op === 'move' || p.op === 'reorder')).toBe(false)
    expect(cellIds(c)).toEqual([two, three, 'o:1:0'])
  })

  it('duplicates are matched in order, the earliest first: [x,x] given [x] removes the second cell; [x] given [x,x] adds after the first', () => {
    const { c, root, batches } = numsRig([7, 7])
    const [first, second] = cellIds(c)
    c.transaction(() => { root.xs = [7] })
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/xs/${second}` }])
    expect(cellIds(c)).toEqual([first])
    c.transaction(() => { root.xs = [7, 7] })
    expect(batches[1].patches).toEqual([{ op: 'add', path: '/xs/o:2:0', value: 7, after: first }])
    expect(cellIds(c)).toEqual([first, 'o:2:0'])
  })

  it('duplicates around a different value: [1,2,1] given [1,1] removes only the cell of 2', () => {
    const { c, root, batches } = numsRig([1, 2, 1])
    const [a, b, d] = cellIds(c)
    c.transaction(() => { root.xs = [1, 1] })
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/xs/${b}` }])
    expect(cellIds(c)).toEqual([a, d])
  })

  it('the same array is an empty step, and so is the same array with -0 for 0; an empty array removes every cell', () => {
    const { c, root, batches } = numsRig([0, 1, 2])
    const ids = cellIds(c)
    c.transaction(() => { root.xs = [0, 1, 2] })
    c.transaction(() => { root.xs = [-0, 1, 2] })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.xs = [] })
    expect(byPath(batches[0].patches)).toEqual(byPath(ids.map(id => ({ op: 'remove', path: `/xs/${id}` }))))
  })

  it('a list of strings reads the same: [a,b] given [b,c] removes the cell of a and adds c after b', () => {
    const { c, root, batches } = rigOf(Nums, { xs: [], tags: ['a', 'b'] }, { inverse: true }) as any
    const [ia, ib] = c.getHydration().state.tags.$list.map((x: any) => x.$id)
    c.transaction(() => { root.tags = ['b', 'c'] })
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'remove', path: `/tags/${ia}` },
      { op: 'add', path: '/tags/o:1:0', value: 'c', after: ib },
    ]))
  })

  it('the batch replays on a replica, the inverse undoes it, ids included', () => {
    const { c, root, batches } = numsRig([1, 2, 3, 4])
    const replica = replicaOf(Nums, c)
    const before = wireOf(c)
    c.transaction(() => { root.xs = [0, 2, 3, 5, 4] })
    const after = wireOf(c)
    expectBatchReplays(before, after, copyOf(batches[0].patches))
    expectBatchReplays(after, before, copyOf(batches[0].inverse))
    feed(replica, batches[0])
    expect(wireOf(replica)).toEqual(after)
    expect(replica.root.xs.toArray()).toEqual([0, 2, 3, 5, 4])
  })

  it('the cost follows the number of differences: one insertion in the middle of 20000 distinct cells is one patch, and quick', () => {
    const n = 20000
    const old = Array.from({ length: n }, (_, i) => i)
    const { c, root, batches } = numsRig(old)
    const next = old.slice()
    next.splice(n / 2, 0, -1)
    const t0 = Date.now()
    c.transaction(() => { root.xs = next })
    const elapsed = Date.now() - t0
    expect(batches[0].patches).toHaveLength(1)
    expect(batches[0].patches[0]).toMatchObject({ op: 'add', value: -1 })
    expect(root.xs.length).toBe(n + 1)
    // a quadratic reading (n x m comparisons, or one replace per shifted cell) is far beyond this
    expect(elapsed).toBeLessThan(3000)
  })

  it('plain objects without $id stay matched by position: the nodes keep their ids and take the content', () => {
    const { c, root } = boardRig({ inverse: true })
    const [a, b, d] = idsOf(root.todos)
    c.transaction(() => { root.todos = [todo('t1'), todo('t2')] })
    expect(idsOf(root.todos)).toEqual([a, b])
    expect(root.todos.at(0).title).toBe('t1')
    expect(root.todos.at(1).title).toBe('t2')
    expect(c.getHydration().state.todos.$list.map((x: any) => x.$id)).not.toContain(d)
  })
})

// ---- 2. -0 is stored as 0 -----------------------------------------------------------------------------------------------

const Inner = model('Inner', { n: num })
const Z = model('Z', {
  n: num,
  xs: list(num),
  m: map(num),
  s: set(num),
  inner: Inner,
  cfg: frozen({ a: 1 } as { a: number }),
  cfgC: frozen({ a: 1 } as { a: number }, { compare: 'content' }),
  maybe: nullable(num),
})
const zInput = (extra: any = {}): any => ({ n: 0, xs: [0, 5], m: { k: 0 }, s: [0, 5], inner: { n: 0 }, ...extra })
const zRig = (extra: any = {}): any => rigOf(Z, zInput(extra), { inverse: true })
const isZero = (x: unknown): boolean => Object.is(x, 0)

describe('D8 final: -0 is stored as 0', () => {
  it('an Input holding -0 is read back as 0: a field, an item, a map value, a set member, a nested field', () => {
    const { root } = rigOf(Z, { n: -0, xs: [-0, 1], m: { k: -0 }, s: [-0], inner: { n: -0 } })
    expect(isZero(root.n)).toBe(true)
    expect(isZero(root.xs.at(0))).toBe(true)
    expect(isZero(root.m.get('k'))).toBe(true)
    expect(isZero(Array.from(root.s.values())[0])).toBe(true)
    expect(isZero(root.inner.n)).toBe(true)
  })

  it('the snapshot and the hydration never hold -0', () => {
    const { c } = rigOf(Z, { n: -0, xs: [-0], m: { k: -0 }, s: [-0], inner: { n: -0 } })
    const snap = c.getSnapshot()
    expect(snap.n).toEqual(0)
    expect(snap.xs).toEqual([0])
    expect(snap.m).toEqual({ k: 0 })
    expect(snap.inner).toEqual({ n: 0 })
    expect(c.getHydration().state.n).toEqual(0)
    expect(c.getHydration().state.xs.$list[0].value).toEqual(0)
  })

  it('writing -0 to a field is stored as 0, and the patch and its inverse carry 0', () => {
    const { c, root, batches } = zRig({ n: 5 })
    c.transaction(() => { root.n = -0 })
    expect(isZero(root.n)).toBe(true)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/n', value: 0 }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/n', value: 5 }])
    c.transaction(() => { root.n = 7 })
    c.transaction(() => { root.n = 0 })
    expect(batches[2].inverse).toEqual([{ op: 'replace', path: '/n', value: 7 }])
  })

  it('writing -0 where 0 is held is not a change: no batch, no batch number, no wake-up; and the reverse', () => {
    const { c, root, batches } = zRig()
    let woken = 0
    c.autorun(() => { void root.n; void root.xs.at(0); void root.m.get('k'); void root.inner.n; woken++ })
    c.transaction(() => { root.n = -0 })
    c.transaction(() => { root.xs.set(0, -0) })
    c.transaction(() => { root.m.set('k', -0) })
    c.transaction(() => { root.inner.n = -0 })
    c.transaction(() => { root.inner = { n: -0 } })
    c.transaction(() => { root.s.add(-0) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(woken).toBe(1)
    c.transaction(() => { root.n = 0 })
    expect(batches).toHaveLength(0)
  })

  it('a list item, a map value and a set member written as -0 are stored as 0, in the patch too', () => {
    const { c, root, batches } = zRig()
    c.transaction(() => { root.xs.push(-0); root.xs.set(1, -0); root.m.set('j', -0) })
    expect(isZero(root.xs.at(1))).toBe(true)
    expect(isZero(root.xs.at(2))).toBe(true)
    expect(isZero(root.m.get('j'))).toBe(true)
    for (const p of batches[0].patches) {
      if ('value' in p) expect(p.value).toEqual(0)
    }
    c.transaction(() => { root.s.delete(0); root.s.add(-0) })
    expect(isZero((Array.from(root.s.values()) as any[]).find((x: number) => x === 0))).toBe(true)
    expect(root.s.has(0)).toBe(true)
  })

  it('an entry holding -0 is reconciled as 0: a list of scalars [-0, 5] given over [0, 5] is an empty step', () => {
    const { c, root, batches } = zRig()
    c.transaction(() => { root.xs = [-0, 5] })
    c.transaction(() => { root.m = { k: -0 } })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('a nullable number given -0 is stored as 0', () => {
    const { c, root, batches } = zRig()
    c.transaction(() => { root.maybe = -0 })
    expect(isZero(root.maybe)).toBe(true)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/maybe', value: 0 }])
  })

  it('a patch received by applyBatch that carries -0 is stored as 0 on the replica', () => {
    const { c, root, batches } = zRig({ n: 5 })
    const replica = replicaOf(Z, c)
    c.transaction(() => { root.n = 7 })
    const received = { ...batches[0], patches: [{ op: 'replace', path: '/n', value: -0 }] }
    replica.applyBatch(received)
    expect(isZero(replica.root.n)).toBe(true)
    expect(replica.getHydration().state.n).toEqual(0)
  })

  it('a frozen value compared by content: {a:-0} given over {a:0} is no change; by reference an equal copy is one, and the patch carries 0', () => {
    const { c, root, batches } = zRig({ cfgC: { a: 0 } })
    c.transaction(() => { root.cfgC = { a: -0 } })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.cfg = { a: -0 } })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/cfg', value: { a: 0 } }])
    expect(c.getSnapshot().cfg).toEqual({ a: 0 })
  })
})

// ---- 3. a date has no time zone -----------------------------------------------------------------------------------------

const Ev = model('Ev', { name: str, due: date, end: nullable(date) })

/**
 * What the child process observes: dates built from texts with an offset, put in a container, a step, a snapshot and a
 * hydration. Nothing here reads the time zone of the process except `offsetOfLocalNoon`, which proves that `TZ` took
 * effect in the child.
 */
function observeDates(): any {
  const winter = new Date('2026-12-20T08:00:00+01:00')
  const summer = new Date('2026-07-01T00:30:00-05:00')
  const c: any = createContainer(Ev, { input: { name: 'e', due: winter, end: summer } as any, inverse: true })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  c.transaction(() => { c.root.due = new Date('2026-12-20T23:30:00-10:00') })
  return {
    offsetOfLocalNoon: new Date(2026, 11, 20, 12).getTimezoneOffset(),
    winterMs: winter.getTime(),
    dueAfterStep: c.root.due.getTime(),
    endMs: c.root.end.getTime(),
    endIso: c.root.end.toISOString(),
    snapshot: JSON.stringify(c.getSnapshot()),
    hydration: JSON.stringify(c.getHydration()),
    patches: JSON.stringify(batches[0].patches),
    inverse: JSON.stringify(batches[0].inverse),
  }
}

const TZ_CHILD = process.env.CRAFTER_D7D8_TZ_CHILD === '1'
const TZ_MARK = 'CRAFTER_D7D8_TZ_RESULT:'

describe('D8 final: a date has no time zone', () => {
  // The time zone of a Node process is read from `TZ` when it starts, so the same check cannot be repeated under two
  // zones inside one process. The test spawns jest itself twice (`child_process.spawnSync`, an argument array, no
  // shell), once per `TZ`, running only the test below named "tz child"; the child writes what it observed on its
  // standard output after a marker, and the parent compares the two observations with each other and with `Date.UTC`.
  it('the instant of a text with an offset is the UTC one, and the snapshot is the same under TZ=UTC and TZ=Pacific/Auckland', () => {
    if (TZ_CHILD) return
    const run = (tz: string): any => {
      const res = spawnSync(
        process.execPath,
        [require.resolve('jest/bin/jest'), '--runTestsByPath', __filename, '-t', 'tz child', '--runInBand', '--silent=false'],
        { cwd: path.resolve(__dirname, '../..'), env: { ...process.env, TZ: tz, CRAFTER_D7D8_TZ_CHILD: '1' }, encoding: 'utf8' },
      )
      const line = String(res.stdout).split('\n').find(l => l.startsWith(TZ_MARK))
      if (line === undefined) throw new Error(`no observation from the child under TZ=${tz}:\n${res.stdout}\n${res.stderr}`)
      return JSON.parse(line.slice(TZ_MARK.length))
    }
    const utc = run('UTC')
    const auckland = run('Pacific/Auckland')
    // the child really ran under another zone (the local noon of 20 December is 780 minutes ahead in Auckland)
    expect(utc.offsetOfLocalNoon).toBe(0)
    expect(auckland.offsetOfLocalNoon).toBe(-780)
    const { offsetOfLocalNoon: _a, ...u } = utc
    const { offsetOfLocalNoon: _b, ...k } = auckland
    expect(k).toEqual(u)
    expect(u.winterMs).toBe(Date.UTC(2026, 11, 20, 7))
    expect(u.dueAfterStep).toBe(Date.UTC(2026, 11, 21, 9, 30))
    expect(u.endMs).toBe(Date.UTC(2026, 6, 1, 5, 30))
    expect(u.endIso).toBe('2026-07-01T05:30:00.000Z')
    expect(JSON.parse(u.snapshot).due).toEqual({ $custom: 'Date', state: Date.UTC(2026, 11, 21, 9, 30) })
  })

  it('tz child (run by the test above under another TZ, prints what it observes)', () => {
    if (!TZ_CHILD) return
    process.stdout.write(`${TZ_MARK}${JSON.stringify(observeDates())}\n`)
  })

  it('in this process too, the built instant is the UTC one whatever the zone', () => {
    expect(new CrafterDate(new Date('2026-12-20T08:00:00+01:00')).getTime()).toBe(Date.UTC(2026, 11, 20, 7))
    expect(new CrafterDate(new Date('2026-12-20T08:00:00+01:00')).toISOString()).toBe('2026-12-20T07:00:00.000Z')
  })
})

// ---- 4. nothing in Crafter reads the clock ------------------------------------------------------------------------------

/** Runs `fn` with `Date.now()` and `new Date()` (no argument) throwing. Restored whatever happens. */
function withoutClock<T>(fn: () => T): T {
  const RealDate = Date
  class NoClock extends RealDate {
    constructor(...args: any[]) {
      if (args.length === 0) throw new Error('THE CLOCK WAS READ: new Date() without argument')
      super(...(args as [number]))
    }
    static now(): number { throw new Error('THE CLOCK WAS READ: Date.now()') }
    static [Symbol.hasInstance](x: unknown): boolean { return x instanceof RealDate }
  }
  ;(globalThis as any).Date = NoClock
  try {
    return fn()
  } finally {
    ;(globalThis as any).Date = RealDate
  }
}

describe('D8 final: new CrafterDate() is an empty date, and nothing in Crafter reads the clock', () => {
  it('the stub itself throws on Date.now() and on new Date() (a control: the check below can fail)', () => {
    withoutClock(() => {
      expect(() => Date.now()).toThrow('THE CLOCK WAS READ')
      expect(() => new Date()).toThrow('THE CLOCK WAS READ')
      expect(new Date(5).getTime()).toBe(5)
    })
    expect(() => Date.now()).not.toThrow()
  })

  it('new CrafterDate() is empty: no time, never the present moment', () => {
    const empty = new CrafterDate()
    expect(Number.isNaN(empty.getTime())).toBe(true)
    expect(empty.toJSON()).toBeNull()
    expect(() => empty.toISOString()).toThrow(RangeError)
  })

  it('a set of steps with dates (create, write, entry, rollback, snapshot, hydration, replica, computed) reads no clock', () => {
    const T = Date.UTC(2026, 11, 20, 7)
    const failure = withoutClock(() => {
      try {
        const source: any = createContainer(Ev, { input: { name: 'e', due: new Date(T), end: new CrafterDate(T + 1) } as any, inverse: true })
        const batches: any[] = []
        source.subscribe((b: any) => batches.push(b))
        const replica: any = createContainer(Ev, { hydration: copyOf(source.getHydration()), origin: 'r' })
        const day = source.computed(() => source.root.due.getTime())
        source.autorun(() => { void day.get() })
        source.transaction(() => { source.root.due = new Date(T + 1000) })
        source.transaction(() => { source.root.due = new CrafterDate(T + 2000) })
        source.transaction(() => { source.root.end = null })
        source.transaction(() => { source.root.end = new Date(T + 3000) })
        source.transaction(() => { source.root.due = { $custom: 'Date', state: T + 4000 } as any })
        for (const b of batches) replica.applyBatch(copyOf(b))
        void replica.getSnapshot()
        void source.getHydration()
      } catch (e: any) {
        if (String(e && e.message).includes('THE CLOCK WAS READ')) return e
      }
      return null
    })
    expect(failure).toBeNull()
  })

  it('a replay of random steps reads no clock (50 seeds of 40 steps, with entries; a failure of the replay itself is not this test)', () => {
    let clockRead: string | null = null
    const result = withoutClock(() => {
      const stats = newStats()
      const failures: string[] = []
      for (let seed = 1; seed <= 50; seed++) {
        try {
          const f = runCase(genCase(seed, 40, { reconcile: true }), crafter, stats)
          if (f !== null) failures.push(`seed ${seed}: ${f}`)
        } catch (e: any) {
          if (String(e && e.message).includes('THE CLOCK WAS READ')) clockRead = `seed ${seed}: ${e.message}`
          else throw e
        }
      }
      return failures
    })
    expect(clockRead).toBeNull()
    // the replay itself may fail for the reasons of the other lots (the oracle of `-0` and of scalar lists is the
    // core author's work); the clock is what this test pins
    void result
  })

  it('a date field applied from a received batch, a hydration and a rollback reads no clock', () => {
    const T = Date.UTC(2026, 11, 20, 7)
    const failure = withoutClock(() => {
      try {
        const c: any = createContainer(Ev, { input: { name: 'e', due: new Date(T) } as any, inverse: true })
        const batches: any[] = []
        c.subscribe((b: any) => batches.push(b))
        const r: any = createContainer(Ev, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
        c.transaction(() => { c.root.due = new Date(T + 5) })
        r.applyBatch(JSON.parse(JSON.stringify(batches[0])))
        void r.getSnapshot()
        void c.getHydration()
        try { c.transaction(() => { c.root.due = new Date(T + 9); throw new Error('boom') }) } catch (e: any) {
          if (e.message !== 'boom') throw e
        }
      } catch (e: any) {
        if (String(e && e.message).includes('THE CLOCK WAS READ')) return e
      }
      return null
    })
    expect(failure).toBeNull()
  })
})
