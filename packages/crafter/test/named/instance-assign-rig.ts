/**
 * Shared rig of the instance-assign-*.test.ts files (spec/API.md section 5, "Assigning an instance", rules H1 to H22;
 * choice 62). Not a test file. Local models of the choice: `Rune`, `Grip`, `Weapon`, `Player`; the containers are built from
 * a hydration, so that every id is known and no batch number is used: the first step has the key 1 (ids `o:1:0`, ...).
 *
 * Ids of the wire built here: root `p`, weapon `w` (its grip `w.g`, runes `w.r0`, `w.r1`, `w.r2`, tags cells `w.t0` ...,
 * charms `w.cc1`), spare `s` (`s.g`, ...).
 */
import {
  createContainer, custom, date, frozen, idOf, list, map, model, nullable, num, opaque, reference, set, str,
} from '../../src'
import { Board, rigOf, Todo, todo } from './fixtures'

export const Rune = model('Rune', { power: num })
export const Grip = model('Grip', { color: str })
export const Weapon = model('Weapon', {
  name: str, damage: num, grip: Grip, runes: list(Rune), tags: list(str), stats: map(num), marks: set(str), charms: map(Rune),
})
export const Player = model('Player', {
  name: str, weapon: Weapon, spare: nullable(Weapon), fav: reference(Weapon, { onDelete: 'nullify' }),
})
export const Holder = model('Holder', { weapon: Weapon, spare: nullable(Weapon), must: reference(Weapon) })
export const Hero = model('Hero', { name: str, weapon: Weapon })
export const Party = model('Party', { front: list(Hero), back: list(Hero) })

export interface WeaponSpec {
  name?: string; damage?: number; color?: string; powers?: number[]; tags?: string[]
  stats?: Record<string, number>; marks?: string[]; charms?: Record<string, number>
}
const spec = (o: WeaponSpec): Required<WeaponSpec> => ({
  name: 'axe', damage: 10, color: 'red', powers: [1, 2, 3], tags: ['a', 'b', 'c'], stats: { x: 1, y: 2 }, marks: ['m', 'n'],
  charms: { c1: 5, c2: 6 }, ...o,
})

/** The wire of a weapon (a node) with the ids derived from `id`. */
export function weaponWire(id: string, o: WeaponSpec = {}): any {
  const w = spec(o)
  return {
    $id: id, name: w.name, damage: w.damage,
    grip: { $id: `${id}.g`, color: w.color },
    runes: { $list: w.powers.map((power, i) => ({ $id: `${id}.r${i}`, value: { $id: `${id}.r${i}`, power } })) },
    tags: { $list: w.tags.map((t, i) => ({ $id: `${id}.t${i}`, value: t })) },
    stats: { $map: Object.entries(w.stats).map(([k, v]) => ({ $key: k, value: v })) },
    marks: { $set: w.marks },
    charms: { $map: Object.entries(w.charms).map(([k, power]) => ({ $key: k, value: { $id: `${id}.c${k}`, power } })) },
  }
}

/** The input of `create(Weapon, ...)`: the same content as `weaponWire(_, o)`. */
export function weaponInput(o: WeaponSpec = {}): any {
  const w = spec(o)
  return {
    name: w.name, damage: w.damage, grip: { color: w.color }, runes: w.powers.map(power => ({ power })), tags: w.tags,
    stats: w.stats, marks: w.marks, charms: Object.fromEntries(Object.entries(w.charms).map(([k, power]) => [k, { power }])),
  }
}

export interface Rig { c: any; root: any; batches: any[] }

export function rigFromWire(schema: any, state: any, options: { inverse?: boolean; origin?: string; alwaysEmit?: boolean; onError?: (e: unknown) => void } = {}, subscribe = true): Rig {
  const c: any = createContainer(schema, { hydration: { batch: 0, state }, inverse: true, ...options } as any)
  const batches: any[] = []
  if (subscribe) c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

export const playerWire = (o: { weapon?: WeaponSpec; spare?: WeaponSpec | null; fav?: string | null } = {}): any => ({
  $id: 'p', name: 'P', weapon: weaponWire('w', o.weapon), spare: o.spare ? weaponWire('s', o.spare) : null,
  fav: o.fav ? { $ref: o.fav } : null,
})

/** A player with a weapon `w` and, when asked, a spare `s`; `inverse` is on. */
export const playerRig = (o: { weapon?: WeaponSpec; spare?: WeaponSpec | null; fav?: string | null } = {}, subscribe = true): Rig =>
  rigFromWire(Player, playerWire(o), {}, subscribe)

/** An autorun that counts its runs. */
export const watch = (c: any, read: () => unknown): { runs: number; last: unknown } => {
  const w = { runs: 0, last: undefined as unknown }
  c.autorun(() => { w.runs++; w.last = read() })
  return w
}

/**
 * A holder (choice 62, decision B): a reader whose node comes from a plain variable that a parent autorun, created before it,
 * writes each time it runs (`parent: () => { held = fetch() }`, `reader: () => read(held)`). The parent read the place, so it wakes
 * at every replacement and gives the new node; the holder wakes only if a value it reads differs (the descent). `get()` gives the
 * node it holds now.
 */
export function holder<T = any>(c: any, fetch: () => T, read: (held: T) => unknown): { runs: number; last: unknown; held: () => T } {
  let held!: T
  c.autorun(() => { held = fetch() })
  const w = watch(c, () => read(held))
  return Object.assign(w, { held: () => held })
}

/** What a reader of `root.weapon` reads: itself, then through it (fields, a nested node, a position of a list of nodes). */
export function weaponReaders(c: any, root: any): Record<string, { runs: number; last: unknown }> {
  return {
    field: watch(c, () => root.weapon),
    damage: watch(c, () => root.weapon.damage),
    name: watch(c, () => root.weapon.name),
    color: watch(c, () => root.weapon.grip.color),
    power: watch(c, () => root.weapon.runes.at(0).power),
  }
}
export const runsOf = (w: Record<string, { runs: number }> | Array<{ runs: number }>): number[] => Object.values(w).map(x => x.runs)

/** Replaces `root.weapon` by a created instance in one root transaction (key 1). Returns the instance. */
export function assignWeapon(c: any, root: any, o: WeaponSpec = {}, field = 'weapon'): any {
  let s: any
  c.transaction(() => {
    s = c.create(Weapon, weaponInput(o))
    root[field] = s
  })
  return s
}

// ---- the pairs of a list, anchor and rank (choice 62, "Arbitration of the review of the walker", tests 69 to 74) ----------------

/** A `Board` whose `todos` hold `a`, `b`, `c` (titles 'a', 'b', 'c'). */
export const abcBoard = (): Rig => rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })

