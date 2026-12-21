/**
 * Random replay of a held step, the release half (spec/API.md section 3, "A held step", HS1, HS4 to HS6, HS9, HS10;
 * choice 67, lot C67a). The cases of the generator are run unchanged, except that the executor's primary container is
 * given a `transaction` that calls `hold` for every root transaction and releases the step at once when one is
 * held (the replay tool is not touched: the primary is wrapped, nested transactions go straight through). Oracles:
 *  - every existing oracle of `runCase` holds (batches replay on a replica, inverses undo, refused steps leave no
 *    trace, wake-ups): HS10 against what the executor already knows of `transaction`;
 *  - the batches that the primary delivered, as text, are those of the same case run with plain `transaction`
 *    (ids, patches, inverse, order) (HS10);
 *  - no listener is called between the commit of a held step and its release (HS6);
 *  - the run fails when no step was held (the oracle would be vacuous).
 * The undo half (lot C67b) is the last describe of this file.
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { isAlive } from '../../src'
import { newStats, runCase } from './tools/exec'
import { genCase } from './tools/ops'
import { caseSize, shrinkCase } from './tools/shrink'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 100)
const STEPS = num('CRAFTER_STEPS', 40)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

interface Run {
  /** the batches delivered to the first listener of the primary, as text */
  batches: string[]
  held: number
  leaks: number
}

/** An api whose primary container (origin 'p') holds every root transaction when `useHold`, and records what it delivers. */
function apiFor(useHold: boolean, run: Run): any {
  return {
    ...crafter,
    createContainer: (type: any, options: any) => {
      const target: any = (crafter as any).createContainer(type, options)
      if (options === undefined || options.origin !== 'p') return target
      let depth = 0
      let holding = false
      let delivering = false
      let first = true // only the first listener of the primary is recorded
      const proxy: any = new Proxy(target, {
        get(t: any, key: PropertyKey) {
          if (key === 'transaction') {
            return (fn: any, opts?: any) => {
              if (!useHold || depth > 0) return t.transaction(fn, opts)
              if (t.held !== undefined) t.held.release() // a step queued by an observer, held after the wrapper left
              depth++
              holding = true
              let result: any
              try {
                result = t.hold(fn, opts)
              } finally {
                depth--
              }
              const handle = t.held
              if (handle !== undefined) {
                run.held++
                if (handle.id !== t.batchId) throw new Error('held.id is not batchId')
                delivering = true
                holding = false
                try { handle.release() } finally { delivering = false }
                if (t.held !== undefined) throw new Error('held after release')
              }
              holding = false
              return result
            }
          }
          if (key === 'subscribe') {
            return (listener: any) => {
              const record = first
              first = false
              return t.subscribe((b: any) => {
                if (holding && !delivering) run.leaks++
                if (record) run.batches.push(JSON.stringify(b))
                listener(b)
              })
            }
          }
          const v = Reflect.get(t, key, t)
          return typeof v === 'function' ? v.bind(t) : v
        },
      })
      return proxy
    },
  }
}

const fresh = (): Run => ({ batches: [], held: 0, leaks: 0 })

describe('random replay of hold and release', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  for (const transactions of [false, true]) {
    it(`${seeds.length} seed(s) of ${STEPS} steps${transactions ? ' with nested transactions' : ''}: every root transaction held then released changes nothing`, () => {
      const stats = newStats()
      let held = 0
      for (const seed of seeds) {
        const c = genCase(seed, STEPS, { transactions })
        const plain = fresh()
        const heldRun = fresh()
        const base = runCase(c, apiFor(false, plain))
        const failure = runCase(c, apiFor(true, heldRun), stats)
        held += heldRun.held
        if (base !== null) throw new Error(`the plain run of seed ${seed} fails by itself: ${base}`)
        const verdict = failure !== null
          ? failure
          : heldRun.leaks > 0
            ? `${heldRun.leaks} listener call(s) between the commit of a held step and its release (HS6)`
            : JSON.stringify(heldRun.batches) !== JSON.stringify(plain.batches)
              ? 'the batches delivered differ from those of the run with plain transaction (HS10)'
              : null
        if (verdict !== null) {
          const small = shrinkCase(c, x => runCase(x, apiFor(true, fresh())) !== null)
          const smallFailure = runCase(small, apiFor(true, fresh()))
          throw new Error(
            [
              `HOLD REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS})`,
              `first failure: ${verdict}`,
              `shrunk to ${small.steps.length} step(s), ${caseSize(small)} item(s): ${smallFailure}`,
              `shrunk case: ${JSON.stringify(small)}`,
            ].join('\n'),
          )
        }
      }
      // the run is not vacuous: steps were held (a core without `hold` cannot get here: it fails above)
      expect(held).toBeGreaterThan(0)
    })
  }
})

// ---- the undo half (HS12 to HS14; choice 67, lot C67b) ---------------------------------------------------------------
// Own generator over the `Doc` rig of hold-undo-rig.ts (the executor of the replay tool cannot see a step that left no
// trace). Per seed: some plain steps on a container `h` and on its twin `t`; readers (autoruns on paths of the model) are
// created on both, one disposed; `h` holds a random step and undoes it, `t` never runs it; readers are created on both
// after the undo; K more steps run on both. Oracles (HS14): after the undo `show()` (snapshot, hydration, batchId,
// lastBatch) equal, the ids that existed are the same objects; after each later step the same show(), the same batches
// and ids; the runs of every reader since the undo equal those of the twin. Not vacuous: over the seeds, an undo met a
// removed instance, a replaced one, a reference retarget and a nullify.
import { Rng } from './tools/rng'
import { docTable, ROWS, rig, show } from '../named/hold-undo-rig'
import type { R } from '../named/hold-undo-rig'

