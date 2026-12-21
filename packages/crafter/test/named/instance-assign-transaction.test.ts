/**
 * Assigning an instance inside transactions (spec/API.md section 5, H13 and H14; section 4, T7 to T20; choice 62, tests 47 to
 * 53): nothing happens before the root commit, an assignment that is undone never happened, the net result decides.
 * Public API only, rig of `instance-assign-rig.ts`. The undo of a nested transaction already works today for the state; what
 * is red is whatever depends on the new rule (the readers, the `replace` patch).
 */
import { idOf, isAlive, refuse } from '../../src'
import { copyOf, expectCode, wireOf } from './fixtures'
import { assignWeapon, holder, playerRig, runsOf, Weapon, weaponInput, weaponReaders, WeaponSpec, watch } from './instance-assign-rig'

const boom = new Error('boom')

describe('H14 an assignment that is undone never happened', () => {
  it('H14 47. assigned inside a nested transaction that is refused: the old node is in place, the same object, alive; an instance created inside is dead, one created before is alive and can be assigned afterwards; nobody wakes; no replace in the batch of the root', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const readers = weaponReaders(c, root)
    let inside: any
    let before: any
    c.transaction(() => {
      root.name = 'x'
      before = c.create(Weapon, weaponInput())
      const result = c.transaction(() => {
        inside = c.create(Weapon, weaponInput())
        root.weapon = inside
        root.weapon = before
        return refuse('no')
      })
      expect(result.reason).toBe('no')
      expect(root.weapon).toBe(old)
      expect(isAlive(old)).toBe(true)
      expect(isAlive(inside)).toBe(false)
      expect(isAlive(before)).toBe(true)
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'x' }])
    expect(runsOf(readers)).toEqual([1, 1, 1, 1, 1])
    expect(root.weapon).toBe(old)
    // created before and never attached: dead at the end; so create again, abandon, and assign afterwards in the same transaction
    c.transaction(() => {
      const s = c.create(Weapon, weaponInput({ name: 'sword' }))
      c.transaction(() => { root.weapon = s; return refuse('no') })
      expect(root.weapon).toBe(old)
      root.weapon = s
    })
    expect(root.weapon.name).toBe('sword')
    expect(batches).toHaveLength(2)
    expect(batches[1].patches.map((p: any) => p.op)).toEqual(['replace'])
    expect(isAlive(old)).toBe(false)
  })

  it('H14 48. the same when the nested function throws and the enclosing one catches the error', () => {
    const { c, root, batches } = playerRig()
    const old = root.weapon
    const readers = weaponReaders(c, root)
    let inside: any
    c.transaction(() => {
      root.name = 'y'
      try {
        c.transaction(() => { inside = c.create(Weapon, weaponInput({ damage: 99 })); root.weapon = inside; throw boom })
      } catch (e) {
        expect(e).toBe(boom)
      }
      expect(root.weapon).toBe(old)
      expect(isAlive(old)).toBe(true)
      expect(isAlive(inside)).toBe(false)
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'y' }])
    expect(runsOf(readers)).toEqual([1, 1, 1, 1, 1])
  })

  it('H14 49. the oracle (T10): a root transaction that holds an abandoned assignment gives the same batch, inverse, ids and wake-ups as the same root transaction without it', () => {
    const run = (withAbandoned: boolean): any => {
      const { c, root, batches } = playerRig({ spare: { damage: 3 } })
      const readers = weaponReaders(c, root)
      const spare = watch(c, () => root.spare.damage)
      let made: any
      c.transaction(() => {
        root.name = 'z'
        if (withAbandoned) {
          c.transaction(() => { root.weapon = c.create(Weapon, weaponInput({ damage: 50 })); root.spare = c.create(Weapon, weaponInput()); return refuse('no') })
        }
        made = c.create(Weapon, weaponInput({ damage: 4 }))
        root.spare = made
        root.weapon = c.create(Weapon, weaponInput({ name: 'sword' }))
      })
      return { batches: copyOf(batches), madeId: idOf(made), weaponId: idOf(root.weapon), runs: [...runsOf(readers), spare.runs], wire: wireOf(c) }
    }
    const [a, b] = [run(true), run(false)]
    expect(a.batches).toEqual(b.batches)
    expect(a.madeId).toBe('o:1:0')
    expect(a.madeId).toBe(b.madeId)
    expect(a.weaponId).toBe(b.weaponId)
    expect(a.runs).toEqual(b.runs)
    expect(a.runs).toEqual([2, 2, 2, 2, 2, 2]) // every reader of the places wakes (decision B)
    expect(a.wire).toEqual(b.wire)
  })

  it('H14 50. after an abandon the deep readers are still readers of the old node (its later write wakes them) and are not readers of the abandoned instance', () => {
    const { c, root } = playerRig()
    const old = root.weapon
    const readers = weaponReaders(c, root)
    const hold = holder(c, () => root.weapon, w => w.damage)
    let before: any
    c.transaction(() => {
      before = c.create(Weapon, weaponInput())
      c.transaction(() => { root.weapon = before; return refuse('no') })
      before.damage = 99 // a write to an instance that nothing holds
    })
    expect(runsOf(readers)).toEqual([1, 1, 1, 1, 1])
    expect(hold.runs).toBe(1)
    expect(root.weapon).toBe(old)
    c.transaction(() => { old.damage = 77 })
    expect(readers.damage.runs).toBe(2)
    expect(readers.damage.last).toBe(77)
    expect(readers.name.runs).toBe(1)
    expect([hold.runs, hold.last]).toEqual([2, 77]) // a holder is still a reader of the old node, which is alive
    expectCode(() => c.transaction(() => { before.damage = 1 }), 'DEAD_INSTANCE')
  })
})

