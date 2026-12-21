/**
 * Assigning an instance, guards of the blocking findings of the review of the walker (`~/dev/_perf-ravioli/WALKER-REVIEW-OPUS.md`,
 * findings 2 and 3; spec/API.md choice 62, "Arbitration of the review of the walker", H4, H8, H10). Public API only. Each test is
 * named after the rule it guards, not after the finding.
 */
import { holder, playerRig, watch, Weapon, weaponInput } from './instance-assign-rig'

describe('H8 and H4. a hand-over never lists a source twice: no wake-up is lost', () => {
  it('H8 G2a. a reader of root.weapon.damage and root.spare?.damage, then root.weapon = root.spare (equal damage), then root.weapon.damage = 99: it wakes', () => {
    const { c, root } = playerRig({ spare: { damage: 10 } })
    const reader = watch(c, () => `${root.weapon.damage},${root.spare?.damage}`)
    c.transaction(() => { root.weapon = root.spare })
    expect(reader.runs).toBe(2)
    const before = reader.runs
    c.transaction(() => { root.weapon.damage = 99 })
    expect([reader.runs, reader.last]).toEqual([before + 1, '99,undefined'])
  })

  it('H8 G2b. the same through a computed: its reader wakes at the later write', () => {
    const { c, root } = playerRig({ spare: { damage: 10 } })
    const comp = c.computed(() => root.weapon.damage + (root.spare?.damage ?? 0))
    const reader = watch(c, () => comp.get())
    c.transaction(() => { root.weapon = root.spare })
    const before = reader.runs
    c.transaction(() => { root.weapon.damage = 99 })
    expect([reader.runs, reader.last]).toEqual([before + 1, 99])
  })

  it('H4 G2c. the moved instance is read by closure and through the field: the reader wakes at the later write', () => {
    const { c, root } = playerRig({ spare: { damage: 10 } })
    const spare = root.spare
    const reader = watch(c, () => `${root.weapon.damage},${spare.damage}`)
    c.transaction(() => { root.weapon = spare })
    const before = reader.runs
    c.transaction(() => { spare.damage = 99 })
    expect([reader.runs, reader.last]).toEqual([before + 1, '99,99'])
    c.transaction(() => { root.weapon.damage = 5 })
    expect([reader.runs, reader.last]).toEqual([before + 2, '5,5'])
  })

  it('H4 G2d. a holder of the old weapon, with the same instance moved in: handed over, a later write wakes it once', () => {
    const { c, root } = playerRig({ spare: { damage: 10 } })
    const hold = holder(c, () => root.weapon, w => w.damage)
    const moved = root.spare
    c.transaction(() => { root.weapon = moved })
    expect(hold.runs).toBe(1)
    c.transaction(() => { moved.damage = 99 })
    expect([hold.runs, hold.last]).toEqual([2, 99])
  })
})

describe('H8 and H9. a holder of a rune moved inside the old list, in the step that replaces the weapon, is handed over and not released', () => {
  // The two lists under the pair are paired by position in the state BEFORE the commit (H7 and H5; choice 62, "Arbitration of the
  // review of the walker", point 4): the `reverse()` in the step plays no part. r, power 3, sat at position 2 before the step, so
  // its pair is the rune at position 2 of the new list. The parent reads `root.weapon.runes.at(2)` and no index is changed in the
  // step; the holder is refreshed by that parent reader, as in G2d.
  const run = (powers: number[], later: number | null) => {
    const { c, root } = playerRig()
    const old = root.weapon
    const reader = holder(c, () => root.weapon.runes.at(2), r => r.power)
    c.transaction(() => {
      old.runes.reverse() // not seen by the pairing
      root.weapon = c.create(Weapon, weaponInput({ powers }))
    })
    const afterCommit = reader.runs
    if (later !== null) c.transaction(() => { root.weapon.runes.at(2).power = later })
    return { reader, afterCommit }
  }

  it('H9 G4a. the pair of r has the same power: not woken at the commit, woken once by a later write of the new rune', () => {
    const { reader, afterCommit } = run([1, 2, 3], 42)
    expect(afterCommit).toBe(1)
    expect([reader.runs, reader.last]).toEqual([2, 42])
  })

  it('H9 G4b. the pair of r has another power: woken once at the commit, with the new value', () => {
    const { reader, afterCommit } = run([1, 2, 9], null)
    expect([afterCommit, reader.last]).toEqual([2, 9])
  })
})

describe('H8 and H10. a computed that holds the node, recomputed inside the replacing step, still sees later writes to the new node', () => {
  it('H10 G3a. variant of test 53: the computed holder is recomputed in the step; nobody wakes at the commit (equal values); a write of the new node wakes its reader', () => {
    const { c, root } = playerRig()
    let held: any
    c.autorun(() => { held = root.weapon })
    const comp = c.computed(() => held.damage * 2)
    const dependent = watch(c, () => comp.get())
    const old = root.weapon
    let s: any
    c.transaction(() => {
      old.damage = 11
      s = c.create(Weapon, weaponInput())
      root.weapon = s
      expect(comp.get()).toBe(22) // recomputed in the step, on the old node
    })
    expect(dependent.runs).toBe(1)
    expect(held).toBe(s)
    expect(comp.get()).toBe(20)
    c.transaction(() => { s.damage = 7 })
    expect([dependent.runs, dependent.last]).toEqual([2, 14])
  })

  it('H10 G3b. the same with a computed read before and after the assignment, and a value that differs: woken at the commit, then by the later write', () => {
    const { c, root } = playerRig()
    let held: any
    c.autorun(() => { held = root.weapon })
    const comp = c.computed(() => held.damage * 2)
    const dependent = watch(c, () => comp.get())
    let s: any
    c.transaction(() => {
      expect(comp.get()).toBe(20)
      s = c.create(Weapon, weaponInput({ damage: 12 }))
      root.weapon = s
      expect(comp.get()).toBe(20)
    })
    expect([dependent.runs, dependent.last]).toEqual([2, 24])
    c.transaction(() => { s.damage = 7 })
    expect([dependent.runs, dependent.last]).toEqual([3, 14])
  })
})