const READS: Array<(root: any) => unknown> = [
  root => root.name,
  root => root.todos.length,
  root => (root.todos.length > 0 ? root.todos.at(0).title : '-'),
  root => root.tags.length,
  root => root.scores.get('a'),
  root => (root.pinned === null ? '-' : root.pinned.title),
  root => (root.widgets.length > 0 ? root.widgets.at(0).kid.title : '-'),
  root => (root.fav === null ? '-' : root.fav.title),
  root => root.labels.size,
  root => root.archive.toArray().map((x: any) => x.title).join(','),
]

interface Reader { runs: number; mark: number; dispose: () => void }

function readerOn(x: R, which: number): Reader {
  const rec: Reader = { runs: 0, mark: 0, dispose: () => undefined }
  // the last kinds hold an instance taken when the reader is created (the case of the readers that outlive a removal)
  const captured: any = which === READS.length ? (x.root.todos.length > 0 ? x.root.todos.at(0) : null)
    : which === READS.length + 1 ? (x.root.widgets.length > 0 ? x.root.widgets.at(0).kid : null) : null
  rec.dispose = x.c.autorun(() => {
    rec.runs++
    try {
      if (which < READS.length) READS[which](x.root)
      else if (captured !== null && isAlive(captured)) void captured.title
    } catch { /* the read of an empty place: the reader keeps what it read */ }
  })
  return rec
}

const rowsOf = (picks: number[]) => (x: R) => (root: any): void => { for (const i of picks) ROWS[i][1](root, x.c) }

const attempt = (fn: () => unknown): void => { try { fn() } catch { /* a refused or failed step: both containers do the same */ } }

describe('random replay of hold and undo (HS14)', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)
  const NAMES = ROWS.map(r => r[0])

  it(`${seeds.length} seed(s): an undone step leaves the container as if it never ran`, () => {
    const met = new Set<string>()
    let undone = 0
    for (const seed of seeds) {
      const rng = new Rng(seed)
      const h = rig('both')
      const t = rig('both')
      const pick = (n: number): number[] => Array.from({ length: n }, () => rng.int(ROWS.length))
      const plain = (picks: number[]): void => { for (const x of [h, t]) attempt(() => x.c.transaction(rowsOf(picks)(x))) }
      const where = (what: string): string => `seed ${seed} (CRAFTER_SEED=${seed}): ${what}`

      for (let i = rng.range(0, 3); i > 0; i--) plain(pick(rng.range(1, 2)))
      expect(show(h.c)).toEqual(show(t.c))

      // readers created before, one disposed
      const readers: Array<[Reader, Reader]> = []
      for (let i = rng.range(2, 5); i > 0; i--) {
        const which = rng.int(READS.length + 2)
        readers.push([readerOn(h, which), readerOn(t, which)])
      }
      const gone = readers[rng.int(readers.length)]
      gone[0].dispose()
      gone[1].dispose()

      // the held step, then its undo
      const picks = pick(rng.range(1, 3))
      const table = docTable(h.root)
      const before = show(h.c)
      attempt(() => h.c.hold(rowsOf(picks)(h)))
      if (h.c.held === undefined) { // refused, failed or unchanged: nothing was held
        expect(show(h.c)).toEqual(before)
        continue
      }
      expect(h.c.held.undoable).toBe(true)
      for (const i of picks) met.add(NAMES[i])
      expect(h.c.held.undo()).toBe(true)
      undone++
      expect(show(h.c)).toEqual(show(t.c))
      const after = docTable(h.root)
      for (const [id, inst] of table) {
        if (after.get(id) !== inst) throw new Error(where(`the instance ${id} is not the same object after the undo`))
      }
      expect(h.got).toEqual(t.got) // the batch of the undone step was never delivered

      // readers created after the undo
      for (let i = rng.range(1, 3); i > 0; i--) {
        const which = rng.int(READS.length + 2)
        readers.push([readerOn(h, which), readerOn(t, which)])
      }
      for (const [a, b] of readers) { a.mark = a.runs; b.mark = b.runs }

      // later steps: the same batches, the same ids, the same wake-ups
      for (let i = rng.range(2, 5); i > 0; i--) {
        plain(pick(rng.range(1, 2)))
        expect(show(h.c)).toEqual(show(t.c))
        expect(h.got).toEqual(t.got)
        expect(docTable(h.root).size).toBe(docTable(t.root).size)
        expect([...docTable(h.root).keys()].sort()).toEqual([...docTable(t.root).keys()].sort())
        readers.forEach(([a, b], k) => {
          if (a.runs - a.mark !== b.runs - b.mark) {
            throw new Error(where(`reader ${k} ran ${a.runs - a.mark} time(s) since the undo, ${b.runs - b.mark} on the twin`))
          }
        })
      }
    }
    // not vacuous: the undone steps met a removal, a replacement, a retarget and a nullify
    expect(undone).toBeGreaterThan(0)
    if (seeds.length >= 50) {
      for (const name of ['a list removal', 'replaceAt', 'a reference retarget', 'a nullify written by the commit']) {
        expect([name, met.has(name)]).toEqual([name, true])
      }
    }
  })
})
