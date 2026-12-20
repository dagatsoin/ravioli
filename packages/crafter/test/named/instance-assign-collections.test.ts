/**
 * Assigning an instance, collections (spec/API.md section 5, "Assigning an instance", H5 to H8; choice 62, tests 27 to 36):
 * the things under a replaced node are matched by position (lists), by key (maps), by value (sets); a list is never matched
 * by element id. Each table row is one fresh rig, one reader per thing, one assignment; the numbers are the runs after it
 * (1: not woken). Written before the code: red until the walker guided by readers exists.
 */
import { idOf } from '../../src'
import { Board, byPath, rigOf, Todo, todo } from './fixtures'
import { assignWeapon, Grip, playerRig, watch, WeaponSpec } from './instance-assign-rig'

type Reader = [string, (root: any) => unknown]

/** One row: the readers, the instance assigned, the expected runs of each reader. */
function row(readers: Reader[], o: WeaponSpec, expected: number[], rigOptions: Parameters<typeof playerRig>[0] = {}): void {
  const { c, root } = playerRig(rigOptions)
  const ws = readers.map(([, read]) => watch(c, () => read(root)))
  assignWeapon(c, root, o)
  expect(Object.fromEntries(readers.map(([n], i) => [n, ws[i].runs]))).toEqual(Object.fromEntries(readers.map(([n], i) => [n, expected[i]])))
}

describe('H7 27. a list of primitives under the instance', () => {
  const readers: Reader[] = [
    ['at0', r => r.weapon.tags.at(0)], ['at1', r => r.weapon.tags.at(1)], ['at2', r => r.weapon.tags.at(2)],
    ['at5', r => r.weapon.tags.at(5)], ['length', r => r.weapon.tags.length], ['iteration', r => r.weapon.tags.toArray()],
    ['spread', r => [...r.weapon.tags]],
  ]
  it('equal arrays wake nobody', () => row(readers, {}, [1, 1, 1, 1, 1, 1, 1]))
  it('the value at i differs: at(i) and the iterations wake, not length', () => row(readers, { tags: ['a', 'X', 'c'] }, [1, 2, 1, 1, 1, 2, 2]))
  it('the position is gone (a shorter list): at(i), length and the iterations wake', () => row(readers, { tags: ['a', 'b'] }, [1, 1, 2, 1, 2, 2, 2]))
  it('a longer list: the new position, length and the iterations wake', () => row(readers, { tags: ['a', 'b', 'c', 'd', 'e', 'f'] }, [1, 1, 1, 2, 2, 2, 2]))
})

describe('H7 28. a list of models under the instance, by position', () => {
  const readers: Reader[] = [
    ['power0', r => r.weapon.runes.at(0).power], ['power1', r => r.weapon.runes.at(1).power], ['node0', r => r.weapon.runes.at(0)],
    ['eachPower', r => r.weapon.runes.toArray().map((x: any) => x.power)],
    ['ids', r => r.weapon.runes.toArray().map((x: any) => idOf(x))], ['nothing', r => r.weapon.runes.toArray().length],
    ['list', r => r.weapon.runes],
  ]
  it('equal content: only what reads a node itself, the ids, or nothing of the elements wakes', () =>
    row(readers, {}, [1, 1, 2, 1, 2, 2, 2]))
  it('one power differs: its reader and the iteration that reads the powers wake', () =>
    row(readers, { powers: [1, 9, 3] }, [1, 2, 2, 2, 2, 2, 2]))
  it('an empty list on both sides: the iterations see no position', () => {
    const { c, root } = playerRig({ weapon: { powers: [] } })
    const [ids, powers] = [watch(c, () => root.weapon.runes.toArray().map((x: any) => idOf(x))), watch(c, () => root.weapon.runes.toArray().map((x: any) => x.power))]
    assignWeapon(c, root, { powers: [] })
    expect([ids.runs, powers.runs]).toEqual([1, 1])
  })
})

describe('H7 29. a longer and a shorter list', () => {
  const readers: Reader[] = [
    ['p0', r => r.weapon.runes.at(0)?.power], ['p1', r => r.weapon.runes.at(1)?.power], ['p2', r => r.weapon.runes.at(2)?.power],
    ['p3', r => r.weapon.runes.at(3)?.power], ['length', r => r.weapon.runes.length],
  ]
  it('longer: the position beyond the old list and length wake', () => row(readers, { powers: [1, 2, 3, 4] }, [1, 1, 1, 2, 2]))
  it('shorter: the readers of the positions beyond the new list and length wake', () => row(readers.slice(0, 3).concat([readers[4]]), { powers: [1, 2] }, [1, 1, 2, 2]))
})

