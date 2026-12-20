/**
 * Assigning an instance: replacement and the descent guided by readers (spec/API.md section 5, rules H1 to H22; choice 62,
 * tests 1 to 26, as amended by decision B of Daniel, 2026-12-20). `player.weapon = sword`, `sword` from `create`: the instance
 * takes the place; every reader that read the place wakes (decision B, even with equal values); a holder of the old node (a
 * variable, a closure, a prop, refreshed by a parent reader: the `holder` helper of the rig) wakes only if a value it reads
 * differs, and is handed over to the new node. Reading a dead instance always throws `DEAD_INSTANCE`. Public API only; rig and
 * models in `instance-assign-rig.ts`. Each title starts with the rule it pins (H1, ...); "(pin)" is a rule that holds today as
 * well. Written before the code: the tests of the hand-over are red until the walker is amended.
 */
import { getSnapshot, idOf, isAlive } from '../../src'
import { expectCode } from './fixtures'
import {
  assignWeapon, Gauge, Gear, Holder, holder, kitRig, Mark, Player, playerRig, playerWire, rigFromWire, runsOf, Socket, Weapon,
  weaponInput, weaponReaders, WeaponSpec, watch, weaponWire,
} from './instance-assign-rig'
import { Kit, kitWire, gearWire } from './instance-assign-rig'
import { createContainer, custom, list, model, num, reference, str } from '../../src'

// 1
describe('H1 and H2: the node, and the old node', () => {
  it('H1 1. the instance given is the node of the field: the same object, the id of its creation, alive; the old node and its subtree are dead', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const [grip, rune] = [old.grip, old.runes.at(0)]
    let s: any
    c.transaction(() => { s = c.create(Weapon, weaponInput({ name: 'sword' })); root.weapon = s })
    expect(root.weapon).toBe(s)
    expect(idOf(s)).toBe('o:1:0')
    expect(isAlive(s)).toBe(true)
    expect(s.name).toBe('sword')
    for (const dead of [old, grip, rune]) expect(isAlive(dead)).toBe(false)
    expectCode(() => old.name, 'DEAD_INSTANCE')
    expectCode(() => grip.color, 'DEAD_INSTANCE')
    expectCode(() => rune.power, 'DEAD_INSTANCE')
    expect(batches).toHaveLength(1)
  })

  it('H1 2. (pin) equal content still replaces: another id, one batch, one batch number', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const s = assignWeapon(c, root)
    expect(root.weapon).toBe(s)
    expect(idOf(s)).not.toBe('w')
    expect(isAlive(old)).toBe(false)
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
    expect(c.batchId).toBe(1)
  })

  it('H4 3. (pin) the same instance assigned again is not a change', () => {
    const { c, root, batches } = playerRig()
    const w = watch(c, () => root.weapon.damage)
    c.transaction(() => { root.weapon = root.weapon })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(w.runs).toBe(1)
  })

  it('H4 4. an instance that sat elsewhere is moved in: its old place is vacated, its own readers stay with it, the occupant dies', () => {
    const { c, root } = playerRig({ spare: { damage: 30 } })
    const [old, sp] = [root.weapon, root.spare]
    const closure = watch(c, () => sp.damage)
    const spare = watch(c, () => root.spare)
    const deep = watch(c, () => root.weapon.damage)
    c.transaction(() => { root.weapon = root.spare })
    expect(root.weapon).toBe(sp)
    expect(root.spare).toBeNull()
    expect(idOf(sp)).toBe('s')
    expect(isAlive(old)).toBe(false)
    expect(closure.runs).toBe(1) // not woken by the move
    expect(spare.runs).toBe(2)
    expect(deep.runs).toBe(2) // 10 against 30
    c.transaction(() => { sp.damage = 31 })
    expect(closure.runs).toBe(2) // its own reader stayed with it
    expect(deep.runs).toBe(3)
    // the occupant that dies and the moved instance have equal values: the place is replaced like any other, so the reader of
    // root.weapon.damage wakes (decision B); a holder of the old weapon is not woken and is handed over to the moved instance,
    // whose own holders stay with it
    const eq = playerRig({ spare: {} })
    const moved = eq.root.spare
    const w2 = watch(eq.c, () => eq.root.weapon.damage)
    const hold = holder(eq.c, () => eq.root.weapon, w => w.damage)
    const own = watch(eq.c, () => moved.damage)
    eq.c.transaction(() => { eq.root.weapon = eq.root.spare })
    expect(w2.runs).toBe(2)
    expect([hold.runs, own.runs]).toEqual([1, 1])
    expect(hold.held()).toBe(moved)
    eq.c.transaction(() => { moved.damage = 7 })
    expect([hold.runs, hold.last, own.runs]).toEqual([2, 7, 2])
  })
})

