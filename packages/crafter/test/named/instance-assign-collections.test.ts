/**
 * Assigning an instance, collections (spec/API.md section 5, "Assigning an instance", H5 to H9; choice 62, tests 27 to 36, as
 * amended by decision B of Daniel, 2026-12-20): the things under a replaced node are matched by position (lists), by key
 * (maps), by value (sets); a list is never matched by element id. A reader THROUGH the field wakes at every replacement; a
 * HOLDER of the collection (a variable refreshed by a parent reader: `holder` of the rig) wakes by value, but a place read on the
 * held node (a position, a key) wakes it when the two slots do not hold the same node. Each table row is one fresh rig, one
 * reader per thing, one assignment; the numbers are the runs after it (1: not woken). Written before the code.
 */
import { idOf } from '../../src'
import { Board, byPath, expectCode, rigOf, Todo, todo } from './fixtures'
import { assignWeapon, Grip, holder, playerRig, watch, WeaponSpec } from './instance-assign-rig'

type Reader = [string, (held: any) => unknown]

/** One row of holders: each reader reads the thing `held` of the weapon it holds (`fetch` is what the parent reader reads). */
function row(fetch: (root: any) => unknown, readers: Reader[], o: WeaponSpec, expected: number[], rigOptions: Parameters<typeof playerRig>[0] = {}): void {
  const { c, root } = playerRig(rigOptions)
  const ws = readers.map(([, read]) => holder(c, () => fetch(root), read))
  assignWeapon(c, root, o)
  expect(Object.fromEntries(readers.map(([n], i) => [n, ws[i].runs]))).toEqual(Object.fromEntries(readers.map(([n], i) => [n, expected[i]])))
}

/** Through the field: every reader of the thing wakes at the replacement, equal content included. */
function through(fetch: (root: any) => unknown, readers: Reader[]): void {
  const { c, root } = playerRig()
  const ws = readers.map(([, read]) => watch(c, () => read(fetch(root))))
  assignWeapon(c, root, {})
  expect(ws.map(w => w.runs)).toEqual(readers.map(() => 2))
}

const tagsOf = (r: any): unknown => r.weapon.tags
const runesOf = (r: any): unknown => r.weapon.runes
const statsOf = (r: any): unknown => r.weapon.stats
const charmsOf = (r: any): unknown => r.weapon.charms
const marksOf = (r: any): unknown => r.weapon.marks

describe('H7 27. a list of primitives under the instance (holders of the list)', () => {
  const readers: Reader[] = [
    ['at0', t => t.at(0)], ['at1', t => t.at(1)], ['at2', t => t.at(2)],
    ['at5', t => t.at(5)], ['length', t => t.length], ['iteration', t => t.toArray()],
    ['spread', t => [...t]],
  ]
  it('equal arrays wake nobody', () => row(tagsOf, readers, {}, [1, 1, 1, 1, 1, 1, 1]))
  it('the value at i differs: at(i) and the iterations wake, not length', () => row(tagsOf, readers, { tags: ['a', 'X', 'c'] }, [1, 2, 1, 1, 1, 2, 2]))
  it('the position is gone (a shorter list): at(i), length and the iterations wake', () => row(tagsOf, readers, { tags: ['a', 'b'] }, [1, 1, 2, 1, 2, 2, 2]))
  it('a longer list: the new position, length and the iterations wake', () => row(tagsOf, readers, { tags: ['a', 'b', 'c', 'd', 'e', 'f'] }, [1, 1, 1, 2, 2, 2, 2]))
  it('through the field every reader wakes, equal arrays included', () => through(tagsOf, readers))
})

