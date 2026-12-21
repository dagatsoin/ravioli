/**
 * Dates (spec/API.md choice 56, point 2; section 5 "Date"): `date`, the first `custom` type built into Crafter, and
 * its immutable class `CrafterDate`. RED until `src` exports `date` and `CrafterDate`.
 * Public API only. The numbers below are those of the choice's list of tests (5 to 24).
 *
 * Test 24 (choice 55: an entry) is red until the reconciliation lot is in the code.
 */
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { CrafterDate, createContainer, date, list, map, model, nullable, str } from '../../src'
import { copyOf, expectBatchReplays, expectCode, feed, replicaOf, rigOf, wireOf } from './fixtures'

const Ev = model('Ev', { name: str, due: date, end: nullable(date) })

const T0 = 1766102400000
const T1 = T0 + 1000

const marker = (ms: number): any => ({ $custom: 'Date', state: ms })

const rig = (extra: any = {}, options: any = { inverse: true }): any => rigOf(Ev, { name: 'e', due: new Date(T0), ...extra }, options)

describe('CrafterDate', () => {
  it('5. built from milliseconds, from a Date, from a CrafterDate; getTime, valueOf, toISOString, toJSON', () => {
    const a = new CrafterDate(T0)
    const b = new CrafterDate(T1)
    expect(a.getTime()).toBe(T0)
    expect(a.valueOf()).toBe(T0)
    expect(a.toISOString()).toBe(new Date(T0).toISOString())
    expect(a.toJSON()).toBe(new Date(T0).toISOString())
    expect(a < b).toBe(true)
    expect(b > a).toBe(true)
    expect((b as any) - (a as any)).toBe(1000)
    expect(new CrafterDate(new Date(T0)).getTime()).toBe(T0)
    expect(new CrafterDate(a).getTime()).toBe(T0)
    expect(new CrafterDate(a)).not.toBe(a)
  })

  it('6. toDate gives a new Date at each call, and changing it changes nothing', () => {
    const a = new CrafterDate(T0)
    const d1 = a.toDate()
    const d2 = a.toDate()
    expect(d1).toBeInstanceOf(Date)
    expect(d1).not.toBe(d2)
    expect(d1.getTime()).toBe(T0)
    d1.setTime(0)
    expect(a.getTime()).toBe(T0)
    expect(a.toDate().getTime()).toBe(T0)
  })

  it('7. the Date given to the constructor is copied', () => {
    const d = new Date(T0)
    const a = new CrafterDate(d)
    d.setTime(0)
    expect(a.getTime()).toBe(T0)
  })

  it('8. the time is the one Date keeps: -0 is 0, 1.9 is 1, beyond 8.64e15 there is none', () => {
    expect(Object.is(new CrafterDate(-0).getTime(), 0)).toBe(true)
    expect(new CrafterDate(1.9).getTime()).toBe(1)
    expect(new CrafterDate(8.64e15).getTime()).toBe(8.64e15)
    expect(new CrafterDate(-8.64e15).getTime()).toBe(-8.64e15)
    expectCode(() => new CrafterDate(8.64e15 + 1), 'INVALID_VALUE')
    expectCode(() => new CrafterDate(-8.64e15 - 1), 'INVALID_VALUE')
  })

  it('9. what has no time, or is neither a number nor a date, is INVALID_VALUE; nothing is parsed', () => {
    for (const bad of [NaN, Infinity, new Date(NaN), '2026-01-01', true, {}, null]) {
      expectCode(() => new CrafterDate(bad as any), 'INVALID_VALUE')
    }
  })

  it('10. a date built without argument has no time until hydrate, which works once', () => {
    const d = new CrafterDate()
    expect(d.getTime()).toBeNaN()
    expect(d.toJSON()).toBeNull()
    d.hydrate(T0)
    expect(d.getTime()).toBe(T0)
    expectCode(() => d.hydrate(T1), 'INVALID_VALUE')
    expect(d.getTime()).toBe(T0)
    const fresh = new CrafterDate()
    expectCode(() => fresh.hydrate(NaN), 'INVALID_VALUE')
    expect(fresh.getTime()).toBeNaN()
  })

  it('11. subscribe never calls its listener and returns a function', () => {
    const d = new CrafterDate()
    const calls: number[] = []
    const off = d.subscribe((s: number) => { calls.push(s) })
    expect(typeof off).toBe('function')
    d.hydrate(T0)
    expect(calls).toEqual([])
    expect(() => off()).not.toThrow()
    expect(calls).toEqual([])
  })
})