describe('H3: references to the old node', () => {
  it('H3 5. a plain reference to the old node refuses the step, a nullify reference becomes null and wakes its reader, a reference to the new node written in the same step is kept', () => {
    const strict = rigFromWire(Holder, { $id: 'h', weapon: weaponWire('w'), spare: null, must: { $ref: 'w' } })
    const old = strict.root.weapon
    expectCode(() => strict.c.transaction(() => { strict.root.weapon = strict.c.create(Weapon, weaponInput()) }), 'DANGLING_REFERENCE')
    expect(strict.root.weapon).toBe(old)
    expect(isAlive(old)).toBe(true)
    expect(strict.batches).toHaveLength(0)
    let s: any
    strict.c.transaction(() => { s = strict.c.create(Weapon, weaponInput()); strict.root.weapon = s; strict.root.must = s })
    expect(strict.root.must).toBe(s)
    expect(strict.batches).toHaveLength(1)

    const { c, root, batches } = playerRig({ fav: 'w' })
    const fav = watch(c, () => root.fav)
    expect(root.fav).toBe(root.weapon)
    const created = assignWeapon(c, root)
    expect(root.fav).toBeNull() // never redirected to the new node
    expect(fav.runs).toBe(2)
    expect(batches[0].patches).toContainEqual({ op: 'replace', path: '/fav', value: null })

    const kept = playerRig({ fav: 'w' })
    let n: any
    kept.c.transaction(() => { n = kept.c.create(Weapon, weaponInput()); kept.root.weapon = n; kept.root.fav = n })
    expect(kept.root.fav).toBe(n)
    expect(created).toBe(root.weapon)
  })

  it('H3 5b. a reference to the old node is refused or nullified, never redirected: the nullified field stays null after later steps', () => {
    const { c, root } = playerRig({ fav: 'w' })
    const s = assignWeapon(c, root)
    c.transaction(() => { root.weapon.damage = 99 })
    expect(root.fav).toBeNull()
    expect(root.weapon).toBe(s)
  })
})

describe('H2: nothing passes from the old node but readers', () => {
  it('H2 6. its custom objects are unsubscribed, those of the instance were subscribed once, the opaque value is the one of the instance', () => {
    const { c, root } = kitRig()
    const [oldGauge, oldSock] = [root.gear.gauge as Gauge, root.gear.sock as Socket]
    expect(oldGauge.listeners.size).toBe(1)
    let s: any
    c.transaction(() => {
      s = c.create(Gear, {
        cfg: { a: 1 }, cfgC: { a: 1 }, gauge: { $custom: 'Gauge', state: { n: 4 } }, born: new Date(1000), lead: { $ref: 'm1' },
      })
      expect((s.gauge as Gauge).listeners.size).toBe(1) // subscribed when it was created
      root.gear = s
    })
    expect(oldGauge.listeners.size).toBe(0)
    expect((s.gauge as Gauge).listeners.size).toBe(1)
    expect((s.gauge as Gauge).subscribeCalls).toBe(1)
    expect((s.gauge as Gauge).n).toBe(4) // the state of the instance, not the one of the old node
    expect(root.gear.sock).toBe(s.sock)
    expect(root.gear.sock).not.toBe(oldSock)
  })
})

