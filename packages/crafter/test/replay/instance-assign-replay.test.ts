/**
 * Random replay of the instance assignment (spec/API.md section 5, "Assigning an instance", rules H1 to H22; choice 62, tests
 * 54 and 55). A fixed schema, `Arsenal { weapon, spare, bench, locker }` over `Blade { name, damage, grip, runes }`, a random
 * state, random readers that each read one fixed path (ending at a leaf, at a node itself, at `idOf`, at a length, a position,
 * an iteration), and a random root transaction that holds replacements: created instances (equal, one leaf, every leaf
 * different), entries, moved instances, `set` and `shift` in the collections, a nested grip, and operations inside nested
 * transactions that are abandoned.
 *  - 54, the wake oracle (decision B of Daniel, 2026-12-20): from the two states (captured before and after the transaction)
 *    a reader that read a place wakes when the occupant of the place changes identity, whatever it read through it and even
 *    with equal values; a HOLDER (a variable refreshed by a parent reader of `weapon`, created before it) is handed over to
 *    the new node and wakes only if a thing it reads differs, a place read on the held node waking it (H7 to H9; `descent`
 *    below); a replica fed with the batches wakes the same readers.
 *  - 55, the hand-over oracle: after that transaction a second one writes random leaves and grows or shrinks the collections
 *    (no place changes occupant); a reader must run once if and only if what it reads at the end of its path differs
 *    (`valueKey`), whether or not the first transaction woke it.
 *  - control: the same oracles with every replacement switched off. It holds today: it validates the oracle itself, and
 *    what is red in the other two is the walker that does not exist yet.
 * The rule for a list position after `shift()`, `insert` or `set` is the one of H6 (decided, question 4 of choice 62): the reader
 * of the position wakes when the occupant changes identity. The holders of the oracle sit on the field `weapon` only.
 *
 * Environment: CRAFTER_SEEDS (200), CRAFTER_SEED_START (1), CRAFTER_SEED (one seed).
 */
import * as crafter from '../../src'
import { createContainer, idOf, isAlive, list, map, model, nullable, num, str } from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { Rng } from './tools/rng'
import { caseSize, shrinkCase } from './tools/shrink'

const Grip = model('Grip', { color: str })
const Rune = model('Rune', { power: num })
const Blade = model('Blade', { name: str, damage: num, grip: Grip, runes: list(Rune) })
const Arsenal = model('Arsenal', { weapon: Blade, spare: nullable(Blade), bench: list(Blade), locker: map(Blade) })

const NAMES = ['a', 'b']
const COLORS = ['r', 'g']
const KEYS = ['k0', 'k1', 'k2', 'k3']