describe('H13 a kept nested transaction is its enclosing one', () => {
  it('H13 51. a kept nested transaction: one replace at the root commit and the wake-ups of the rule; kept, then its enclosing transaction abandoned: nothing', () => {
    const { c, root, batches } = playerRig()
    const readers = weaponReaders(c, root)
    c.transaction(() => { c.transaction(() => { root.weapon = c.create(Weapon, weaponInput()) }) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches.map((p: any) => p.op)).toEqual(['replace'])
    expect(runsOf(readers)).toEqual([2, 2, 2, 2, 2])
    const old = root.weapon
    let s: any
    const result = c.transaction(() => {
      c.transaction(() => { s = c.create(Weapon, weaponInput({ damage: 5 })); root.weapon = s })
      return refuse('outer')
    })
    expect(result.reason).toBe('outer')
    expect(batches).toHaveLength(1)
    expect(root.weapon).toBe(old)
    expect(isAlive(old)).toBe(true)
    expect(isAlive(s)).toBe(false)
    expect(runsOf(readers)).toEqual([2, 2, 2, 2, 2])
    c.transaction(() => { old.damage = 6 })
    expect(readers.damage.runs).toBe(3)
  })

  it('H13 52. assigned in the root, replaced again inside a kept nested transaction: the old node against the last instance', () => {
    const { c, root, batches } = playerRig()
    const damage = watch(c, () => root.weapon.damage)
    const field = watch(c, () => root.weapon)
    const hold = holder(c, () => root.weapon, w => w.damage) // the old weapon against the last instance: 10 and 10
    let a: any
    let b: any
    c.transaction(() => {
      a = c.create(Weapon, weaponInput({ damage: 20 }))
      root.weapon = a
      c.transaction(() => { b = c.create(Weapon, weaponInput({ damage: 10 })); root.weapon = b })
    })
    expect(root.weapon).toBe(b)
    expect(isAlive(a)).toBe(false)
    expect(damage.runs).toBe(2)
    expect(hold.runs).toBe(1)
    expect(field.runs).toBe(2)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/weapon', value: wireOf(c).weapon }])
  })

  it('H13 53. a computed read inside the step, before and after the assignment, changes no wake-up (W2)', () => {
    const cases: Array<[WeaponSpec, number]> = [[{}, 1], [{ damage: 11 }, 2]]
    for (const [o, runs] of cases) {
      const directRuns = 2 // the reader of root.weapon.damage runs twice in both cases (decision B)
      for (const reads of [false, true]) {
        const { c, root } = playerRig()
        const comp = c.computed(() => root.weapon.damage * 2)
        const viaComputed = watch(c, () => comp.get())
        const direct = watch(c, () => root.weapon.damage)
        c.transaction(() => {
          if (reads) expect(comp.get()).toBe(20)
          root.weapon = c.create(Weapon, weaponInput(o))
          if (reads) expect(comp.get()).toBe((o.damage ?? 10) * 2)
        })
        expect([reads, viaComputed.runs, direct.runs]).toEqual([reads, runs, directRuns])
      }
    }
    expect(assignWeapon).toBeDefined()
  })
})
