/**
 * Assigning an instance, the holders of a node (spec/API.md section 5, "Assigning an instance", H5 to H12; choice 62, tests 56 to
 * 65, added by decision B of Daniel, 2026-12-20). A holder is a reader whose node comes from a plain variable that a parent
 * reader, created before it, refreshes (`holder` of the rig): it is handed over to the new node and wakes only if a thing it
 * reads differs, a place read on the held node waking it. Public API only. Written before the code.
 */
import { getSnapshot, idOf, isAlive, list, model, str } from '../../src'
import { Board, expectCode, replicaOf, rigOf, Todo, todo, feed } from './fixtures'
import {
  abcBoard, listScenarios, titleHolder, assignWeapon, Holder, holder, playerRig, playerWire, Player, rigFromWire, runsOf, Weapon, weaponInput, weaponWire, watch,
} from './instance-assign-rig'

describe('H1 and H4 56. plain data and a snapshot are merged in place', () => {
  it('H4 56. the same node, the readers of the field do not wake, the reader of a changed leaf does, a holder keeps a live node (pin of choice 55)', () => {
    for (const kind of ['plain', 'snapshot']) {
      const { c, root } = playerRig()
      const node = root.weapon
      const field = watch(c, () => root.weapon)
      const damage = watch(c, () => root.weapon.damage)
      const name = watch(c, () => root.weapon.name)
      const hold = holder(c, () => root.weapon, w => w.damage)
      c.transaction(() => {
        if (kind === 'plain') root.weapon = weaponInput({ damage: 11 })
        else root.weapon = { ...getSnapshot(root.weapon), damage: 11 }
      })
      expect([kind, root.weapon === node, isAlive(node)]).toEqual([kind, true, true])
      expect([kind, field.runs, name.runs]).toEqual([kind, 1, 1])
      expect([kind, damage.runs, hold.runs, hold.last]).toEqual([kind, 2, 2, 11])
    }
  })
})

describe('H7 57. a holder that reads a place of the node it holds wakes at every replacement', () => {
  it('H7 57. held.grip.color, held.grip, held.tags.length, held.runes.at(0).power, held.charms.get, getSnapshot(held), idOf(held) wake; held.damage and held.name do not', () => {
    const { c, root } = playerRig()
    const reads: Array<[string, (w: any) => unknown, boolean]> = [
      ['grip.color', w => w.grip.color, true], ['grip', w => w.grip, true], ['tags.length', w => w.tags.length, true],
      ['runes.at(0).power', w => w.runes.at(0).power, true], ['charms.get', w => w.charms.get('c1').power, true],
      ['getSnapshot', w => getSnapshot(w), true], ['idOf', w => idOf(w), true], ['damage', w => w.damage, false], ['name', w => w.name, false],
    ]
    const hs = reads.map(([, read]) => holder(c, () => root.weapon, read))
    assignWeapon(c, root)
    expect(Object.fromEntries(reads.map(([n], i) => [n, hs[i].runs]))).toEqual(Object.fromEntries(reads.map(([n, , w]) => [n, w ? 2 : 1])))
  })
})

describe('H12 58. the parent runs before the holder it feeds', () => {
  it('H12 58. created after its parent, the holder reads the new node and nothing throws; created before its parent, it reads the dead node: DEAD_INSTANCE to onError', () => {
    const errors: any[] = []
    const { c, root } = rigFromWire(Player, playerWire(), { onError: e => errors.push(e) })
    const after = holder(c, () => root.weapon, w => w.damage)
    let held: any = root.weapon
    const before = watch(c, () => held.damage) // created before its parent
    c.autorun(() => { held = root.weapon })
    const s = assignWeapon(c, root, { damage: 11 })
    expect([after.runs, after.last]).toEqual([2, 11])
    expect(before.runs).toBe(2)
    expect(errors).toHaveLength(1)
    expect(errors[0].code).toBe('DEAD_INSTANCE')
    expect(held).toBe(s)
  })
})

describe('H3 59. through a reference', () => {
  it('H3 59. the reader of root.fav.damage wakes because the reference becomes null; a plain reference refuses the step; a reference written to the new node in the same step wakes its reader with the new value', () => {
    const { c, root } = playerRig({ fav: 'w' })
    const fav = watch(c, () => root.fav?.damage)
    assignWeapon(c, root, { damage: 10 })
    expect([fav.runs, fav.last]).toEqual([2, undefined])
    const kept = playerRig({ fav: 'w' })
    const k = watch(kept.c, () => kept.root.fav?.damage)
    kept.c.transaction(() => { const n = kept.c.create(Weapon, weaponInput({ damage: 12 })); kept.root.weapon = n; kept.root.fav = n })
    expect([k.runs, k.last]).toEqual([2, 12])
    const strict = rigFromWire(Holder, { $id: 'h', weapon: weaponWire('w'), spare: null, must: { $ref: 'w' } })
    expectCode(() => strict.c.transaction(() => { strict.root.weapon = strict.c.create(Weapon, weaponInput()) }), 'DANGLING_REFERENCE')
  })
})

