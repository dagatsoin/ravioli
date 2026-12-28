/**
 * Random replay of the free rank (spec/FREE-RANK.md, section 4 and section 5: FR1, FR2, FR8, `hold`, FR7). Own small
 * driver; `tools/exec.ts` is not used. The start state holds ids `p:<n>:<r>` for the next twenty batch numbers (made by
 * twenty steps on a first container, whose hydration is then put back to batch 0), so that the steps with no key meet held
 * ids. Three kinds of container: `createContainer`, `createObservableContainer`, a free container. Held steps with their
 * undo run on the first only: the two others have no public `hold`, and the free one no transaction (abandoned nested
 * transactions run on the first two).
 *
 * Oracles, after each step: (a) the ids of the live nodes are distinct, the keys of each list are distinct; (b) a twin
 * hydrated before the step and given the same step has the same hydration and minted the same ids; (c) a replica that
 * applies the batch equals the source. A step that is not made to fail passes. Not vacuous: over the seeds, held ids were
 * really met, by nodes and by cells: the same step is also run on a control of another origin (`q`), which holds no id of
 * its own prefix and so takes the ranks of a step with no collision; in some steps a node, and in some a cell, of the
 * source takes another rank than the control's. And a step was held and undone, abandoned a nested transaction, was
 * refused.
 *
 * Red today: the first mint of a step with no key meets a held id (`DUPLICATE_ID`).
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS (at most 20), CRAFTER_SEED_START, CRAFTER_SEED
 */
import { createContainer, createObservableContainer, idOf, list, model, nullable, str } from '../../src'
import { makeFree } from '../named/c68-rig'
import { Rng } from './tools/rng'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const SEEDS = num('CRAFTER_SEEDS', 60)
const STEPS = Math.min(num('CRAFTER_STEPS', 14), 20)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)
const AHEAD = 20

const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const Item = model('Item', { title: str, tags: list(str) })
const Doc = model('Doc', { items: list(Item), tags: list(str), one: nullable(Item) })

/** What one step does: a pure function of its seed and of the state, so that a twin given the same seed does the same. */
interface Step {
  seed: number
  how: 'commit' | 'refuse' | 'held'
}

interface Met { node: number; entry: number; cell: number; undone: number; abandoned: number; refused: number }

const noMet = (): Met => ({ node: 0, entry: 0, cell: 0, undone: 0, abandoned: 0, refused: 0 })

/** The nodes' ids and the keys of the cells of primitives of a wire form; throws on an id twice, or a key twice in a list. */
function distinct(wire: any, where: string): { nodes: Set<string>; cells: Set<string> } {
  const nodes = new Set<string>()
  const cells = new Set<string>()
  const walk = (v: any): void => {
    if (v === null || typeof v !== 'object') return
    if (Array.isArray(v)) { v.forEach(walk); return }
    if (Array.isArray(v.$list)) {
      const keys = new Set<string>()
      for (const cell of v.$list) {
        if (keys.has(cell.$id)) throw new Error(`${where}: the key ${cell.$id} is twice in a list`)
        keys.add(cell.$id)
        if (cell.value === null || typeof cell.value !== 'object') cells.add(cell.$id)
        walk(cell.value)
      }
      return
    }
    if (typeof v.$id === 'string') {
      if (nodes.has(v.$id)) throw new Error(`${where}: two nodes have the id ${v.$id}`)
      nodes.add(v.$id)
    }
    if (Array.isArray(v.$added)) for (const c of v.$added) walk(c.value)
    for (const k of Object.keys(v)) if (k !== '$id' && k !== '$added') walk(v[k])
  }
  walk(wire)
  return { nodes, cells }
}

/** The `<key>:<rank>` of the ids of `origin` among `ids` that are not in `old`, sorted. */
const minted = (ids: Iterable<string>, origin: string, old: Set<string> = new Set()): string[] =>
  Array.from(ids).filter(id => id.startsWith(`${origin}:`) && !old.has(id)).map(id => id.slice(origin.length + 1)).sort()

// ---- one kind of container ------------------------------------------------------------------------------------------------

interface Kind {
  name: string
  /** The hydration of a state that holds ids of the next twenty batch numbers, at batch 0. */
  start(rng: Rng): any
  make(state: any, origin: string): any
  /** Runs the step; returns the ids the step minted and could read (nodes), in order. */
  run(c: any, step: Step, met: Met): string[]
}

const container = (x: any): any => x.container ?? x

// ---- createContainer

function docItem(rng: Rng): any {
  return { title: `t${rng.int(9)}`, tags: rng.bool() ? ['a'] : [] }
}