describe('H7 28. a list of models under the instance, by position (holders of the list, then of the elements)', () => {
  const readers: Reader[] = [
    ['power0', l => l.at(0).power], ['power1', l => l.at(1).power], ['node0', l => l.at(0)],
    ['eachPower', l => l.toArray().map((x: any) => x.power)],
    ['ids', l => l.toArray().map((x: any) => idOf(x))], ['nothing', l => l.toArray().length],
    ['length', l => l.length],
  ]
  it('equal content: every reader of a position, of an element or of the iteration wakes (the two slots never hold the same node); length, by value, does not', () =>
    row(runesOf, readers, {}, [2, 2, 2, 2, 2, 2, 1]))
  it('one power differs: the same, length still by value', () =>
    row(runesOf, readers, { powers: [1, 9, 3] }, [2, 2, 2, 2, 2, 2, 1]))
  it('an empty list on both sides: the iterations see no position, nobody wakes', () => {
    const { c, root } = playerRig({ weapon: { powers: [] } })
    const [ids, powers] = [
      holder(c, () => root.weapon.runes, l => l.toArray().map((x: any) => idOf(x))), holder(c, () => root.weapon.runes, l => l.toArray().map((x: any) => x.power)),
    ]
    const [tIds, tPowers] = [watch(c, () => root.weapon.runes.toArray().map((x: any) => idOf(x))), watch(c, () => root.weapon.runes.toArray().map((x: any) => x.power))]
    assignWeapon(c, root, { powers: [] })
    expect([ids.runs, powers.runs]).toEqual([1, 1])
    expect([tIds.runs, tPowers.runs]).toEqual([2, 2]) // through the field, they wake
  })
  it('the holder of the element at position i wakes only if the power at position i differs; one beyond the end of the new list is released (no pair) and reading its rune throws', () => {
    const { c, root } = playerRig()
    const hs = [0, 1, 2].map(i => holder(c, () => root.weapon.runes.at(i), r => r.power))
    const beyond = root.weapon.runes.at(2)
    const closure = watch(c, () => beyond.power)
    assignWeapon(c, root, { powers: [1, 9] })
    expect(hs.map(h => h.runs)).toEqual([1, 2, 1])
    expect(hs[1].last).toBe(9)
    expect(closure.runs).toBe(1) // released: no pair, not woken, nothing throws
    expectCode(() => beyond.power, 'DEAD_INSTANCE')
  })
  it('through the field the readers of the list wake', () => through(runesOf, readers.slice(0, 6)))
})

describe('H7 29. a longer and a shorter list (holders of the list)', () => {
  const readers: Reader[] = [
    ['p0', l => l.at(0)?.power], ['p1', l => l.at(1)?.power], ['p2', l => l.at(2)?.power],
    ['p3', l => l.at(3)?.power], ['length', l => l.length],
  ]
  it('longer: every position read wakes (the slots do not hold the same node, the new one included), and length', () =>
    row(runesOf, readers, { powers: [1, 2, 3, 4] }, [2, 2, 2, 2, 2]))
  it('shorter: the same, the positions beyond the new list and length included', () =>
    row(runesOf, readers.slice(0, 3).concat([readers[4]]), { powers: [1, 2] }, [2, 2, 2, 2]))
})

describe('H7 30. a map under the instance, by key (holders of the map)', () => {
  const readers: Reader[] = [
    ['getX', m => m.get('x')], ['getY', m => m.get('y')], ['hasX', m => m.has('x')],
    ['hasY', m => m.has('y')], ['hasZ', m => m.has('zz')], ['size', m => m.size],
    ['keys', m => Array.from(m.keys())],
  ]
  it('equal maps wake nobody', () => row(statsOf, readers, {}, [1, 1, 1, 1, 1, 1, 1]))
  // `keys` is left out of this row: it is pinned by test 75 (a value alone does not wake `keys()`, the arbitration of the review).
  it('a value differs: get(k) wakes, has(k) and size do not', () => row(statsOf, readers.slice(0, 6), { stats: { x: 1, y: 3 } }, [1, 2, 1, 1, 1, 1]))
  it('a key is gone: get, has, size and keys wake', () => row(statsOf, readers, { stats: { x: 1 } }, [1, 2, 1, 2, 1, 2, 2]))
  it('another order is a difference of the keys only', () => row(statsOf, readers, { stats: { y: 2, x: 1 } }, [1, 1, 1, 1, 1, 1, 2]))
  it('through the field every reader wakes, equal maps included', () => through(statsOf, readers))
  it('a map of models: get(k) is a place (it wakes when the two slots hold other nodes, equal content included), has(k) and size are by value', () => {
    const models: Reader[] = [
      ['power', m => m.get('c1')?.power], ['node', m => m.get('c1')], ['has', m => m.has('c1')],
      ['size', m => m.size],
    ]
    row(charmsOf, models, {}, [2, 2, 1, 1])
    row(charmsOf, models, { charms: { c1: 9, c2: 6 } }, [2, 2, 1, 1])
    row(charmsOf, models, { charms: { c2: 6 } }, [2, 2, 2, 2])
    through(charmsOf, models.slice(0, 2))
  })
})

