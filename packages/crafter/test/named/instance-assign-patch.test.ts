/**
 * One `replace` for a node replaced in a model field, its inverse, and its application (spec/API.md section 6, "Replacing a
 * node: `replace` on a model field"; section 5, H15 and H16; choice 62, tests 38 to 46). Rigs with `inverse: true`. Written before
 * the code: red until the emitter writes `replace` and `applyBatch` and the reference applier apply it.
 */
import { createContainer, idOf, isAlive } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { copyOf, expectBatchReplays, expectCode, feed, normalizeLimbo, replicaOf, wireOf } from './fixtures'
import {
  assignWeapon, Gauge, Gear, gearWire, Hero, Kit, kitRig, Party, playerRig, Player, rigFromWire, runsOf, Socket, Weapon, weaponInput,
  weaponReaders, WeaponSpec, weaponWire, watch,
} from './instance-assign-rig'
import * as rig from './instance-assign-rig'

/** Runs a root transaction on a rig and returns its batch; the batch replays on the wire before, its inverse gives it back. */
function play(r: { c: any; batches: any[] }, body: () => void): any {
  const before = wireOf(r.c)
  const n = r.batches.length
  r.c.transaction(body)
  expect(r.batches).toHaveLength(n + 1)
  const batch = r.batches[n]
  const after = wireOf(r.c)
  expectBatchReplays(before, after, copyOf(batch.patches))
  expectBatchReplays(after, before, copyOf(batch.inverse))
  return batch
}

describe('H15 and section 6: the emission', () => {
  it('H15 38. one replace at the path of the field with the wire of the instance; the inverse is one replace with the wire of the old node; both replay on a JSON copy', () => {
    const r = playerRig()
    const old = weaponWire('w')
    let s: any
    const batch = play(r, () => { s = r.c.create(Weapon, weaponInput({ name: 'sword' })); r.root.weapon = s })
    expect(idOf(s)).toBe('o:1:0')
    expect(batch.patches).toEqual([{ op: 'replace', path: '/weapon', value: wireOf(r.c).weapon }])
    expect(batch.patches[0].value.$id).toBe('o:1:0')
    expect(batch.patches[0].value.name).toBe('sword')
    expect(batch.patches[0].value.grip.$id).toMatch(/^o:1:\d+$/)
    expect(batch.inverse).toEqual([{ op: 'replace', path: '/weapon', value: old }])
  })

  it('H15 39. equal content: still one replace; lastBatch (alwaysEmit) is that batch; with no subscriber batchId advances', () => {
    const r = playerRig()
    const batch = play(r, () => { r.root.weapon = r.c.create(Weapon, weaponInput()) })
    expect(batch.patches.map((p: any) => p.op)).toEqual(['replace'])
    expect(batch.id).toBe(1)
    const lone = rigFromWire(Player, rig.playerWire(), { alwaysEmit: true }, false)
    assignWeapon(lone.c, lone.root)
    expect(lone.c.batchId).toBe(1)
    expect(lone.c.lastBatch.patches.map((p: any) => p.op)).toEqual(['replace'])
    expect(lone.c.lastBatch.patches[0].path).toBe('/weapon')
    const quiet = rigFromWire(Player, rig.playerWire(), {}, false)
    assignWeapon(quiet.c, quiet.root)
    expect(quiet.c.batchId).toBe(1)
    expect(quiet.c.lastBatch).toBeUndefined()
  })

  it('H15 40. the parent moved in the same step: the replace is at the final path of the field, after the moves', () => {
    const hero = (id: string): any => ({ $id: id, name: id, weapon: weaponWire(`${id}w`) })
    const state = { $id: 'party', front: { $list: [{ $id: 'h1', value: hero('h1') }] }, back: { $list: [] } }
    const r = rigFromWire(Party, state)
    const batch = play(r, () => {
      const h = r.root.front.at(0)
      h.weapon = r.c.create(Weapon, weaponInput({ name: 'sword' }))
      r.root.back.push(h)
    })
    const ops = batch.patches.map((p: any) => p.op)
    expect(ops).toContain('replace')
    expect(ops.indexOf('replace')).toBeGreaterThan(ops.indexOf('move'))
    const replaces = batch.patches.filter((p: any) => p.op === 'replace')
    expect(replaces).toHaveLength(1)
    expect(replaces[0].path).toBe('/back/h1/weapon')
    expect(batch.inverse.filter((p: any) => p.op === 'replace').map((p: any) => p.path)).toEqual(['/front/h1/weapon'])
    expect(Hero).toBeDefined()
  })

  it('H15 41. a child of the old node moved out: its move to the limbo, then the replace, then its move to its place; an existing node moved under the instance: the value of the replace lacks it and a move places it after', () => {
    const out = playerRig({ spare: {} })
    const a = play(out, () => {
      const rune = out.root.weapon.runes.at(0)
      out.root.spare.runes.push(rune)
      out.root.weapon = out.c.create(Weapon, weaponInput())
    })
    const aOps = normalizeLimbo(a.patches)
    expect(aOps.map((p: any) => p.op)).toEqual(['move', 'replace', 'move'])
    expect(aOps[0]).toMatchObject({ op: 'move', from: '/weapon/runes/w.r0', path: '/$limbo/L0' })
    expect(aOps[1].path).toBe('/weapon')
    expect(aOps[2]).toMatchObject({ op: 'move', from: '/$limbo/L0' })
    expect(aOps[2].path).toBe('/spare/runes/w.r0')

    const into = playerRig({ spare: {} })
    let s: any
    const b = play(into, () => {
      s = into.c.create(Weapon, weaponInput())
      into.root.weapon = s
      s.runes.push(into.root.spare.runes.at(0))
    })
    const bOps = normalizeLimbo(b.patches)
    const at = bOps.findIndex((p: any) => p.op === 'replace')
    expect(at).toBeGreaterThanOrEqual(0)
    expect(bOps[at].path).toBe('/weapon')
    expect(JSON.stringify(bOps[at].value.runes)).not.toContain('s.r0')
    const last = bOps[bOps.length - 1]
    expect(last.op).toBe('move')
    expect(last.path).toBe('/weapon/runes/s.r0')
    expect(bOps.indexOf(last)).toBeGreaterThan(at)
  })

  it('H15 42. (pin) an instance that was moved in: remove then move, no replace; the field was null: add; the field becomes null: remove', () => {
    const moved = playerRig({ spare: { damage: 30 } })
    const a = play(moved, () => { moved.root.weapon = moved.root.spare })
    const aOps = a.patches.map((p: any) => p.op)
    expect(aOps).toContain('remove')
    expect(aOps).toContain('move')
    expect(aOps).not.toContain('replace')
    const fromNull = playerRig()
    const b = play(fromNull, () => { fromNull.root.spare = fromNull.c.create(Weapon, weaponInput()) })
    expect(b.patches.map((p: any) => p.op)).toEqual(['add'])
    expect(b.patches[0].path).toBe('/spare')
    const toNull = playerRig({ spare: {} })
    const c = play(toNull, () => { toNull.root.spare = null })
    expect(c.patches).toEqual([{ op: 'remove', path: '/spare' }])
  })
})