describe('H7 30. a map under the instance, by key', () => {
  const readers: Reader[] = [
    ['getX', r => r.weapon.stats.get('x')], ['getY', r => r.weapon.stats.get('y')], ['hasX', r => r.weapon.stats.has('x')],
    ['hasY', r => r.weapon.stats.has('y')], ['hasZ', r => r.weapon.stats.has('zz')], ['size', r => r.weapon.stats.size],
    ['keys', r => Array.from(r.weapon.stats.keys())],
  ]
  it('equal maps wake nobody', () => row(readers, {}, [1, 1, 1, 1, 1, 1, 1]))
  // `keys` is left out of this row on purpose: the table of H7 gives the order of a map "and what the order of that collection
  // carries today besides (the values of primitives)", so whether `keys()` stays calm when only a value differs is today's
  // behaviour, not a rule of this lot; it is not pinned either way.
  it('a value differs: get(k) wakes, has(k) and size do not', () => row(readers.slice(0, 6), { stats: { x: 1, y: 3 } }, [1, 2, 1, 1, 1, 1]))
  it('a key is gone: get, has, size and keys wake', () => row(readers, { stats: { x: 1 } }, [1, 2, 1, 2, 1, 2, 2]))
  it('another order is a difference of the keys only', () => row(readers, { stats: { y: 2, x: 1 } }, [1, 1, 1, 1, 1, 1, 2]))
  it('a map of models: get(k).power is read through, get(k) itself and has(k)', () => {
    const models: Reader[] = [
      ['power', r => r.weapon.charms.get('c1')?.power], ['node', r => r.weapon.charms.get('c1')], ['has', r => r.weapon.charms.has('c1')],
      ['size', r => r.weapon.charms.size],
    ]
    row(models, {}, [1, 2, 1, 1])
    row(models, { charms: { c1: 9, c2: 6 } }, [2, 2, 1, 1])
    row(models, { charms: { c2: 6 } }, [2, 2, 2, 2])
  })
})

describe('H7 31. a set under the instance, by value', () => {
  const readers: Reader[] = [
    ['hasM', r => r.weapon.marks.has('m')], ['hasQ', r => r.weapon.marks.has('q')], ['size', r => r.weapon.marks.size],
    ['iteration', r => Array.from(r.weapon.marks)],
  ]
  it('equal sets wake nobody', () => row(readers, {}, [1, 1, 1, 1]))
  it('one more value: size and the iteration wake', () => row(readers, { marks: ['m', 'n', 'o'] }, [1, 1, 2, 2]))
  it('a value replaced by another: has, and the iteration, not size', () => row(readers, { marks: ['m', 'q'] }, [1, 2, 1, 2]))
  it('another order: the iteration only', () => row(readers, { marks: ['n', 'm'] }, [1, 1, 1, 2]))
})

describe('H8 32. handed over in the collections', () => {
  it('after an equal replacement, a write of the same thing of the new node wakes the readers of that thing', () => {
    const { c, root } = playerRig()
    const rune = watch(c, () => root.weapon.runes.at(0).power)
    const tags = watch(c, () => root.weapon.tags.length)
    const stat = watch(c, () => root.weapon.stats.get('x'))
    const mark = watch(c, () => root.weapon.marks.has('z'))
    const charm = watch(c, () => root.weapon.charms.get('c1').power)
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

  it('H7 33. list.set(i, instance): the reader of at(i).title wakes only if the title differs, the reader of at(i) and the iteration of the ids wake; the patches are remove then add', () => {
    for (const [title, wakes] of [['t1', 1], ['T', 2]] as const) {
      const { c, root, batches } = boardOf(['t0', 't1', 't2'])
      const readers = [
        watch(c, () => root.todos.at(1).title), watch(c, () => root.todos.at(1)), watch(c, () => root.todos.toArray().map((t: any) => idOf(t))),
        watch(c, () => root.todos.at(0).title), watch(c, () => root.todos.length),
      ]
      c.transaction(() => { root.todos.set(1, c.create(Todo, todo(title))) })
      expect(readers.map(r => r.runs)).toEqual([wakes, 2, 2, 1, 1])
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
      c.transaction(() => { root.byKey.set('k1', c.create(Todo, todo(title))) })
      expect(readers.map(r => r.runs)).toEqual([wakes, 2, 1, 1])
      expect(batches[0].patches.map((p: any) => p.op)).toEqual(['remove', 'add'])
    }
  })

  it('H6 (pending Daniel) 35. shift(): the element that comes to position 0 takes the readers of the dead one; at(1).title, whose old occupant is alive, wakes', () => {
    const same = boardOf(['same', 'same', 'same'])
    const [at0, at1, length] = [watch(same.c, () => same.root.todos.at(0).title), watch(same.c, () => same.root.todos.at(1).title), watch(same.c, () => same.root.todos.length)]
    same.c.transaction(() => { same.root.todos.shift() })
    expect([at0.runs, at1.runs, length.runs]).toEqual([1, 2, 2])
    const diff = boardOf(['a', 'b', 'c'])
    const d0 = watch(diff.c, () => diff.root.todos.at(0).title)
    diff.c.transaction(() => { diff.root.todos.shift() })
    expect([d0.runs, d0.last]).toEqual([2, 'b'])
    // the element that came to position 0 is the one the reader reads from now on
    same.c.transaction(() => { same.root.todos.at(0).title = 'z' })
    expect([at0.runs, at0.last]).toEqual([2, 'z'])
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
    expect([damage.runs, node.runs]).toEqual([1, 2])
    unknown.c.transaction(() => { unknown.root.weapon = entry({ id: 'ext:9:10', damage: 11 }) })
    expect(damage.runs).toBe(2)
    // an instance inside an entry that reconciles the weapon in place: the grip place is replaced, the weapon stays
    const inside = playerRig()
    const weapon = inside.root.weapon
    const [color, grip, dmg] = [watch(inside.c, () => inside.root.weapon.grip.color), watch(inside.c, () => inside.root.weapon.grip), watch(inside.c, () => inside.root.weapon.damage)]
    inside.c.transaction(() => { inside.root.weapon = { ...entry({}), grip: inside.c.create(Grip, { color: 'red' }) } })
    expect(inside.root.weapon).toBe(weapon)
    expect([color.runs, grip.runs, dmg.runs]).toEqual([1, 2, 1])
    expect(byPath([])).toEqual([])
  })
})