describe('a date field', () => {
  it('12. reads a CrafterDate; snapshot and hydration carry { $custom: "Date", state }', () => {
    const { c, root } = rig()
    expect(root.due).toBeInstanceOf(CrafterDate)
    expect(root.due.getTime()).toBe(T0)
    expect(root.due).toBe(root.due)
    expect(root.end).toBeNull()
    expect(c.getSnapshot()).toEqual({ name: 'e', due: marker(T0), end: null })
    expect(wireOf(c).due).toEqual(marker(T0))
    expect(wireOf(c).end).toBeNull()
  })

  it('13. the input takes a Date, a CrafterDate or the marker; a missing date is SCHEMA_ERROR; a nullable date defaults to null', () => {
    for (const given of [new Date(T0), new CrafterDate(T0), marker(T0)]) {
      const { root } = rigOf(Ev, { name: 'e', due: given, end: given })
      expect(root.due).toBeInstanceOf(CrafterDate)
      expect(root.due.getTime()).toBe(T0)
      expect(root.end.getTime()).toBe(T0)
    }
    expect(rigOf(Ev, { name: 'e', due: marker(T0) }).root.end).toBeNull()
    expectCode(() => createContainer(Ev, { input: { name: 'e' } as any }), 'SCHEMA_ERROR')
  })

  it('14. assigning a native Date stores a copy: one replace with the marker, the inverse with the previous time', () => {
    const { c, root, batches } = rig()
    const d = new Date(T1)
    c.transaction(() => { root.due = d })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/due', value: marker(T1) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/due', value: marker(T0) }])
    expect(root.due).toBeInstanceOf(CrafterDate)
    d.setTime(0)
    expect(root.due.getTime()).toBe(T1)
    expect(batches).toHaveLength(1)
  })

  it('15. assigning a CrafterDate holds that very object', () => {
    const { c, root } = rig()
    const x = new CrafterDate(T1)
    c.transaction(() => { root.due = x })
    expect(root.due).toBe(x)
    expect(c.getSnapshot().due).toEqual(marker(T1))
  })

  it('16. the same time is not a change: no batch, nobody woken, the field keeps the object it held', () => {
    const { c, root, batches } = rig()
    const held = root.due
    const batchId = c.batchId
    c.transaction(() => { root.due = new Date(T0) })
    c.transaction(() => { root.due = new CrafterDate(T0) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(batchId)
    expect(root.due).toBe(held)
    c.transaction(() => { root.due = new Date(T0); root.name = 'f' })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'f' }])
    expect(root.due).toBe(held)
    c.transaction(() => { root.due = new CrafterDate(T0); root.name = 'g' })
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/name', value: 'g' }])
    expect(root.due).toBe(held)
  })

  it('17. an invalid Date, a number, a string, the marker, undefined: INVALID_VALUE; null only in a nullable field', () => {
    for (const bad of [new Date(NaN), T1, '2026-01-01', marker(T1), undefined]) {
      const { c, root, batches } = rig()
      const held = root.due
      expectCode(() => c.transaction(() => { root.due = bad }), 'INVALID_VALUE')
      expect(root.due).toBe(held)
      expect(batches).toHaveLength(0)
    }
    const { c, root, batches } = rig()
    expectCode(() => c.transaction(() => { root.due = null }), 'INVALID_VALUE')
    expect(root.due.getTime()).toBe(T0)
    c.transaction(() => { root.end = new Date(T1) })
    c.transaction(() => { root.end = null })
    expect(root.end).toBeNull()
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/end', value: null }])
  })

  it('18. one CrafterDate in two fields, and in two containers, is allowed', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.end = root.due })
    expect(root.end).toBe(root.due)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/end', value: marker(T0) }])
    const other = rig({ due: root.due })
    expect(other.root.due).toBe(root.due)
    expect(other.c.getSnapshot().due).toEqual(marker(T0))
    const third = rig()
    third.c.transaction(() => { third.root.end = root.due })
    expect(third.root.end).toBe(root.due)
  })

  it('19. a refused step gives the previous object back', () => {
    const { c, root, batches } = rig()
    const before = root.due
    expect(() => c.transaction(() => { root.due = new CrafterDate(T1); throw new Error('refused') })).toThrow('refused')
    expect(root.due).toBe(before)
    expect(root.due.getTime()).toBe(T0)
    expectCode(() => c.transaction(() => { root.due = new CrafterDate(T1); root.name = 5 }), 'INVALID_VALUE')
    expect(root.due).toBe(before)
    expect(batches).toHaveLength(0)
  })

  it('20. a reader of the field wakes when the time changes, and not for the same time', () => {
    const { c, root } = rig()
    const seen: number[] = []
    c.autorun(() => { seen.push(root.due.getTime()) })
    expect(seen).toEqual([T0])
    c.transaction(() => { root.due = new Date(T0) })
    c.transaction(() => { root.due = new CrafterDate(T0) })
    expect(seen).toEqual([T0])
    c.transaction(() => { root.due = new Date(T1) })
    expect(seen).toEqual([T0, T1])
    c.transaction(() => { root.due = new CrafterDate(T1) })
    expect(seen).toEqual([T0, T1])
  })

  it('20b. in one step, a replacement by another time then back to the time held: the field keeps the object it held, no batch, nobody woken', () => {
    const { c, root, batches } = rig()
    const held = root.due
    const batchId = c.batchId
    const seen: number[] = []
    c.autorun(() => { seen.push(root.due.getTime()) })
    const cached = c.computed(() => root.due)
    expect(cached.get()).toBe(held)
    for (const back of [() => new CrafterDate(held.getTime()), () => new Date(T0)]) {
      c.transaction(() => { root.due = new CrafterDate(T1); root.due = back() })
      expect(root.due).toBe(held)
      expect(cached.get()).toBe(held)
    }
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(batchId)
    expect(seen).toEqual([T0])
  })

  it('20c. in one step, several replacements of the same time as the one held change nothing and keep the object', () => {
    const { c, root, batches } = rig()
    const held = root.due
    const seen: number[] = []
    c.autorun(() => { seen.push(root.due.getTime()) })
    c.transaction(() => {
      root.due = new CrafterDate(T0)
      root.due = new Date(T0)
      root.due = new CrafterDate(T0)
    })
    expect(root.due).toBe(held)
    expect(batches).toHaveLength(0)
    expect(seen).toEqual([T0])
  })

  it('20d. in one step, a replacement by another time, then another, then back to the first one held, keeps the held object', () => {
    const { c, root, batches } = rig()
    const held = root.due
    c.transaction(() => {
      root.due = new CrafterDate(T1)
      root.due = new Date(T1 + 5)
      root.due = new CrafterDate(T0)
    })
    expect(root.due).toBe(held)
    expect(batches).toHaveLength(0)
  })

  it('20e. in one step, a replacement by another time and back, next to another change: only the other change is in the batch, and the field keeps its object', () => {
    const { c, root, batches } = rig()
    const held = root.due
    c.transaction(() => {
      root.due = new CrafterDate(T1)
      root.name = 'f'
      root.due = new CrafterDate(T0)
    })
    expect(root.due).toBe(held)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'f' }])
  })

  it('20f. in one step, a replacement by another time stays when the last time is not the held one', () => {
    const { c, root, batches } = rig()
    const held = root.due
    const last = new CrafterDate(T1)
    c.transaction(() => {
      root.due = new CrafterDate(T0)
      root.due = last
    })
    expect(root.due).toBe(last)
    expect(root.due).not.toBe(held)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/due', value: marker(T1) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/due', value: marker(T0) }])
  })
})