const num0 = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const SEEDS = num0('CRAFTER_SEEDS', 200)
const START = num0('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

// ---- content ---------------------------------------------------------------------------------------------------------

interface Data { name: string; damage: number; color: string; powers: number[] }

const randomData = (rng: Rng): Data => ({
  name: rng.pick(NAMES), damage: rng.int(3), color: rng.pick(COLORS), powers: Array.from({ length: rng.range(0, 3) }, () => rng.int(3)),
})
const inputOf = (d: Data): any => ({ name: d.name, damage: d.damage, grip: { color: d.color }, runes: d.powers.map(power => ({ power })) })
const dataOf = (b: any): Data => ({ name: b.name, damage: b.damage, color: b.grip.color, powers: b.runes.toArray().map((r: any) => r.power) })
/** 0: the same content; 1: one leaf differs; 2: every leaf differs. */
function vary(d: Data, variant: number, pick: number): Data {
  const flip = (n: string): string => NAMES[(NAMES.indexOf(n) + 1) % NAMES.length]
  const flipC = (c: string): string => COLORS[(COLORS.indexOf(c) + 1) % COLORS.length]
  if (variant === 0) return { ...d, powers: d.powers.slice() }
  if (variant === 2) return { name: flip(d.name), damage: (d.damage + 1) % 3, color: flipC(d.color), powers: d.powers.map(p => (p + 1) % 3) }
  const i = pick % (3 + d.powers.length)
  const out = { ...d, powers: d.powers.slice() }
  if (i === 0) out.name = flip(d.name)
  else if (i === 1) out.damage = (d.damage + 1) % 3
  else if (i === 2) out.color = flipC(d.color)
  else out.powers[i - 3] = (out.powers[i - 3] + 1) % 3
  return out
}

// ---- captures: the nodes with their ids and values, readable after the nodes are dead -----------------------------------

interface CGrip { node: any; id: string; color: string }
interface CRune { node: any; id: string; power: number }
interface CBlade { node: any; id: string; name: string; damage: number; grip: CGrip; runes: CRune[] }
interface Cap { weapon: CBlade; spare: CBlade | null; bench: CBlade[]; locker: Array<[string, CBlade]> }

const capBlade = (b: any): CBlade => ({
  node: b, id: idOf(b), name: b.name, damage: b.damage,
  grip: { node: b.grip, id: idOf(b.grip), color: b.grip.color },
  runes: b.runes.toArray().map((r: any) => ({ node: r, id: idOf(r), power: r.power })),
})
const capture = (root: any): Cap => ({
  weapon: capBlade(root.weapon),
  spare: root.spare ? capBlade(root.spare) : null,
  bench: root.bench.toArray().map(capBlade),
  locker: (Array.from(root.locker.entries()) as any[]).map(([k, v]) => [k, capBlade(v)] as [string, CBlade]),
})

// ---- readers ---------------------------------------------------------------------------------------------------------

type Place = { p: 'weapon' } | { p: 'spare' } | { p: 'bench'; i: number } | { p: 'locker'; k: string }
type End =
  | { e: 'self' } | { e: 'id' } | { e: 'name' } | { e: 'damage' } | { e: 'color' } | { e: 'grip' }
  | { e: 'rune'; j: number } | { e: 'runeSelf'; j: number } | { e: 'runesLen' } | { e: 'runesIter' }
/** `hold`: a holder of the node of `weapon`, read through a variable that a parent reader of the field refreshes. */
type Reader = { top: 'benchLen' | 'benchIter' | 'lockerEntries' } | { place: Place; end: End } | { hold: End }

const genEnd = (rng: Rng): End => rng.weighted<End>([
  [{ e: 'self' }, 3], [{ e: 'id' }, 2], [{ e: 'name' }, 4], [{ e: 'damage' }, 4], [{ e: 'color' }, 4], [{ e: 'grip' }, 2],
  [{ e: 'rune', j: rng.int(3) }, 5], [{ e: 'runeSelf', j: rng.int(3) }, 2], [{ e: 'runesLen' }, 2], [{ e: 'runesIter' }, 2],
])

function genReader(rng: Rng): Reader {
  if (rng.bool(0.15)) return { hold: genEnd(rng) }
  if (rng.bool(0.12)) return { top: rng.pick(['benchLen', 'benchIter', 'lockerEntries'] as const) }
  const place: Place = rng.weighted<Place>([
    [{ p: 'weapon' }, 8], [{ p: 'spare' }, 4], [{ p: 'bench', i: rng.int(4) }, 6], [{ p: 'locker', k: rng.pick(KEYS) }, 5],
  ])
  const end: End = rng.weighted<End>([
    [{ e: 'self' }, 3], [{ e: 'id' }, 2], [{ e: 'name' }, 4], [{ e: 'damage' }, 4], [{ e: 'color' }, 4], [{ e: 'grip' }, 2],
    [{ e: 'rune', j: rng.int(3) }, 5], [{ e: 'runeSelf', j: rng.int(3) }, 2], [{ e: 'runesLen' }, 2], [{ e: 'runesIter' }, 2],
  ])
  return { place, end }
}

/** What the autorun reads, on a live root; a holder reads `held`, the variable its parent reader refreshed. */
function read(r: Reader, root: any, held?: any): void {
  if ('hold' in r) {
    if (held) readEnd(r.hold, held)
    return
  }
  if ('top' in r) {
    if (r.top === 'benchLen') void root.bench.length
    else if (r.top === 'benchIter') void root.bench.toArray()
    else void Array.from(root.locker.entries())
    return
  }
  const pl = r.place
  const node = pl.p === 'weapon' ? root.weapon : pl.p === 'spare' ? root.spare : pl.p === 'bench' ? root.bench.at(pl.i) : root.locker.get(pl.k)
  if (!node) return
  readEnd(r.end, node)
}

function readEnd(end: End, node: any): void {
  switch (end.e) {
    case 'self': return void node
    case 'id': return void idOf(node)
    case 'name': return void node.name
    case 'damage': return void node.damage
    case 'color': return void node.grip.color
    case 'grip': return void node.grip
    case 'rune': { const x = node.runes.at(end.j); if (x) void x.power; return }
    case 'runeSelf': return void node.runes.at(end.j)
    case 'runesLen': return void node.runes.length
    case 'runesIter': return void node.runes.toArray()
  }
}

const placeOf = (cap: Cap, pl: Place): CBlade | null =>
  pl.p === 'weapon' ? cap.weapon : pl.p === 'spare' ? cap.spare : pl.p === 'bench' ? cap.bench[pl.i] ?? null : cap.locker.find(([k]) => k === pl.k)?.[1] ?? null

// ---- the oracle of the wake-ups (54): H5 to H7 from the two captures ------------------------------------------------------

/** A place that held `b` before and holds `a` after, for a reader that read the node itself (`itself`) or things through it. */
function wakeNode(b: { node: any } | null | undefined, a: { node: any } | null | undefined, itself: boolean, through: () => boolean): boolean {
  if (!b && !a) return false
  if (!b || !a) return true // empty one time and not the other
  if (b.node === a.node) return itself ? false : through() // the same node: its things decide
  // two nodes: the occupant of the place changed identity, so a reader that read the place wakes, whatever it read through it
  // and even with equal values (decision B)
  return true
}

/** A holder of the node `b` of a place that `a` took (a pair: `b` is dead, `a` is another node): the descent of H7 to H9. */
function descent(end: End, b: CBlade, a: CBlade): boolean {
  switch (end.e) {
    case 'self': return false // it reads nothing of the node
    case 'id': return true // H11: a holder that calls idOf is woken by the replacement
    case 'name': return b.name !== a.name
    case 'damage': return b.damage !== a.damage
    case 'color': case 'grip': return true // a place read on the held node (its grip)
    // reading `held.runes` reads a place (H7 table): it wakes at every replacement, whatever it reads after
    case 'rune': case 'runeSelf': case 'runesLen': case 'runesIter': return true
  }
}

function wake(r: Reader, B: Cap, A: Cap): boolean {
  if ('hold' in r) {
    // a holder of the node of `weapon`: paired with the new node if the place changed identity (the old node is dead then),
    // otherwise it reads the same node and its things decide
    if (B.weapon.node === A.weapon.node) return wake({ place: { p: 'weapon' }, end: r.hold }, B, A)
    return isAlive(B.weapon.node) ? false : descent(r.hold, B.weapon, A.weapon)
  }
  if ('top' in r) {
    if (r.top === 'benchLen') return B.bench.length !== A.bench.length
    if (r.top === 'benchIter') {
      return B.bench.length !== A.bench.length || B.bench.some((b, i) => wakeNode(b, A.bench[i], true, () => false))
    }
    const kb = B.locker.map(([k]) => k).join()
    const ka = A.locker.map(([k]) => k).join()
    if (kb !== ka) return true
    return B.locker.some(([, b], i) => wakeNode(b, A.locker[i][1], true, () => false))
  }
  const b = placeOf(B, r.place)
  const a = placeOf(A, r.place)
  const end = r.end
  switch (end.e) {
    case 'self': case 'id': return wakeNode(b, a, true, () => false)
    case 'name': return wakeNode(b, a, false, () => b!.name !== a!.name)
    case 'damage': return wakeNode(b, a, false, () => b!.damage !== a!.damage)
    case 'color': return wakeNode(b, a, false, () => wakeNode(b!.grip, a!.grip, false, () => b!.grip.color !== a!.grip.color))
    case 'grip': return wakeNode(b, a, false, () => wakeNode(b!.grip, a!.grip, true, () => false))
    case 'rune': return wakeNode(b, a, false, () => wakeNode(b!.runes[end.j], a!.runes[end.j], false, () => b!.runes[end.j].power !== a!.runes[end.j].power))
    case 'runeSelf': return wakeNode(b, a, false, () => wakeNode(b!.runes[end.j], a!.runes[end.j], true, () => false))
    case 'runesLen': return wakeNode(b, a, false, () => b!.runes.length !== a!.runes.length)
    case 'runesIter':
      return wakeNode(b, a, false, () => b!.runes.length !== a!.runes.length || b!.runes.some((x, i) => wakeNode(x, a!.runes[i], true, () => false)))
  }
}

// ---- the oracle of the hand-over (55): what the reader reads at the end of its path -------------------------------------

function valueKey(r: Reader, cap: Cap): string {
  if ('hold' in r) return valueKey({ place: { p: 'weapon' }, end: r.hold }, cap) // handed over: it follows the node of `weapon`
  if ('top' in r) {
    if (r.top === 'benchLen') return String(cap.bench.length)
    if (r.top === 'benchIter') return cap.bench.map(b => b.id).join()
    return cap.locker.map(([k, b]) => `${k}:${b.id}`).join()
  }
  const b = placeOf(cap, r.place)
  if (!b) return 'no place'
  const end = r.end
  // a reader of the place wakes when the occupant changed identity (removed and re-added in one step, decision B): the id leads
  const at = `${b.id}|`
  switch (end.e) {
    case 'self': case 'id': return b.id
    case 'name': return at + b.name
    case 'damage': return at + String(b.damage)
    case 'color': return `${at}${b.grip.id}|${b.grip.color}`
    case 'grip': return at + b.grip.id
    case 'rune': return at + (b.runes[end.j] ? `${b.runes[end.j].id}|${b.runes[end.j].power}` : 'no position')
    case 'runeSelf': return at + (b.runes[end.j] ? b.runes[end.j].id : 'no position')
    case 'runesLen': return at + String(b.runes.length)
    case 'runesIter': return at + b.runes.map(x => x.id).join()
  }
}

// ---- operations ------------------------------------------------------------------------------------------------------

type Kind =
  | 'leaf' | 'assignNew' | 'assignEntry' | 'assignNull' | 'spareSet' | 'move' | 'gripAssign'
  | 'benchPush' | 'benchPop' | 'benchShift' | 'benchInsert' | 'lockerSet' | 'lockerSetNew' | 'lockerDelete'
  | 'runePush' | 'runePop' | 'runeShift' | 'runeSet' | 'nested'
interface Op { k: Kind; a: number; b: number; c: number; d: number; sub?: Op[] }

const REPLACING: Array<[Kind, number]> = [
  ['assignNew', 14], ['assignEntry', 6], ['move', 8], ['gripAssign', 4], ['benchShift', 4], ['benchInsert', 4], ['lockerSet', 5],
  ['runeShift', 2], ['runeSet', 3],
]
/** Writes that only grow a collection or write a leaf: no place ever changes occupant, so today's core is exact on them. */
const SAFE: Array<[Kind, number]> = [['leaf', 14], ['spareSet', 2], ['benchPush', 5], ['lockerSetNew', 4], ['runePush', 4]]
/** Writes that remove: an occupant removed and a node added at the same place in one transaction is a replacement too. */
const REMOVING: Array<[Kind, number]> = [['assignNull', 2], ['benchPop', 2], ['lockerDelete', 3], ['runePop', 2]]

/** `control`: no replacement of any kind; `grow`: the removals too (no moved occupant, so the values decide); `full`: everything. */
type Mode = 'control' | 'grow' | 'full'

function genOps(rng: Rng, n: number, mode: Mode, allowNested = true): Op[] {
  const table: Array<[Kind, number]> = [
    ...SAFE, ...(mode === 'control' ? [] : REMOVING), ...(mode === 'full' ? REPLACING : []),
    ...(allowNested ? [['nested', 5] as [Kind, number]] : []),
  ]
  return Array.from({ length: n }, () => {
    const k = rng.weighted(table)
    const op: Op = { k, a: rng.int(1000000), b: rng.int(1000000), c: rng.int(1000000), d: rng.int(1000000) }
    if (k === 'nested') op.sub = genOps(rng, rng.range(1, 3), mode, false)
    return op
  })
}

const pickBy = <T>(arr: T[], n: number): T | undefined => (arr.length === 0 ? undefined : arr[n % arr.length])

function apply(c: any, op: Op): void {
  const root = c.root
  const blades = (): any[] => [root.weapon, ...(root.spare ? [root.spare] : []), ...root.bench.toArray(), ...(Array.from(root.locker.values()) as any[])]
  const fresh = (d: Data): any => c.create(Blade, inputOf(d))
  const rng = new Rng(op.d)
  switch (op.k) {
    case 'leaf': {
      const bl = pickBy(blades(), op.a)
      const f = op.b % 4
      if (f === 0) bl.name = NAMES[op.c % 2]
      else if (f === 1) bl.damage = op.c % 3
      else if (f === 2) bl.grip.color = COLORS[op.c % 2]
      else if (bl.runes.length > 0) bl.runes.at(op.c % bl.runes.length).power = op.d % 3
      else bl.damage = op.d % 3
      return
    }
    case 'assignNew': case 'assignEntry': {
      const entry = op.k === 'assignEntry'
      const places: Place[] = [{ p: 'weapon' }, { p: 'spare' }]
      if (!entry) {
        root.bench.toArray().forEach((_: any, i: number) => places.push({ p: 'bench', i }))
        for (const k of root.locker.keys()) places.push({ p: 'locker', k })
      }
      const pl = pickBy(places, op.a) as Place
      const occ = pl.p === 'weapon' ? root.weapon : pl.p === 'spare' ? root.spare : pl.p === 'bench' ? root.bench.at(pl.i) : root.locker.get(pl.k)
      const data = occ ? vary(dataOf(occ), op.b % 3, op.c) : randomData(rng)
      if (entry) {
        if (pl.p === 'weapon') root.weapon = inputOf(data)
        else root.spare = inputOf(data)
        return
      }
      const created = fresh(data)
      if (pl.p === 'weapon') root.weapon = created
      else if (pl.p === 'spare') root.spare = created
      else if (pl.p === 'bench') root.bench.set(pl.i, created)
      else root.locker.set(pl.k, created)
      return
    }
    case 'assignNull': if (root.spare) root.spare = null; return
    case 'spareSet': if (!root.spare) root.spare = fresh(randomData(rng)); return
    case 'move': {
      type Src = { from: 'spare' | 'bench' | 'locker'; node: any }
      const srcs: Src[] = []
      if (root.spare) srcs.push({ from: 'spare', node: root.spare })
      for (const b of root.bench.toArray()) srcs.push({ from: 'bench', node: b })
      for (const b of root.locker.values()) srcs.push({ from: 'locker', node: b })
      const src = pickBy(srcs, op.a)
      if (!src) return
      const dst = (['weapon', 'spare', 'bench', 'locker'] as const)[op.b % 4]
      if (dst === src.from) return
      if (dst === 'weapon') root.weapon = src.node
      else if (dst === 'spare') root.spare = src.node
      else if (dst === 'bench') root.bench.insert(op.c % (root.bench.length + 1), src.node)
      else root.locker.set(KEYS[op.d % KEYS.length], src.node)
      return
    }
    case 'gripAssign': pickBy(blades(), op.a).grip = c.create(Grip, { color: COLORS[op.b % 2] }); return
    case 'benchPush': root.bench.push(fresh(randomData(rng))); return
    case 'benchPop': if (root.bench.length > 0) root.bench.pop(); return
    case 'benchShift': if (root.bench.length > 0) root.bench.shift(); return
    case 'benchInsert': root.bench.insert(op.a % (root.bench.length + 1), fresh(randomData(rng))); return
    case 'lockerSet': root.locker.set(KEYS[op.a % KEYS.length], fresh(randomData(rng))); return
    case 'lockerSetNew': {
      const free = KEYS.filter(k => !root.locker.has(k))
      const k = pickBy(free, op.a)
      if (k !== undefined) root.locker.set(k, fresh(randomData(rng)))
      return
    }
    case 'lockerDelete': {
      const k = pickBy(Array.from(root.locker.keys()) as string[], op.a)
      if (k !== undefined) root.locker.delete(k)
      return
    }
    case 'runePush': pickBy(blades(), op.a).runes.push(c.create(Rune, { power: op.b % 3 })); return
    case 'runePop': { const bl = pickBy(blades(), op.a); if (bl.runes.length > 0) bl.runes.pop(); return }
    case 'runeShift': { const bl = pickBy(blades(), op.a); if (bl.runes.length > 0) bl.runes.shift(); return }
    case 'runeSet': {
      const bl = pickBy(blades(), op.a)
      if (bl.runes.length > 0) bl.runes.set(op.b % bl.runes.length, c.create(Rune, { power: op.c % 3 }))
      return
    }
    case 'nested': {
      try {
        c.transaction(() => {
          for (const s of op.sub ?? []) apply(c, s)
          throw new Error('abandon')
        })
      } catch (e: any) {
        if (e.message !== 'abandon') throw e
      }
    }
  }
}

// ---- one seed --------------------------------------------------------------------------------------------------------

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

interface Result { wake: string | null; handover: string | null }

function runSeed(seed: number, replace: boolean): Result {
  const rng = new Rng(seed)
  const input = {
    weapon: inputOf(randomData(rng)),
    spare: rng.bool(0.5) ? inputOf(randomData(rng)) : null,
    bench: Array.from({ length: rng.range(0, 3) }, () => inputOf(randomData(rng))),
    locker: Object.fromEntries(KEYS.filter(() => rng.bool(0.5)).map(k => [k, inputOf(randomData(rng))])),
  }
  const primary: any = createContainer(Arsenal, { input } as any)
  const replica: any = createContainer(Arsenal, { hydration: clone(primary.getHydration()) } as any)
  const batches: any[] = []
  primary.subscribe((b: any) => batches.push(b))

  const readers = Array.from({ length: 24 }, () => genReader(rng))
  const counters = readers.map(r => {
    const mine = { runs: 0, twin: 0 }
    if ('hold' in r) {
      // the parent reader of the field is created first and writes the variable each time it runs
      let heldP: any
      let heldR: any
      primary.autorun(() => { heldP = primary.root.weapon })
      replica.autorun(() => { heldR = replica.root.weapon })
      primary.autorun(() => { mine.runs++; read(r, primary.root, heldP) })
      replica.autorun(() => { mine.twin++; read(r, replica.root, heldR) })
      return mine
    }
    primary.autorun(() => { mine.runs++; read(r, primary.root) })
    replica.autorun(() => { mine.twin++; read(r, replica.root) })
    return mine
  })
  const tx1 = genOps(rng, rng.range(1, 5), replace ? 'full' : 'control')
  const tx2 = genOps(rng, rng.range(1, 5), replace ? 'grow' : 'control')
  const out: Result = { wake: null, handover: null }

  const play = (ops: Op[]): { woken: boolean[]; twin: boolean[] } | string => {
    const runs = counters.map(x => x.runs)
    const twin = counters.map(x => x.twin)
    const mark = batches.length
    try {
      primary.transaction(() => { for (const o of ops) apply(primary, o) })
    } catch (e: any) {
      return `the root transaction threw: ${e && e.stack ? e.stack : e}`
    }
    try {
      for (const b of batches.slice(mark)) replica.applyBatch(clone(b))
    } catch (e: any) {
      return `the replica rejected the batch: ${e && e.message}`
    }
    const over = counters.findIndex((x, i) => x.runs - runs[i] > 1 || x.twin - twin[i] > 1)
    if (over >= 0) return `reader ${JSON.stringify(readers[over])} ran more than once in one transaction`
    return { woken: counters.map((x, i) => x.runs > runs[i]), twin: counters.map((x, i) => x.twin > twin[i]) }
  }
  const mismatches = (expected: boolean[], got: { woken: boolean[]; twin: boolean[] }): string[] => {
    const lines: string[] = []
    readers.forEach((r, i) => {
      if (expected[i] !== got.woken[i]) lines.push(`reader ${JSON.stringify(r)}: expected ${expected[i] ? 'woken' : 'not woken'}, ${got.woken[i] ? 'woken' : 'not woken'}`)
      else if (got.twin[i] !== got.woken[i]) lines.push(`reader ${JSON.stringify(r)}: ${got.woken[i] ? 'woken' : 'not woken'} on the primary, ${got.twin[i] ? 'woken' : 'not woken'} on the replica`)
    })
    return lines
  }

  const before = capture(primary.root)
  const first = play(tx1)
  if (typeof first === 'string') return { wake: first, handover: first }
  const mid = capture(primary.root)
  const bad1 = mismatches(readers.map(r => wake(r, before, mid)), first)
  if (bad1.length > 0) out.wake = `${bad1.join('\n')}\nops: ${JSON.stringify(tx1)}`

  const second = play(tx2)
  if (typeof second === 'string') return { ...out, handover: second }
  const end = capture(primary.root)
  const bad2 = mismatches(readers.map(r => valueKey(r, mid) !== valueKey(r, end)), second)
  if (bad2.length > 0) out.handover = `${bad2.join('\n')}\nops of the first transaction: ${JSON.stringify(tx1)}\nops of the second: ${JSON.stringify(tx2)}`
  return out
}

const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)
const results = new Map<string, Map<number, Result>>()
const resultsOf = (replace: boolean): Map<number, Result> => {
  const key = String(replace)
  let m = results.get(key)
  if (!m) {
    m = new Map(seeds.map(s => [s, runSeed(s, replace)]))
    results.set(key, m)
  }
  return m
}
function check(replace: boolean, which: keyof Result, label: string): void {
  const failed = Array.from(resultsOf(replace)).filter(([, r]) => r[which] !== null)
  if (failed.length === 0) return
  const shown = failed.slice(0, 2).map(([s, r]) => `seed ${s} (rerun with CRAFTER_SEED=${s}):\n${r[which]}`)
  throw new Error(`${label}: ${failed.length} seed(s) of ${seeds.length} fail; seeds ${failed.slice(0, 20).map(([s]) => s).join(', ')}\n${shown.join('\n\n')}`)
}