describe('H6 and H7 75. has(k) of a map reads the presence only, keys() the keys only (arbitration of the review of the walker, points 2 and 3)', () => {
  it('H6 75. has(k) of a map of primitives: set(k, other) on a present key does not wake its reader, delete(k) and the set of an absent key do', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], scores: { k: 1, j: 2 } } as any, { inverse: true })
    const [hasK, hasZ] = [watch(c, () => root.scores.has('k')), watch(c, () => root.scores.has('z'))]
    c.transaction(() => { root.scores.set('k', 5) })
    expect([hasK.runs, hasK.last]).toEqual([1, true])
    c.transaction(() => { root.scores.set('z', 1) })
    expect([hasZ.runs, hasZ.last, hasK.runs]).toEqual([2, true, 1])
    c.transaction(() => { root.scores.delete('k') })
    expect([hasK.runs, hasK.last]).toEqual([2, false])
  })

  it('H7 75. a holder of a map of primitives that read keys() is not woken when only a value differs, and is handed over; it is woken when a key or the order differs', () => {
    const keys: Reader = ['keys', m => Array.from(m.keys()).join(',')]
    const stats = (r: any): unknown => r.weapon.stats
    row(stats, [keys], { stats: { x: 1, y: 3 } }, [1])
    row(stats, [keys], { stats: { x: 1 } }, [2])
    row(stats, [keys], { stats: { x: 1, y: 2, z: 3 } }, [2])
    row(stats, [keys], { stats: { y: 2, x: 1 } }, [2])
    // handed over: a later write of a key of the new node wakes it
    const { c, root } = playerRig()
    const hold = holder(c, () => stats(root), (m: any) => Array.from(m.keys()).join(','))
    const s = assignWeapon(c, root, { stats: { x: 1, y: 3 } })
    expect(hold.runs).toBe(1)
    c.transaction(() => { s.stats.set('q', 1) })
    expect([hold.runs, hold.last]).toEqual([2, 'x,y,q'])
  })
})

describe('H7 31. a set under the instance, by value (holders of the set)', () => {
  const readers: Reader[] = [
    ['hasM', s => s.has('m')], ['hasQ', s => s.has('q')], ['size', s => s.size],
    ['iteration', s => Array.from(s)],
  ]
  it('equal sets wake nobody', () => row(marksOf, readers, {}, [1, 1, 1, 1]))
  it('one more value: size and the iteration wake', () => row(marksOf, readers, { marks: ['m', 'n', 'o'] }, [1, 1, 2, 2]))
  it('a value replaced by another: has, and the iteration, not size', () => row(marksOf, readers, { marks: ['m', 'q'] }, [1, 2, 1, 2]))
  it('another order: the iteration only', () => row(marksOf, readers, { marks: ['n', 'm'] }, [1, 1, 1, 2]))
  it('through the field every reader wakes, equal sets included', () => through(marksOf, readers))
})