describe('H6: a place that holds a node, then another', () => {
  it('H6 7. the old node attached again in the same step moved: it is alive, and a reader through the field wakes even with equal values', () => {
    const { c, root } = playerRig()
    const old = root.weapon
    const deep = watch(c, () => root.weapon.damage)
    const spare = watch(c, () => root.spare)
    const closure = watch(c, () => old.damage)
    c.transaction(() => { const s = c.create(Weapon, weaponInput()); root.weapon = s; root.spare = old })
    expect(isAlive(old)).toBe(true)
    expect(root.spare).toBe(old)
    expect(idOf(old)).toBe('w')
    expect(deep.runs).toBe(2)
    expect(spare.runs).toBe(2)
    expect(closure.runs).toBe(1)
  })
})

describe('H5: which readers wake', () => {
  it('H5 8. (pin) equal content: every reader that read the field wakes once, whatever it read through it (decision B)', () => {
    const { c, root } = playerRig()
    const r = weaponReaders(c, root)
    assignWeapon(c, root)
    expect(runsOf(r)).toEqual([2, 2, 2, 2, 2])
  })

  it('H5 9. one leaf differs, on holders (one per node held: the weapon for damage and name, the grip for color, the rune at position 0 for power): its holder wakes once, the others do not', () => {
    const cases: Array<[WeaponSpec, number[]]> = [
      [{ damage: 11 }, [2, 1, 1, 1]],
      [{ name: 'sword' }, [1, 2, 1, 1]],
      [{ color: 'blue' }, [1, 1, 2, 1]],
      [{ powers: [9, 2, 3] }, [1, 1, 1, 2]],
      [{ powers: [1, 9, 3] }, [1, 1, 1, 1]], // the position 1 is held by nobody
    ]
    for (const [o, runs] of cases) {
      const { c, root } = playerRig()
      const hs = [
        holder(c, () => root.weapon, w => w.damage),
        holder(c, () => root.weapon, w => w.name),
        holder(c, () => root.weapon.grip, g => g.color),
        holder(c, () => root.weapon.runes.at(0), r => r.power),
      ]
      assignWeapon(c, root, o)
      expect(hs.map(h => h.runs)).toEqual(runs)
    }
  })

  it('H5 10. everything differs: every reader wakes once, in the order of creation of the observers', () => {
    const { c, root } = playerRig()
    const order: string[] = []
    const names = ['field', 'damage', 'name', 'color', 'power']
    const reads: Array<() => unknown> = [
      () => root.weapon, () => root.weapon.damage, () => root.weapon.name, () => root.weapon.grip.color, () => root.weapon.runes.at(0).power,
    ]
    const runs = reads.map((read, i) => {
      const w = { runs: 0 }
      c.autorun(() => { w.runs++; read(); if (w.runs > 1) order.push(names[i]) })
      return w
    })
    assignWeapon(c, root, { name: 'sword', damage: 99, color: 'blue', powers: [7, 8, 9] })
    expect(runs.map(r => r.runs)).toEqual([2, 2, 2, 2, 2])
    expect(order).toEqual(names)
  })

  it('H6 11. a reader that only tests the field (root.weapon ? 1 : 0) or shows it reads the node itself: it wakes', () => {
    const { c, root } = playerRig()
    const test = watch(c, () => (root.weapon ? 1 : 0))
    const show = watch(c, () => String(root.weapon !== null))
    const both = watch(c, () => { void root.weapon; return root.name })
    assignWeapon(c, root)
    expect([test.runs, show.runs, both.runs]).toEqual([2, 2, 2])
  })

  it('H8 12. on holders: a holder that was not woken is a reader of the new node (a later write of sword.damage wakes it, and it reads 99 through the variable its parent refreshed); a holder that was woken reads the new value', () => {
    const { c, root } = playerRig()
    const damage = holder(c, () => root.weapon, w => w.damage)
    const name = holder(c, () => root.weapon, w => w.name)
    const s = assignWeapon(c, root, { name: 'sword' })
    expect([damage.runs, name.runs]).toEqual([1, 2])
    expect(name.last).toBe('sword')
    expect(damage.held()).toBe(s)
    c.transaction(() => { s.damage = 99 })
    expect(damage.runs).toBe(2)
    expect(damage.last).toBe(99)
    expect(name.runs).toBe(2)
    c.transaction(() => { s.name = 'dagger' })
    expect(name.last).toBe('dagger')
    expect(name.runs).toBe(3)
  })
})