describe('H10 60 and 61. computed values', () => {
  it('H10 60. through a computed that returns the node: the reader of cw.get().damage wakes at every replacement', () => {
    const { c, root } = playerRig()
    const cw = c.computed(() => root.weapon)
    const reader = watch(c, () => cw.get().damage)
    assignWeapon(c, root)
    expect(reader.runs).toBe(2)
    assignWeapon(c, root, { damage: 3 })
    expect([reader.runs, reader.last]).toEqual([3, 3])
  })

  it('H10 61. a computed that holds the node: its dependents wake only if a thing it read differs; its next get() throws DEAD_INSTANCE while its closure is the old node, and gives the new value once the variable it reads was refreshed', () => {
    const { c, root } = playerRig()
    let refreshed: any
    c.autorun(() => { refreshed = root.weapon })
    const comp = c.computed(() => refreshed.damage * 2)
    const dependent = watch(c, () => comp.get())
    let stale: any = root.weapon
    const compStale = c.computed(() => stale.damage * 2)
    expect(compStale.get()).toBe(20)
    const s = assignWeapon(c, root)
    expect(dependent.runs).toBe(1) // equal values: not woken
    expect(comp.get()).toBe(20)
    expectCode(() => compStale.get(), 'DEAD_INSTANCE')
    stale = root.weapon
    expect(compStale.get()).toBe(20)
    c.transaction(() => { s.damage = 7 })
    expect([dependent.runs, dependent.last]).toEqual([2, 14])
  })
})

describe('H6 62 and 63. a map value and a model field under a list element are places', () => {
  it('H6 62. after map.set(k, instance) of equal content the reader of get(k).title wakes, has(k) and size do not', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], byKey: { k1: todo('x') } } as any, { inverse: true })
    const [title, has, size] = [watch(c, () => root.byKey.get('k1').title), watch(c, () => root.byKey.has('k1')), watch(c, () => root.byKey.size)]
    c.transaction(() => { root.byKey.set('k1', c.create(Todo, todo('x'))) })
    expect([title.runs, has.runs, size.runs]).toEqual([2, 1, 1])
  })

  it('H6 63. todos.at(0).author.name wakes when todos.at(0).author is assigned an instance of equal name, and when position 0 gets another todo', () => {
    const Person = model('Person', { name: str })
    const Card = model('Card', { title: str, author: Person })
    const Desk = model('Desk', { cards: list(Card) })
    const wire = (): any => ({
      $id: 'd',
      cards: { $list: ['c0', 'c1'].map(id => ({ $id: id, value: { $id: id, title: id, author: { $id: `a${id}`, name: 'ann' } } })) },
    })
    const a = rigFromWire(Desk, wire())
    const name = watch(a.c, () => a.root.cards.at(0).author.name)
    a.c.transaction(() => { a.root.cards.at(0).author = a.c.create(Person, { name: 'ann' }) })
    expect(name.runs).toBe(2)
    const b = rigFromWire(Desk, wire())
    const name2 = watch(b.c, () => b.root.cards.at(0).author.name)
    b.c.transaction(() => { b.root.cards.set(0, b.c.create(Card, { title: 'n', author: { name: 'ann' } })) })
    expect(name2.runs).toBe(2)
  })
})

describe('H16 64. a replica', () => {
  it('H16 64. the holders of the replica wake as those of the source, and are handed over', () => {
    for (const [o, expected] of [[{}, [1, 1]], [{ damage: 11 }, [2, 1]], [{ damage: 11, color: 'blue' }, [2, 2]]] as const) {
      const src = playerRig()
      const rep = replicaOf(Player, src.c)
      const mk = (c: any, root: any): any[] => [holder(c, () => root.weapon, w => w.damage), holder(c, () => root.weapon.grip, g => g.color)]
      const [sh, rh] = [mk(src.c, src.root), mk(rep, rep.root)]
      const s = assignWeapon(src.c, src.root, o)
      feed(rep, src.batches[0])
      expect(runsOf(sh)).toEqual(expected)
      expect(runsOf(rh)).toEqual(expected)
      src.c.transaction(() => { s.damage = 50; s.grip.color = 'pink' })
      feed(rep, src.batches[1])
      expect(runsOf(rh)).toEqual(runsOf(sh))
      expect([rh[0].last, rh[1].last]).toEqual([50, 'pink'])
    }
  })
})

describe('H14 65. refused and abandoned', () => {
  it('H14 65. a holder is still a reader of the old node, which is alive; nothing was handed over', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const hold = holder(c, () => root.weapon, w => w.damage)
    expect(() => c.transaction(() => { root.weapon = c.create(Weapon, weaponInput({ damage: 99 })); throw new Error('boom') })).toThrow('boom')
    expect([hold.runs, batches.length, isAlive(old)]).toEqual([1, 0, true])
    c.transaction(() => { old.damage = 5 })
    expect([hold.runs, hold.last]).toEqual([2, 5])
  })
})