describe('what is not a date is not accepted as one', () => {
  const fakes: Array<[string, () => any]> = [
    ['a toStringTag "Date" with a getTime', () => ({ [Symbol.toStringTag]: 'Date', getTime: () => 5 })],
    ['a toStringTag "Date" without getTime', () => ({ [Symbol.toStringTag]: 'Date' })],
    ['a toStringTag "Date" with a getTime that is not a function', () => ({ [Symbol.toStringTag]: 'Date', getTime: 5 })],
    ['a class instance with a toStringTag "Date" and a getTime', () => new (class { get [Symbol.toStringTag]() { return 'Date' } getTime() { return T1 } })()],
    ['a plain object with a getTime', () => ({ getTime: () => T1 })],
    ['an object made on Date.prototype that is no Date', () => Object.create(Date.prototype)],
  ]

  it('25. at assignment: INVALID_VALUE, nothing changes, no batch', () => {
    for (const [, make] of fakes) {
      const { c, root, batches } = rig()
      const held = root.due
      expectCode(() => c.transaction(() => { root.due = make() }), 'INVALID_VALUE')
      expect(root.due).toBe(held)
      expect(root.due.getTime()).toBe(T0)
      expect(batches).toHaveLength(0)
      expectCode(() => c.transaction(() => { root.end = make() }), 'INVALID_VALUE')
      expect(root.end).toBeNull()
      expect(batches).toHaveLength(0)
    }
  })

  it('26. at creation, in the input: INVALID_VALUE', () => {
    for (const [, make] of fakes) {
      expectCode(() => rigOf(Ev, { name: 'e', due: make() }), 'INVALID_VALUE')
      expectCode(() => rigOf(Ev, { name: 'e', due: new Date(T0), end: make() }), 'INVALID_VALUE')
    }
  })

  it('27. in the constructor of CrafterDate: INVALID_VALUE', () => {
    for (const [, make] of fakes) {
      expectCode(() => new CrafterDate(make()), 'INVALID_VALUE')
    }
  })

  it('28. a fake date in a step that also changes something else refuses the whole step', () => {
    for (const [, make] of fakes) {
      const { c, root, batches } = rig()
      const held = root.due
      expectCode(() => c.transaction(() => { root.name = 'f'; root.due = make() }), 'INVALID_VALUE')
      expect(root.name).toBe('e')
      expect(root.due).toBe(held)
      expect(batches).toHaveLength(0)
    }
  })

  it('29. a real native Date of another time is still accepted, one of the same time keeps the object', () => {
    const { c, root, batches } = rig()
    const held = root.due
    c.transaction(() => { root.due = new Date(T0) })
    expect(root.due).toBe(held)
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.due = new Date(T1) })
    expect(root.due.getTime()).toBe(T1)
    expect(batches).toHaveLength(1)
  })
})