describe('H8 32. handed over in the collections (holders of each collection and of the element)', () => {
  it('after an equal replacement, a write of the same thing of the new node wakes the holders of that thing', () => {
    const { c, root } = playerRig()
    const rune = holder(c, () => root.weapon.runes.at(0), r => r.power)
    const tags = holder(c, () => root.weapon.tags, t => t.length)
    const stat = holder(c, () => root.weapon.stats, m => m.get('x'))
    const mark = holder(c, () => root.weapon.marks, m => m.has('z'))
    const charm = holder(c, () => root.weapon.charms.get('c1'), r => r.power)
    const s = assignWeapon(c, root)
    const runs = (): number[] => [rune, tags, stat, mark, charm].map(w => w.runs)
    expect(runs()).toEqual([1, 1, 1, 1, 1])
    c.transaction(() => { s.runes.at(0).power = 9 })
    expect(runs()).toEqual([2, 1, 1, 1, 1])
    c.transaction(() => { s.tags.push('d') })
    expect(runs()).toEqual([2, 2, 1, 1, 1])
    c.transaction(() => { s.stats.set('x', 5) })
    expect(runs()).toEqual([2, 2, 2, 1, 1])
    c.transaction(() => { s.marks.add('z') })
    expect(runs()).toEqual([2, 2, 2, 2, 1])
    c.transaction(() => { s.charms.get('c1').power = 8 })
    expect(runs()).toEqual([2, 2, 2, 2, 2])
    expect([rune.last, tags.last, stat.last, mark.last, charm.last]).toEqual([9, 4, 5, true, 8])
  })
})