describe('random replay of the instance assignment', () => {
  it('54. the wake oracle: a reader runs once if and only if the rule of H5 to H7 says so from the two states; a replica wakes the same readers', () => {
    check(true, 'wake', 'wake oracle')
  })
  it('55. the hand-over oracle: after the replacements, a second transaction wakes a reader if and only if what it reads at the end of its path differs', () => {
    check(true, 'handover', 'hand-over oracle')
  })
  it('the main replay with the option instanceAssign: batches replay (a `replace` of a model field included), inverses undo, refused steps leave no trace, autoruns obey', () => {
    const stats = newStats()
    for (const seed of seeds) {
      const c = genCase(seed, num0('CRAFTER_STEPS', 50), { instanceAssign: true })
      const failure = runCase(c, crafter, stats)
      if (failure !== null) {
        const small = shrinkCase(c, x => runCase(x, crafter) !== null)
        throw new Error(
          [
            `INSTANCE ASSIGN REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed})`,
            `first failure: ${failure}`,
            `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${runCase(small, crafter)}`,
            `shrunk case: ${JSON.stringify(small)}`,
          ].join('\n'),
        )
      }
    }
    if (SINGLE === null && seeds.length >= 100) expect({ instances: (stats.instances ?? 0) > 0 }).toEqual({ instances: true })
  })
  it('54 control. the same wake oracle with every replacement switched off holds today (it validates the oracle)', () => {
    check(false, 'wake', 'control, wake oracle')
  })
  it('55 control. the same hand-over oracle with every replacement switched off holds today', () => {
    check(false, 'handover', 'control, hand-over oracle')
  })
})