describe('H13: nothing happens before the root commit; the net values decide', () => {
  it('H5 13. written before and after the assignment in one step: the net values decide for a holder; the reader through the field wakes in the three cases', () => {
    const a = playerRig()
    const ra = watch(a.c, () => root(a).weapon.damage)
    const ha = holder(a.c, () => root(a).weapon, w => w.damage)
    a.c.transaction(() => { const old = a.root.weapon; old.damage = 50; const s = a.c.create(Weapon, weaponInput()); a.root.weapon = s })
    expect(ha.runs).toBe(1) // 10 before the step, 10 after
    expect(ra.runs).toBe(2)
    const b = playerRig()
    const rb = watch(b.c, () => root(b).weapon.damage)
    const hb = holder(b.c, () => root(b).weapon, w => w.damage)
    b.c.transaction(() => { const s = b.c.create(Weapon, weaponInput()); b.root.weapon = s; s.damage = 99 })
    expect(hb.runs).toBe(2)
    expect(hb.last).toBe(99)
    expect(rb.runs).toBe(2)
    expect(rb.last).toBe(99)
    const d = playerRig()
    const rd = watch(d.c, () => root(d).weapon.damage)
    const hd = holder(d.c, () => root(d).weapon, w => w.damage)
    d.c.transaction(() => { const old = d.root.weapon; old.damage = 99; d.root.weapon = d.c.create(Weapon, weaponInput({ damage: 99 })) })
    expect(hd.runs).toBe(2) // 10 before the step, 99 after
    expect(rd.runs).toBe(2)
  })

  it('H13 14. two assignments in one step: the old node is compared with the last instance; the first one is dead', () => {
    const { c, root, batches } = playerRig()
    const damage = watch(c, () => root.weapon.damage)
    const hold = holder(c, () => root.weapon, w => w.damage)
    const field = watch(c, () => root.weapon)
    let a: any
    let b: any
    let idA = ''
    let idB = ''
    c.transaction(() => {
      a = c.create(Weapon, weaponInput({ damage: 20 }))
      idA = idOf(a) // idOf of a dead node throws DEAD_INSTANCE: read it before the death
      root.weapon = a
      b = c.create(Weapon, weaponInput({ damage: 10 }))
      idB = idOf(b)
      root.weapon = b
    })
    expect(root.weapon).toBe(b)
    expect(isAlive(a)).toBe(false)
    expect(idB).not.toBe(idA)
    expect(damage.runs).toBe(2) // the reader of the place wakes
    expect(hold.runs).toBe(1) // a holder of the old weapon is compared with the last instance: 10 and 10
    expect(field.runs).toBe(2)
    expect(batches).toHaveLength(1)
  })

  it('H13 15. assigned, then the old node put back: no batch, nobody woken, the instance is dead', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const readers = weaponReaders(c, root)
    let s: any
    c.transaction(() => { s = c.create(Weapon, weaponInput({ damage: 99 })); root.weapon = s; root.weapon = old })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(runsOf(readers)).toEqual([1, 1, 1, 1, 1])
    expect(root.weapon).toBe(old)
    expect(isAlive(s)).toBe(false)
  })

  it('H9 16a. a holder of the old node whose values are equal is not woken and nothing throws; a later write of the new node wakes it', () => {
    const { c, root } = playerRig()
    const hold = holder(c, () => root.weapon, w => w.damage)
    const s = assignWeapon(c, root, { damage: 10 })
    expect(hold.runs).toBe(1)
    c.transaction(() => { s.damage = 12 })
    expect([hold.runs, hold.last]).toEqual([2, 12])
  })

  it('H12 16b. a reader that still holds the old node when it is woken (a closure that nobody refreshes) throws DEAD_INSTANCE as the error of an observer: at the replacement when damage differs, at the later write when it was equal; to onError, or rethrown to the caller of the step whose commit stands; it never wakes again', () => {
    for (const equal of [false, true]) {
      const errors: any[] = []
      const { c, root, batches } = rigFromWire(Player, playerWire(), { onError: e => errors.push(e) })
      const old = root.weapon
      const closure = watch(c, () => old.damage)
      const s = assignWeapon(c, root, { damage: equal ? 10 : 11 })
      expect(root.weapon).toBe(s) // the commit stands
      expect(batches).toHaveLength(1)
      if (equal) {
        expect([closure.runs, errors.length]).toEqual([1, 0]) // handed over, not woken
        c.transaction(() => { s.damage = 12 })
      }
      expect([closure.runs, errors.length]).toEqual([2, 1])
      expect(errors[0].code).toBe('DEAD_INSTANCE')
      c.transaction(() => { s.damage = 13 })
      expect([closure.runs, errors.length]).toEqual([2, 1]) // no source kept: it never wakes again
    }
    // without onError the error is rethrown to the caller of the step, once every observer has run; the commit stands
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const closure = watch(c, () => old.damage)
    const other = watch(c, () => root.weapon.name)
    expectCode(() => assignWeapon(c, root, { damage: 11, name: 'sword' }), 'DEAD_INSTANCE')
    expect(isAlive(old)).toBe(false)
    expect(root.weapon.damage).toBe(11)
    expect(batches).toHaveLength(1)
    expect([closure.runs, other.runs]).toEqual([2, 2]) // the others ran
  })

  it('H10 16c. (pin) a computed over the old node by closure throws DEAD_INSTANCE at its next get(), equal values or not', () => {
    for (const damage of [10, 11]) {
      const { c, root } = playerRig()
      const old = root.weapon
      const comp = c.computed(() => old.damage)
      expect(comp.get()).toBe(10)
      assignWeapon(c, root, { damage })
      expectCode(() => comp.get(), 'DEAD_INSTANCE')
    }
  })

  it('H6 17. a nullable field: a node to null, null to a node and a node to a node (equal values included, decision B) wake the readers through it', () => {
    const read = (r: any): unknown => (r.root.spare ? r.root.spare.damage : -1)
    const nn = playerRig({ spare: {} })
    const w1 = watch(nn.c, () => read(nn))
    nn.c.transaction(() => { nn.root.spare = nn.c.create(Weapon, weaponInput()) })
    expect(w1.runs).toBe(2)
    const toNull = playerRig({ spare: {} })
    const w2 = watch(toNull.c, () => read(toNull))
    toNull.c.transaction(() => { toNull.root.spare = null })
    expect([w2.runs, w2.last]).toEqual([2, -1])
    const fromNull = playerRig()
    const w3 = watch(fromNull.c, () => read(fromNull))
    fromNull.c.transaction(() => { fromNull.root.spare = fromNull.c.create(Weapon, weaponInput()) })
    expect([w3.runs, w3.last]).toEqual([2, 10])
  })

  it('H2 18. a nested node: the readers through root.weapon.grip.color and of root.weapon.grip wake (decision B); a holder of the old grip is paired with the new grip; a grip moved out of the old weapon in the same step is alive with its readers, and the reader through it wakes', () => {
    const { c, root } = playerRig()
    const color = watch(c, () => root.weapon.grip.color)
    const grip = watch(c, () => root.weapon.grip)
    const gripHolder = holder(c, () => root.weapon.grip, g => g.color)
    const s = assignWeapon(c, root)
    expect([color.runs, grip.runs]).toEqual([2, 2])
    expect(gripHolder.runs).toBe(1) // equal colour: not woken, handed over to the new grip
    expect(gripHolder.held()).toBe(s.grip)
    c.transaction(() => { s.grip.color = 'blue' })
    expect([gripHolder.runs, gripHolder.last]).toEqual([2, 'blue'])
    const m = playerRig({ spare: { color: 'green' } })
    const g = m.root.weapon.grip
    const through = watch(m.c, () => m.root.weapon.grip.color)
    const closure = watch(m.c, () => g.color)
    m.c.transaction(() => {
      m.root.spare.grip = g // the grip leaves the old weapon (and the old grip of the spare dies)
      m.root.weapon = m.c.create(Weapon, weaponInput())
    })
    expect(isAlive(g)).toBe(true)
    expect(m.root.spare.grip).toBe(g)
    expect(through.runs).toBe(2) // its old place held a node that is alive after the commit
    expect(closure.runs).toBe(1)
    m.c.transaction(() => { g.color = 'blue' })
    expect(closure.runs).toBe(2)
  })
})