describe('H15 33 to 36. other ways to replace a node', () => {
  const boardOf = (titles: string[]): any => rigOf(Board, { name: 'b', todos: titles.map(t => todo(t)), archive: [], tags: [] } as any, { inverse: true })

  it('H7 33. list.set(i, instance): the reader of at(i).title wakes for both titles (a position is a place), the reader of at(i) and the iteration of the ids wake; a holder of the old element wakes only if the title differs and is handed over; the patches are remove then add', () => {
    for (const [title, wakes] of [['t1', 1], ['T', 2]] as const) {
      const { c, root, batches } = boardOf(['t0', 't1', 't2'])
      const readers = [
        watch(c, () => root.todos.at(1).title), watch(c, () => root.todos.at(1)), watch(c, () => root.todos.toArray().map((t: any) => idOf(t))),
        watch(c, () => root.todos.at(0).title), watch(c, () => root.todos.length),
      ]
      const hold = holder(c, () => root.todos.at(1), t => t.title)
      c.transaction(() => { root.todos.set(1, c.create(Todo, todo(title))) })
      expect(readers.map(r => r.runs)).toEqual([2, 2, 2, 1, 1])
      expect([hold.runs, hold.last]).toEqual([wakes, title])
      expect(hold.held()).toBe(root.todos.at(1))
      expect(batches[0].patches.map((p: any) => p.op)).toEqual(['remove', 'add'])
    }
  })

  it('H7 34. map.set(k, instance) of an existing key: the same, remove then add', () => {
    for (const [title, wakes] of [['x', 1], ['X', 2]] as const) {
      const { c, root, batches } = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], byKey: { k1: todo('x'), k2: todo('y') } } as any, { inverse: true })
      const readers = [
        watch(c, () => root.byKey.get('k1').title), watch(c, () => root.byKey.get('k1')), watch(c, () => root.byKey.size),
        watch(c, () => root.byKey.get('k2').title),
      ]
      const hold = holder(c, () => root.byKey.get('k1'), t => t.title)
      c.transaction(() => { root.byKey.set('k1', c.create(Todo, todo(title))) })
      expect(readers.map(r => r.runs)).toEqual([2, 2, 1, 1])
      expect([hold.runs, hold.last]).toEqual([wakes, title])
      expect(batches[0].patches.map((p: any) => p.op)).toEqual(['remove', 'add'])
    }
  })

  it('H6 35. (pin) shift(): the reader of the position wakes even with equal titles (the occupant of the slot changed identity); a holder of the removed todo is released, and reading it is DEAD_INSTANCE; the holders of the todo that slid stay with it', () => {
    const same = boardOf(['same', 'same', 'same'])
    const [at0, at1, length] = [watch(same.c, () => same.root.todos.at(0).title), watch(same.c, () => same.root.todos.at(1).title), watch(same.c, () => same.root.todos.length)]
    same.c.transaction(() => { same.root.todos.shift() })
    expect([at0.runs, at1.runs, length.runs]).toEqual([2, 2, 2])
    const diff = boardOf(['a', 'b', 'c'])
    const d0 = watch(diff.c, () => diff.root.todos.at(0).title)
    diff.c.transaction(() => { diff.root.todos.shift() })
    expect([d0.runs, d0.last]).toEqual([2, 'b'])
    // the element that came to position 0 is the one the reader reads from now on
    same.c.transaction(() => { same.root.todos.at(0).title = 'z' })
    expect([at0.runs, at0.last]).toEqual([3, 'z'])
    for (const how of ['shift', 'set']) {
      const rm = boardOf(['a', 'b', 'c'])
      const [removed, slid] = [rm.root.todos.at(0), how === 'shift' ? rm.root.todos.at(1) : rm.root.todos.at(2)]
      const [holdRemoved, holdSlid] = [watch(rm.c, () => removed.title), watch(rm.c, () => slid.title)]
      rm.c.transaction(() => { if (how === 'shift') rm.root.todos.shift(); else rm.root.todos.set(0, rm.root.todos.at(2)) })
      expect([how, holdRemoved.runs, holdSlid.runs]).toEqual([how, 1, 1]) // released; the slid one stays with its node
      expectCode(() => removed.title, 'DEAD_INSTANCE')
      rm.c.transaction(() => { rm.root.todos.at(0).title = 'z' }) // the todo now at position 0
      expect([how, holdRemoved.runs]).toEqual([how, 1]) // never woken, nothing throws
      expect([how, holdSlid.runs, holdSlid.last]).toEqual([how, 2, 'z'])
    }
  })

  it('H7 36. an entry that gives a field a node born with an unknown $id, and an entry in which an instance stands: the occupant is replaced by the same rule', () => {
    const entry = (o: WeaponSpec & { id?: string }): any => ({
      ...(o.id ? { $id: o.id } : {}), name: o.name ?? 'axe', damage: o.damage ?? 10, grip: { color: 'red' }, runes: [{ power: 1 }, { power: 2 }, { power: 3 }],
      tags: ['a', 'b', 'c'], stats: { x: 1, y: 2 }, marks: ['m', 'n'], charms: { c1: { power: 5 }, c2: { power: 6 } },
    })
    const unknown = playerRig()
    const [damage, node] = [watch(unknown.c, () => unknown.root.weapon.damage), watch(unknown.c, () => unknown.root.weapon)]
    unknown.c.transaction(() => { unknown.root.weapon = entry({ id: 'ext:9:9' }) })
    expect(idOf(unknown.root.weapon)).toBe('ext:9:9')
    expect([damage.runs, node.runs]).toEqual([2, 2])
    unknown.c.transaction(() => { unknown.root.weapon = entry({ id: 'ext:9:10', damage: 11 }) })
    expect(damage.runs).toBe(3)
    // an instance inside an entry that reconciles the weapon in place: the grip place is replaced, the weapon stays
    const inside = playerRig()
    const weapon = inside.root.weapon
    const [color, grip, dmg] = [watch(inside.c, () => inside.root.weapon.grip.color), watch(inside.c, () => inside.root.weapon.grip), watch(inside.c, () => inside.root.weapon.damage)]
    inside.c.transaction(() => { inside.root.weapon = { ...entry({}), grip: inside.c.create(Grip, { color: 'red' }) } })
    expect(inside.root.weapon).toBe(weapon)
    expect([color.runs, grip.runs, dmg.runs]).toEqual([2, 2, 1])
    expect(byPath([])).toEqual([])
  })
})