/** One random write of the doc; records the ids of the nodes it minted. */
function docOp(rng: Rng, c: any, minted: string[], met: Met): void {
  const root = c.root
  switch (rng.int(8)) {
    case 0: {
      const t = c.create(Item, docItem(rng))
      root.items.push(t)
      minted.push(idOf(t))
      met.node++
      break
    }
    case 1: {
      root.items.push(docItem(rng))
      minted.push(idOf(root.items.at(root.items.length - 1)))
      met.entry++
      break
    }
    case 2: {
      if (root.one === null) { root.one = docItem(rng); minted.push(idOf(root.one)); met.entry++ } else root.one = null
      break
    }
    case 3: {
      const tags = root.items.length > 0 && rng.bool() ? root.items.at(rng.int(root.items.length)).tags : root.tags
      const w = `w${rng.int(9)}`
      if (rng.bool()) tags.push(w)
      else if (rng.bool()) tags.unshift(w)
      else tags.splice(rng.int(tags.length + 1), 0, w)
      met.cell++
      break
    }
    case 4: {
      root.tags = [...root.tags.toArray(), `v${rng.int(9)}`]
      met.cell++
      break
    }
    case 5: if (root.items.length > 0) root.items.splice(rng.int(root.items.length), 1); break
    case 6: if (root.tags.length > 0) root.tags.splice(rng.int(root.tags.length), 1); break
    default: {
      // an abandoned nested transaction: its ids are given back
      try {
        c.transaction(() => {
          const t = c.create(Item, docItem(rng))
          root.items.push(t)
          minted.push('abandoned', idOf(t))
          root.tags.push('gone')
          throw new Error('inner')
        })
      } catch (e: any) {
        if (e.message !== 'inner') throw e
      }
      met.abandoned++
    }
  }
}

const docKind: Kind = {
  name: 'createContainer',
  start(rng) {
    const c: any = createContainer(Doc, { input: { items: [], tags: ['x'], one: null } as any, origin: 'p' })
    for (let n = 1; n <= AHEAD; n++) {
      c.transaction(() => {
        c.root.items.push(c.create(Item, { title: `held${n}`, tags: ['h'] }))
        c.root.tags.push(`held${n}`)
        if (rng.bool()) c.root.items.push(c.create(Item, { title: `held${n}b`, tags: [] }))
      })
    }
    const h = copyOf(c.getHydration()) as any
    h.batch = 0
    return h
  },
  make: (state, origin) => createContainer(Doc, { hydration: copyOf(state), origin }),
  run(c, step, met) {
    const rng = new Rng(step.seed)
    const minted: string[] = []
    const body = (): void => {
      for (let i = rng.range(1, 4); i > 0; i--) docOp(rng, c, minted, met)
      if (step.how === 'refuse') throw new Error('refused')
    }
    if (step.how === 'held') {
      c.hold(body)
      if (c.held !== undefined) {
        expect(c.held.undo()).toBe(true)
        met.undone++
      }
    } else c.transaction(body)
    return minted
  },
}

// ---- createObservableContainer

const observableKind: Kind = {
  name: 'createObservableContainer',
  start(rng) {
    const c: any = createObservableContainer({ origin: 'p' })
    c.transaction(() => { c.observable({ rows: [{ v: 0 }], tags: ['x'] }) })
    // the steps 2 to 21 hold ids, and so does step 1 (the object above): the start is then put back to batch 0
    for (let n = 2; n <= AHEAD; n++) {
      c.transaction(() => {
        const o = c.root.at(0)
        o.rows.push({ v: n })
        o.tags.push(`h${n}`)
        if (rng.bool()) c.observable({ v: n })
      })
    }
    const h = copyOf(c.getHydration()) as any
    h.batch = 0
    return h
  },
  make: (state, origin) => createObservableContainer({ hydration: copyOf(state), origin }),
  run(c, step, met) {
    const rng = new Rng(step.seed)
    const minted: string[] = []
    const op = (): void => {
      const o: any = c.root.at(0)
      switch (rng.int(6)) {
        case 0: minted.push(idOf(c.observable({ v: rng.int(9) }))); met.node++; break
        case 1: o.rows.push({ v: rng.int(9) }); minted.push(idOf(o.rows.at(o.rows.length - 1))); met.entry++; break
        case 2: o.tags.push(`w${rng.int(9)}`); met.cell++; break
        case 3: if (o.rows.length > 0) o.rows.splice(rng.int(o.rows.length), 1); break
        case 4: if (o.tags.length > 0) o.tags.splice(rng.int(o.tags.length), 1); break
        default: {
          try {
            c.transaction(() => {
              minted.push('abandoned', idOf(c.observable({ v: 1 })))
              o.tags.push('gone')
              throw new Error('inner')
            })
          } catch (e: any) {
            if (e.message !== 'inner') throw e
          }
          met.abandoned++
        }
      }
    }
    c.transaction(() => {
      for (let i = rng.range(1, 4); i > 0; i--) op()
      if (step.how === 'refuse') throw new Error('refused')
    })
    return minted
  },
}

// ---- a free container: each step is one reconcile of an entry made from the content