describe('H7: the kinds of leaves', () => {
  it('H7 19. (on a holder of the node; through the field every row wakes) frozen by reference, frozen by content, opaque by reference, custom by state, date by time, reference by target', () => {
    // [reader, input of the instance (over the held values), does it wake]
    const held = kitRig().root.gear
    void held
    const rows: Array<[string, (r: any) => unknown, (r: any) => any, boolean]> = [
      ['frozen, the same object', r => r.root.gear.cfg, r => ({ cfg: r.root.gear.cfg }), false],
      ['frozen, an equal copy', r => r.root.gear.cfg, () => ({ cfg: { a: 1 } }), true],
      ['frozen by content, an equal copy', r => r.root.gear.cfgC, () => ({ cfgC: { a: 1 } }), false],
      ['frozen by content, another content', r => r.root.gear.cfgC, () => ({ cfgC: { a: 2 } }), true],
      ['opaque, another object', r => r.root.gear.sock, () => ({}), true],
      ['custom, the same state', r => r.root.gear.gauge, () => ({ gauge: { $custom: 'Gauge', state: { n: 0 } } }), false],
      ['custom, another state', r => r.root.gear.gauge, () => ({ gauge: { $custom: 'Gauge', state: { n: 1 } } }), true],
      ['date, the same time', r => r.root.gear.born, () => ({ born: new Date(1000) }), false],
      ['date, another time', r => r.root.gear.born, () => ({ born: new Date(2000) }), true],
      ['reference, the same target', r => r.root.gear.lead, () => ({ lead: { $ref: 'm1' } }), false],
      ['reference, another target', r => r.root.gear.lead, () => ({ lead: { $ref: 'm2' } }), true],
      ['reference, null on one side', r => r.root.gear.lead, () => ({ lead: null }), true],
    ]
    for (const [what, read, over, wakes] of rows) {
      const rig = kitRig()
      const through = watch(rig.c, () => read(rig))
      const hold = holder(rig.c, () => rig.root.gear, g => read({ root: { gear: g } }))
      const base = { cfg: { a: 1 }, cfgC: { a: 1 }, gauge: { $custom: 'Gauge', state: { n: 0 } }, born: new Date(1000), lead: { $ref: 'm1' } }
      rig.c.transaction(() => { rig.root.gear = rig.c.create(Gear, { ...base, ...over(rig) }) })
      expect([what, hold.runs]).toEqual([what, wakes ? 2 : 1]) // a holder of the node: the rows of the descent
      expect([what, through.runs]).toEqual([what, 2]) // through the field: every row wakes (decision B)
    }
    expect(Mark).toBeDefined()
  })

  it('H7 20. a reference is not crossed: with the same target the holder of the weapon reading maker.name is not woken, with another target it is; through the field it always wakes', () => {
    const Smith = model('Smith', { name: str })
    const Forged = model('Forged', { maker: reference(Smith), tag: str })
    const Forge = model('Forge', { smiths: list(Smith), weapon: Forged })
    const wire = (): any => ({
      $id: 'f', smiths: { $list: [{ $id: 's1', value: { $id: 's1', name: 'Ann' } }, { $id: 's2', value: { $id: 's2', name: 'Bob' } }] },
      weapon: { $id: 'fw', maker: { $ref: 's1' }, tag: 't' },
    })
    for (const [target, wakes] of [['s1', false], ['s2', true]] as const) {
      const rig = rigFromWire(Forge, wire())
      const through = watch(rig.c, () => rig.root.weapon.maker.name)
      const maker = holder(rig.c, () => rig.root.weapon, w => w.maker.name)
      rig.c.transaction(() => { rig.root.weapon = rig.c.create(Forged, { maker: { $ref: target }, tag: 't' }) })
      expect(through.runs).toBe(2)
      expect(maker.runs).toBe(wakes ? 2 : 1)
      expect(maker.last).toBe(wakes ? 'Bob' : 'Ann')
      rig.c.transaction(() => { rig.root.smiths.at(0).name = 'Zed' }) // the target is still read by the reader that was not woken
      expect(maker.runs).toBe(wakes ? 2 : 2)
    }
  })

  it('H11 21. (pin) idOf read in a reader: woken at every replacement, even with equal content; no other write wakes it', () => {
    const { c, root } = playerRig()
    const id = watch(c, () => idOf(root.weapon))
    c.transaction(() => { root.weapon.damage = 3; root.name = 'x'; root.weapon.grip.color = 'blue' })
    expect(id.runs).toBe(1)
    const s = assignWeapon(c, root)
    expect([id.runs, id.last]).toEqual([2, idOf(s)])
    const t = assignWeapon(c, root)
    expect([id.runs, id.last]).toEqual([3, idOf(t)])
    c.transaction(() => { t.damage = 5; t.name = 'z' })
    expect(id.runs).toBe(3)
  })

  it('H7 22. (pin of choice 31) getSnapshot read in a reader (of the root, of the weapon) reads every slot: it wakes at every replacement, equal content included', () => {
    const { c, root } = playerRig()
    const ofRoot = watch(c, () => getSnapshot(root))
    const ofWeapon = watch(c, () => getSnapshot(root.weapon))
    const s = assignWeapon(c, root)
    expect([ofRoot.runs, ofWeapon.runs]).toEqual([2, 2])
    c.transaction(() => { s.grip.color = 'blue' }) // the new node is the one they read
    expect([ofRoot.runs, ofWeapon.runs]).toEqual([3, 3])
    expect((ofWeapon.last as any).grip.color).toBe('blue')
    assignWeapon(c, root, { color: 'blue', damage: 11 })
    expect([ofRoot.runs, ofWeapon.runs]).toEqual([4, 4])
  })

  it('H5 23. reaction: the expression over the place runs again at every replacement and effect is called only when the value differs; an expression that returns the node calls effect(new, old); tracker: onInvalidate follows the rule of an autorun, and a tracker that holds the node is told only when a value differs', () => {
    const reactionOf = (c: any, expr: () => unknown, effect: (v: any, p: any) => void): void => {
      let first = true
      let kept: unknown
      c.autorun(() => {
        const v = expr()
        if (first) { first = false; kept = v; return }
        if (Object.is(v, kept)) return
        const prev = kept
        kept = v
        c.untracked(() => effect(v, prev))
      })
    }
    const { c, root } = playerRig()
    let exprRuns = 0
    const effects: any[] = []
    reactionOf(c, () => { exprRuns++; return root.weapon.damage }, (v, p) => effects.push([v, p]))
    const old = root.weapon
    const nodeEffects: any[] = []
    reactionOf(c, () => root.weapon, (v, p) => nodeEffects.push([v, p]))
    const s = assignWeapon(c, root)
    expect(exprRuns).toBe(2) // the expression read the place: it runs again (decision B), the value is the same
    expect(effects).toEqual([])
    expect(nodeEffects).toHaveLength(1)
    expect(nodeEffects[0][0]).toBe(s)
    expect(nodeEffects[0][1]).toBe(old)
    assignWeapon(c, root, { damage: 12 })
    expect(exprRuns).toBe(3)
    expect(effects).toEqual([[12, 10]])
    const t = playerRig()
    let told = 0
    const tr = t.c.tracker(() => { told++ })
    tr.track(() => t.root.weapon.damage)
    assignWeapon(t.c, t.root)
    expect(told).toBe(1) // it read the place: told at the equal replacement (was 0)
    const tr2 = t.c.tracker(() => { told++ })
    tr2.track(() => t.root.weapon.damage)
    assignWeapon(t.c, t.root, { damage: 1 })
    expect(told).toBe(2) // the first one is already invalid; this one is told by the replacement
    // a tracker that holds the node: told only when a value differs, and nothing throws
    const h = playerRig()
    let heldTold = 0
    const heldNode = h.root.weapon
    const tr3 = h.c.tracker(() => { heldTold++ })
    tr3.track(() => heldNode.damage)
    assignWeapon(h.c, h.root)
    expect(heldTold).toBe(0)
    assignWeapon(h.c, h.root, { damage: 3 })
    expect(heldTold).toBe(1)
  })
})