describe('a date field: replicas and wire', () => {
  it('21. replica: a received time builds a new CrafterDate and the one held before keeps its time', () => {
    const { c, root, batches } = rig()
    const replica = replicaOf(Ev, c)
    const before = replica.root.due
    expect(before.getTime()).toBe(T0)
    c.transaction(() => { root.due = new Date(T1) })
    feed(replica, batches[0])
    expect(replica.root.due).not.toBe(before)
    expect(replica.root.due).toBeInstanceOf(CrafterDate)
    expect(replica.root.due.getTime()).toBe(T1)
    expect(before.getTime()).toBe(T0)
    c.transaction(() => { root.end = new Date(T0) })
    feed(replica, batches[1])
    expect(replica.root.end.getTime()).toBe(T0)
    expect(replica.getSnapshot()).toEqual(c.getSnapshot())
    const hydrated: any = createContainer(Ev, { hydration: copyOf(c.getHydration()), origin: 'h' })
    expect(hydrated.getSnapshot()).toEqual(c.getSnapshot())
    expect(hydrated.root.due.getTime()).toBe(T1)
  })

  it('22. the batch replays on the wire before (reference applier), and its inverse gives it back', () => {
    const { c, root, batches } = rig()
    const w0 = wireOf(c)
    c.transaction(() => { root.due = new Date(T1); root.end = new CrafterDate(T0); root.name = 'f' })
    const w1 = wireOf(c)
    expect(batches).toHaveLength(1)
    expectBatchReplays(w0, w1, batches[0].patches)
    expect(fingerprint(applyPatches(w1, batches[0].inverse))).toBe(fingerprint(w0))
    c.transaction(() => { root.end = null })
    expectBatchReplays(w1, wireOf(c), batches[1].patches)
  })

  it('23. a date is not an item of a list or of a map: SCHEMA_ERROR at the first container', () => {
    const InList = model('InList', { l: list(date as any) })
    expectCode(() => createContainer(InList), 'SCHEMA_ERROR')
    const InMap = model('InMap', { m: map(date as any) })
    expectCode(() => createContainer(InMap), 'SCHEMA_ERROR')
  })

  it('24. in an entry (choice 55): the same time changes nothing, another time puts a new object', () => {
    const Holder = model('Holder', { ev: Ev })
    const { c, root, batches } = rigOf(Holder, { ev: { name: 'e', due: new Date(T0) } }, { inverse: true })
    const held = root.ev.due
    const sameTimes: any[] = [new Date(T0), new CrafterDate(T0), marker(T0)]
    for (const given of sameTimes) {
      c.transaction(() => { root.ev = { name: 'e', due: given } })
      expect(root.ev.due).toBe(held)
    }
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)

    c.transaction(() => { root.ev = { name: 'e', due: new Date(T1) } })
    expect(root.ev.due).not.toBe(held)
    expect(root.ev.due).toBeInstanceOf(CrafterDate)
    expect(root.ev.due.getTime()).toBe(T1)
    expect(held.getTime()).toBe(T0)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/ev/due', value: marker(T1) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/ev/due', value: marker(T0) }])

    // an absent nullable date is null: an entry with a time for `end` sets it, the next one without it empties it
    c.transaction(() => { root.ev = { name: 'e', due: marker(T1), end: marker(T0) } })
    expect(root.ev.end.getTime()).toBe(T0)
    c.transaction(() => { root.ev = { name: 'e', due: marker(T1) } })
    expect(root.ev.end).toBeNull()
  })
})