describe('H16: a replica', () => {
  // decision B: every reader through the field wakes, whatever the content; the holders wake by value
  const cases: Array<[string, WeaponSpec, number[], number[]]> = [
    ['equal content', {}, [2, 2, 2, 2, 2], [1, 1, 1]],
    ['one leaf', { damage: 11 }, [2, 2, 2, 2, 2], [2, 1, 1]],
    ['everything differs', { name: 'sword', damage: 99, color: 'blue', powers: [7, 8, 9] }, [2, 2, 2, 2, 2], [2, 2, 2]],
  ]
  const holdersOf = (c: any, root: any): any[] => [
    rig.holder(c, () => root.weapon, w => w.damage), rig.holder(c, () => root.weapon.grip, g => g.color),
    rig.holder(c, () => root.weapon.runes.at(0), r => r.power),
  ]

  it('H16 43. the replace gives the wire of the source; the new instance has the id of the wire, the old one is dead; the readers wake as on the source (all of those through the field, a holder by value), and the holders not woken are handed over', () => {
    for (const [what, o, runs, held] of cases) {
      const src = playerRig()
      const rep = replicaOf(Player, src.c)
      const srcReaders = weaponReaders(src.c, src.root)
      const repReaders = weaponReaders(rep, rep.root)
      const srcHolders = holdersOf(src.c, src.root)
      const repHolders = holdersOf(rep, rep.root)
      const oldRep = rep.root.weapon
      const s = assignWeapon(src.c, src.root, o)
      feed(rep, src.batches[0])
      expect([what, runsOf(srcReaders)]).toEqual([what, runs])
      expect([what, runsOf(repReaders)]).toEqual([what, runs])
      expect([what, runsOf(srcHolders)]).toEqual([what, held])
      expect([what, runsOf(repHolders)]).toEqual([what, held])
      expect(idOf(rep.root.weapon)).toBe(idOf(s))
      expect(isAlive(oldRep)).toBe(false)
      expect(fingerprint(wireOf(rep))).toBe(fingerprint(wireOf(src.c)))
      src.c.transaction(() => { s.grip.color = 'pink'; s.runes.at(0).power = 77 })
      feed(rep, src.batches[1])
      expect(runsOf(repReaders)).toEqual(runsOf(srcReaders))
      expect(runsOf(repHolders)).toEqual(runsOf(srcHolders))
      expect(repReaders.color.last).toBe('pink')
      expect(repReaders.power.last).toBe(77)
      expect(repHolders[1].last).toBe('pink')
      expect(repHolders[2].last).toBe(77)
      expect(repHolders[1].runs).toBe(held[1] + 1) // handed over, or already the new node's reader: woken once by the write
    }
  })

  it('H16 44. remove then add at the same field in one batch wakes the same readers as the replace, holders included', () => {
    for (const [what, o, runs, held] of cases) {
      const src = playerRig()
      const rep = replicaOf(Player, src.c)
      const readers = weaponReaders(rep, rep.root)
      const holders = holdersOf(rep, rep.root)
      const batch = { id: 1, origin: 'x', patches: [{ op: 'remove', path: '/weapon' }, { op: 'add', path: '/weapon', value: weaponWire('n', o) }] }
      rep.applyBatch(batch as any)
      expect([what, runsOf(readers)]).toEqual([what, runs])
      expect([what, runsOf(holders)]).toEqual([what, held])
      expect(idOf(rep.root.weapon)).toBe('n')
    }
  })

  it('H16 45. BAD_PATCH, nothing changes: the shapes and the ids a replace may not have', () => {
    const rep = replicaOf(Player, playerRig({ spare: undefined }).c)
    const withSpare = replicaOf(Player, playerRig({ spare: {} }).c)
    const bad = (target: any, patches: any[]): void => {
      const before = copyOf(target.getHydration())
      const weapon = target.root.weapon
      expectCode(() => target.applyBatch({ id: 1, origin: 'x', patches: copyOf(patches) }), 'BAD_PATCH')
      expect(copyOf(target.getHydration())).toEqual(before)
      expect(target.root.weapon).toBe(weapon)
      expect(isAlive(weapon)).toBe(true)
    }
    const n = (): any => weaponWire('n')
    bad(rep, [{ op: 'replace', path: '/spare', value: n() }]) // a null field: it is an add
    bad(rep, [{ op: 'replace', path: '/name', value: n() }]) // a leaf field
    bad(rep, [{ op: 'replace', path: '/weapon/runes', value: { $list: [] } }]) // a collection field
    bad(rep, [{ op: 'replace', path: '/weapon/runes/w.r0', value: { $id: 'w.r0', power: 4 } }]) // a list element
    bad(rep, [{ op: 'replace', path: '/weapon/charms/c1', value: { $id: 'n.c', power: 4 } }]) // a map value
    bad(rep, [{ op: 'replace', path: '/weapon', value: { name: 'x', damage: 1 } }]) // no $id
    bad(rep, [{ op: 'replace', path: '/weapon', value: { $id: 'n', power: 1 } }]) // another kind
    bad(rep, [{ op: 'replace', path: '/weapon', value: 5 }])
    bad(rep, [{ op: 'replace', path: '/weapon', value: null }]) // a node leaves a nullable field by remove
    bad(rep, [{ op: 'replace', path: '/weapon', value: weaponWire('w') }]) // the id of the node replaced
    bad(rep, [{ op: 'replace', path: '/weapon', value: { ...n(), grip: { $id: 'w.g', color: 'x' } } }]) // one of its descendants
    bad(withSpare, [{ op: 'replace', path: '/weapon', value: weaponWire('s') }]) // a node elsewhere
    bad(rep, [{ op: 'replace', path: '/weapon', value: n() }, { op: 'replace', path: '/weapon/damage', value: 5 }]) // under the node it brought
    bad(rep, [{ op: 'replace', path: '/weapon', value: n() }, { op: 'replace', path: '/weapon', value: weaponWire('m') }]) // at that node
    bad(rep, [{ op: 'replace', path: '/weapon', value: n() }, { op: 'add', path: '/weapon/tags/zz', value: 'q', after: null }])
  })

  it('H16 46. in the value of a replace: a $ref is resolved at the end of the batch, a custom object is built then hydrated with a copy, an opaque marker follows the rule of an add', () => {
    const src = kitRig()
    const rep = replicaOf(Kit, src.c)
    const oldGauge = rep.root.gear.gauge as Gauge
    const made = rig.socketsMade
    const wire = gearWire('g2', { lead: 'm2', n: 7 })
    rep.applyBatch({ id: 1, origin: 'x', patches: [{ op: 'replace', path: '/gear', value: copyOf(wire) }] } as any)
    expect(idOf(rep.root.gear)).toBe('g2')
    expect(rep.root.gear.lead).toBe(rep.root.marks.at(1))
    const g = rep.root.gear.gauge as Gauge
    expect(g).not.toBe(oldGauge)
    expect(g.n).toBe(7)
    expect(g.hydrateCalls).toEqual([{ n: 7 }])
    expect(g.hydrateCalls[0]).not.toBe(wire.gauge.state)
    expect(g.listeners.size).toBe(1)
    expect(oldGauge.listeners.size).toBe(0)
    expect(rep.root.gear.sock).toBeInstanceOf(Socket)
    expect(rig.socketsMade).toBe(made + 1)
    // a $ref to a node that the same batch adds later
    rep.applyBatch({
      id: 2, origin: 'x',
      patches: [
        { op: 'replace', path: '/gear', value: gearWire('g3', { lead: 'm9' }) },
        { op: 'add', path: '/marks/m9', value: { $id: 'm9', n: 9 }, after: 'm2' },
      ],
    } as any)
    expect(rep.root.gear.lead).toBe(rep.root.marks.at(2))
    expect(Gear).toBeDefined()
    expect(createContainer).toBeDefined()
    expect(applyPatches({ a: 1 }, [])).toEqual({ a: 1 })
  })
})