describe('H10: computed values', () => {
  it('H10 24. a computed through the field: its reader is not woken when the values are equal, its next get() runs fn once, and a later write of the new node wakes the reader', () => {
    const { c, root } = playerRig()
    let evals = 0
    const comp = c.computed(() => { evals++; return root.weapon.damage * 2 })
    const reader = watch(c, () => comp.get())
    expect(evals).toBe(1)
    const s = assignWeapon(c, root)
    expect(reader.runs).toBe(1)
    expect(comp.get()).toBe(20)
    expect(evals).toBe(2)
    expect(comp.get()).toBe(20)
    expect(evals).toBe(2)
    c.transaction(() => { s.damage = 7 })
    expect(reader.runs).toBe(2)
    expect(reader.last).toBe(14)
    const other = assignWeapon(c, root, { damage: 8 })
    expect(reader.runs).toBe(3)
    expect(reader.last).toBe(16)
    expect(other).toBe(root.weapon)
  })

  it('H10 25. a computed never keeps a replaced node: computed(() => root.weapon).get() is the new instance and its reader wakes; a computed that read the place through gives the new instance at its next get()', () => {
    const { c, root } = playerRig()
    const node = c.computed(() => root.weapon)
    const reader = watch(c, () => node.get())
    const mixed = c.computed(() => ({ w: root.weapon, d: root.weapon.damage }))
    expect(mixed.get().w).toBe(root.weapon)
    // H10 with H18: the value of `mixed` holds a node, compared by identity, so it is another value after the replacement even
    // with equal leaves (the new object is kept whole): its dependents wake, which is not the rule of `d` alone
    const mixedReader = watch(c, () => mixed.get())
    const s = assignWeapon(c, root)
    expect(mixedReader.runs).toBe(2)
    expect(node.get()).toBe(s)
    expect(reader.runs).toBe(2)
    expect(mixed.get().w).toBe(s)
    expect(mixed.get().d).toBe(10)
    expect(isAlive(mixed.get().w)).toBe(true)
  })
})