// ---- tests 69 to 72 and 74: "Arbitration of the review of the walker", point 1: a pair of a list is named by the neighbours ----

/** Holders of `a`, `b`, `c` (closures nobody refreshes: nothing throws); returns what each was told. */
const abcHolders = (c: any, root: any): { told: number }[] => [0, 1, 2].map(i => titleHolder(c, root.todos.at(i)))
const toldOf = (hs: { told: number }[]): number[] => hs.map(h => h.told)

describe('H9 69. a pair of a list is named by the neighbours, not by the index', () => {
  it('H9 69. unshift(t) then replaceAt(3, s) pairs c with s: equal titles, the holder of c is not told, a write of s.title tells it; another title, told at the commit; the readers of at(0), at(1), at(2) wake', () => {
    const equal = abcBoard()
    const hs = abcHolders(equal.c, equal.root)
    const readers = [0, 1, 2].map(i => watch(equal.c, () => equal.root.todos.at(i)))
    const s = listScenarios.pair69(equal.c, equal.root, 'c')
    expect(equal.root.todos.toArray().map((x: any) => x.title)).toEqual(['t', 'a', 'b', 'c'])
    expect(toldOf(hs)).toEqual([0, 0, 0]) // c is paired with s: handed over, not told
    expect(readers.map(r => r.runs)).toEqual([2, 2, 2]) // H6: by index
    equal.c.transaction(() => { s.title = 'z' })
    expect(toldOf(hs)).toEqual([0, 0, 1])

    const other = abcBoard()
    const hs2 = abcHolders(other.c, other.root)
    listScenarios.pair69(other.c, other.root, 'C')
    expect(toldOf(hs2)).toEqual([0, 0, 1]) // told at the commit: the title differs
  })
})

describe('H9 70. b and c removed, t at the head, s after a', () => {
  it('H9 70. the holder of b is paired with s, the holder of c is released (a write of s.title does not tell it)', () => {
    const { c, root } = abcBoard()
    const hs = abcHolders(c, root)
    const s = listScenarios.pair70(c, root, 'b')
    expect(root.todos.toArray().map((x: any) => x.title)).toEqual(['t', 'a', 'b'])
    expect(toldOf(hs)).toEqual([0, 0, 0])
    c.transaction(() => { s.title = 'z' })
    expect(toldOf(hs)).toEqual([0, 1, 0]) // b follows s; c, released, is never told
    c.transaction(() => { root.todos.at(2).title = 'zz' })
    expect(hs[2].told).toBe(0)
  })
})

describe('H9 71. shift(), shift(), push(x)', () => {
  it('H9 71. no pair: the holders of a and b are released, though x sits at the index b had', () => {
    const { c, root } = abcBoard()
    const hs = abcHolders(c, root)
    const s = listScenarios.none71(c, root, 'b')
    expect(toldOf(hs)).toEqual([0, 0, 0])
    c.transaction(() => { s.title = 'z' })
    expect(toldOf(hs)).toEqual([0, 0, 0])
    c.transaction(() => { root.todos.at(0).title = 'zz' }) // c stays with its node
    expect(toldOf(hs)).toEqual([0, 0, 1])
  })
})

describe('H9 72. the limit: an anchor that moved', () => {
  it('H9 72. (pin) reverse() then replaceAt(1, s) makes no pair: the holder of b is released', () => {
    const { c, root } = abcBoard()
    const hs = abcHolders(c, root)
    const s = listScenarios.limit72(c, root, 'b')
    expect(root.todos.toArray().map((x: any) => x.title)).toEqual(['c', 'b', 'a'])
    expect(toldOf(hs)).toEqual([0, 0, 0])
    c.transaction(() => { s.title = 'z' })
    expect(toldOf(hs)).toEqual([0, 0, 0])
  })
})

describe('H16 74. a replica pairs as the source does', () => {
  it('H16 74. fed with the batches of 69 and of 70, its holders are told as those of the source', () => {
    for (const [name, title, afterCommit, afterWrite] of [
      ['pair69', 'c', [0, 0, 0], [0, 0, 1]], ['pair70', 'b', [0, 0, 0], [0, 1, 0]], ['pair69', 'C', [0, 0, 1], [0, 0, 1]],
    ] as const) {
      const src = abcBoard()
      const rep = replicaOf(Board, src.c)
      const sh = abcHolders(src.c, src.root)
      const rh = abcHolders(rep, rep.root)
      const s = listScenarios[name](src.c, src.root, title)
      feed(rep, src.batches[0])
      expect([name, toldOf(sh)]).toEqual([name, afterCommit])
      expect([name, toldOf(rh)]).toEqual([name, afterCommit])
      src.c.transaction(() => { s.title = 'z' })
      feed(rep, src.batches[1])
      expect([name, toldOf(sh)]).toEqual([name, afterWrite])
      expect([name, toldOf(rh)]).toEqual([name, afterWrite])
    }
  })
})