/** A tracker that holds `node` (a closure nobody refreshes) and reads its title: `told` counts the times it was invalidated. */
export function titleHolder(c: any, node: any): { told: number } {
  const h = { told: 0 }
  c.tracker(() => { h.told++ }).track(() => node.title)
  return h
}

/**
 * The transactions of the arbitration, on `[a, b, c]`; each creates the instance `s` titled `title` and returns it.
 * - `pair69`: `unshift(t)` then `replaceAt(3, s)`: `[t, a, b, s]`, `c` and `s` are a pair (anchor `b`, rank 0);
 * - `pair70`: `b` and `c` removed, `t` at the head, `s` after `a`: `[t, a, s]`, `b` and `s` are a pair (anchor `a`, rank 0);
 * - `none71`: `shift()`, `shift()`, `push(s)`: `[c, s]`, no pair;
 * - `limit72`: `reverse()` then `replaceAt(1, s)`: `[c, s, a]`, no pair (the anchors differ).
 */
export const listScenarios: Record<string, (c: any, root: any, title: string) => any> = {
  pair69: (c, root, title) => {
    let s: any
    c.transaction(() => { s = c.create(Todo, todo(title)); root.todos.unshift(c.create(Todo, todo('t'))); root.todos.replaceAt(3, s) })
    return s
  },
  pair70: (c, root, title) => {
    let s: any
    c.transaction(() => { s = c.create(Todo, todo(title)); root.todos.splice(1, 2); root.todos.unshift(c.create(Todo, todo('t'))); root.todos.push(s) })
    return s
  },
  none71: (c, root, title) => {
    let s: any
    c.transaction(() => { s = c.create(Todo, todo(title)); root.todos.shift(); root.todos.shift(); root.todos.push(s) })
    return s
  },
  limit72: (c, root, title) => {
    let s: any
    c.transaction(() => { s = c.create(Todo, todo(title)); root.todos.reverse(); root.todos.replaceAt(1, s) })
    return s
  },
}

export const opsOf =(batch: any, which: 'patches' | 'inverse' = 'patches'): string[] => batch[which].map((p: any) => p.op)

// ---- leaves of every kind --------------------------------------------------------------------------------------------

export class Gauge {
  n = 0
  hydrateCalls: any[] = []
  listeners = new Set<(s: { n: number }) => void>()
  subscribeCalls = 0
  hydrate(s: { n: number }): void { this.hydrateCalls.push(s); this.n = s.n }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.subscribeCalls++
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
}
export class Socket { constructor(public n = 0) {} }
export let socketsMade = 0

export const Mark = model('Mark', { n: num })
export const Gear = model('Gear', {
  cfg: frozen({ a: 1 }),
  cfgC: frozen({ a: 1 }, { compare: 'content' }),
  sock: opaque('Socket', () => { socketsMade++; return new Socket() }),
  gauge: custom('Gauge', Gauge),
  born: date,
  lead: reference(Mark, { onDelete: 'nullify' }),
})
export const Kit = model('Kit', { gear: Gear, marks: list(Mark) })

export const gearWire = (id = 'g1', o: { lead?: string | null; n?: number; time?: number } = {}): any => ({
  $id: id, cfg: { a: 1 }, cfgC: { a: 1 }, sock: { $opaque: 'Socket' }, gauge: { $custom: 'Gauge', state: { n: o.n ?? 0 } },
  born: { $custom: 'Date', state: o.time ?? 1000 }, lead: o.lead === null ? null : { $ref: o.lead ?? 'm1' },
})
export const kitWire = (): any => ({
  $id: 'k', gear: gearWire(),
  marks: { $list: ['m1', 'm2'].map((id, i) => ({ $id: id, value: { $id: id, n: i } })) },
})
export const kitRig = (subscribe = true): Rig => rigFromWire(Kit, kitWire(), {}, subscribe)

export { idOf }