describe('H14: a refused root transaction', () => {
  it('H14 26. (pin) the old node is the same object, alive, with its readers (a later write of old.damage wakes them); the instance is dead; no batch; the same step again mints the same ids', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const readers = weaponReaders(c, root)
    const boom = new Error('boom')
    let s: any
    const seen: string[] = []
    for (let i = 0; i < 2; i++) {
      expect(() => c.transaction(() => { s = c.create(Weapon, weaponInput({ damage: 99 })); seen.push(idOf(s)); root.weapon = s; throw boom })).toThrow(boom)
    }
    expect(seen).toEqual(['o:1:0', 'o:1:0']) // the refused step left no trace: the same step again mints the same ids
    expect(root.weapon).toBe(old)
    expect(isAlive(old)).toBe(true)
    expect(isAlive(s)).toBe(false)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(runsOf(readers)).toEqual([1, 1, 1, 1, 1])
    c.transaction(() => { old.damage = 5 })
    expect(readers.damage.runs).toBe(2)
  })

  it('H12 (decision B) a reader that reads through a node and keeps the node itself is told even when the values are equal: what it kept is the new node, alive', () => {
    const { c, root } = playerRig()
    let kept: any
    const keeper = watch(c, () => { kept = root.weapon; return root.weapon.damage })
    const withId = watch(c, () => { void idOf(root.weapon); return root.weapon.damage })
    const s = assignWeapon(c, root)
    expect(keeper.runs).toBe(2)
    expect(kept).toBe(s)
    expect(isAlive(kept)).toBe(true)
    expect(withId.runs).toBe(2)
  })
})

// helper used above: the root of a rig
function root(r: { root: any }): any { return r.root }

void Player; void custom; void num; void createContainer; void Kit; void kitWire; void gearWire; void playerWire