const freeKind: Kind = {
  name: 'createFreeContainer',
  start(rng) {
    const owner = makeFree({ origin: 'p', input: { rows: [], l: ['x'] } })
    for (let n = 1; n <= AHEAD; n++) {
      const snap: any = owner.container.getSnapshot()
      const rows = [...snap.rows, { v: n }]
      if (rng.bool()) rows.push({ v: n + 100 })
      owner.reconcile({ rows, l: [...snap.l, `h${n}`] })
    }
    const h = copyOf(owner.container.getHydration()) as any
    h.batch = 0
    return h
  },
  make: (state, origin) => makeFree({ hydration: copyOf(state), origin }),
  run(owner, step, met) {
    const rng = new Rng(step.seed)
    const entry: any = copyOf(owner.container.getSnapshot())
    for (let i = rng.range(1, 3); i > 0; i--) {
      switch (rng.int(5)) {
        case 0: entry.rows.push({ v: rng.int(9) }); met.entry++; break
        case 1: entry.l.splice(rng.int(entry.l.length + 1), 0, `w${rng.int(9)}`); met.cell++; break
        case 2: if (entry.rows.length > 0) entry.rows.pop(); break
        case 3: if (entry.l.length > 0) entry.l.splice(rng.int(entry.l.length), 1); break
        default: entry[`k${rng.int(3)}`] = { v: rng.int(9) }; met.entry++
      }
    }
    if (step.how === 'refuse') entry.bad = () => 1
    owner.reconcile(entry)
    return []
  },
}

// ---- the run ----------------------------------------------------------------------------------------------------------------

describe('random replay of the free rank', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it.each([docKind, observableKind, freeKind].map(k => [k.name, k] as [string, Kind]))(
    `[FR1, FR2, FR7, FR8, section 4] %s, ${seeds.length} seed(s) of ${STEPS} steps: ids stay distinct, a twin mints the same ids, a replica follows`,
    (_name, kind) => {
      const met = noMet()
      let nodesOnHeld = 0
      let cellsOnHeld = 0
      for (const seed of seeds) {
        const rng = new Rng(seed)
        const state = kind.start(rng)
        const source = kind.make(state, 'p')
        const replica = kind.make(state, 'r')
        const c = container(source)
        const batches: any[] = []
        c.subscribe((b: any) => { batches.push(copyOf(b)) })

        for (let i = 0; i < STEPS; i++) {
          const where = `seed ${seed} step ${i} (CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`
          const how = rng.weighted<Step['how']>([['commit', 7], ['refuse', 1], ['held', kind === docKind ? 2 : 0]])
          const step: Step = { seed: rng.int(1 << 30), how }
          const before: any = copyOf(c.getHydration())
          const twin = kind.make(before, 'p')
          const control = kind.make(before, 'q')
          batches.length = 0

          const attempt = (x: any, m: Met): { minted: string[]; error: string | null } => {
            const minted: string[] = []
            try {
              minted.push(...kind.run(x, step, m))
            } catch (e: any) {
              return { minted, error: String(e.code ?? e.message) }
            }
            return { minted, error: null }
          }
          const a = attempt(source, met)
          const b = attempt(twin, noMet())
          const free = attempt(control, noMet())

          if (how === 'refuse') {
            expect([where, a.error]).toEqual([where, kind === freeKind ? 'INVALID_VALUE' : 'refused'])
            expect([where, copyOf(c.getHydration())]).toEqual([where, before])
            met.refused++
          } else {
            expect([where, a.error]).toEqual([where, null])
          }
          // (b) the twin
          expect([where, b.error, b.minted]).toEqual([where, a.error, a.minted])
          expect([where, container(twin).getHydration()]).toEqual([where, c.getHydration()])
          if (how === 'held') {
            expect([where, copyOf(c.getHydration())]).toEqual([where, before])
            expect([where, batches.length]).toEqual([where, 0])
          }
          // (a) distinct
          const after = distinct(c.getHydration().state, where)
          // the collisions really met: other ranks than on the control, which has none
          if (a.error === null) {
            const old = distinct(before.state, where)
            const other = distinct(container(control).getHydration().state, where)
            const differ = (x: string[], y: string[]): boolean => x.join() !== y.join()
            if (differ(minted(after.nodes, 'p', old.nodes), minted(other.nodes, 'q')) || differ(minted(a.minted, 'p'), minted(free.minted, 'q'))) nodesOnHeld++
            if (differ(minted(after.cells, 'p', old.cells), minted(other.cells, 'q'))) cellsOnHeld++
          }
          // (c) the replica
          for (const batch of batches) replica.applyBatch(batch)
          expect([where, container(replica).getHydration()]).toEqual([where, c.getHydration()])
        }
      }
      // not vacuous
      expect(nodesOnHeld).toBeGreaterThan(0)
      expect(cellsOnHeld).toBeGreaterThan(0)
      expect(met.entry).toBeGreaterThan(0)
      expect(met.cell).toBeGreaterThan(0)
      if (kind !== freeKind) {
        expect(met.node).toBeGreaterThan(0)
        expect(met.abandoned).toBeGreaterThan(0)
      }
      if (kind === docKind) expect(met.undone).toBeGreaterThan(0)
      if (seeds.length >= 50) expect(met.refused).toBeGreaterThan(0)
    },
  )
})
