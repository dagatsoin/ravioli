/**
 * Random replay of the root reconciled with an entry (spec/API.md section 5, "The root reconciled with an entry, and the
 * free container", RC1 to RC8; choice 68, lot C68a, test 24). A fixed schema, `Hub { name, rows, spare, side, tags, marks,
 * fav }` over `Row { label, n }`, a random state, and a run of random root transactions: plain writes (a push, a shift, a
 * move from a list to the other, a rename, a reference), and `container.reconcile` of an entry taken, at random points, from
 * a hydration state saved earlier in the run, from a snapshot saved earlier, and from the snapshot of another run. A
 * transaction is either the reconcile alone (the first three oracles apply) or mixed with plain writes before and after it.
 * Oracles:
 *  - after a reconcile alone, the user snapshot equals the entry's; after a wire form, the hydration state deeply equals it
 *    (RC5);
 *  - a replica fed by the batches has the same hydration after each transaction;
 *  - the reference applier replays each batch on the hydration before and gives the hydration after, and the inverse gives
 *    the one before back.
 * Not vacuous: over the run, a reconcile met an instance that left, one that moved from a list to another, one born again with
 * its id (it died earlier in the run), and a reference (the entry names its target).
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import { CrafterError, createContainer, idOf, list, model, nullable, num, pathOf, reference, set, str } from '../../src'
import { applyPatches, fingerprint, toUserSnapshot } from './tools/applier'
import { Rng } from './tools/rng'

const Row = model('Row', { label: str, n: num })
const Hub = model('Hub', {
  name: str,
  rows: list(Row),
  spare: list(Row),
  side: nullable(Row),
  tags: list(str),
  marks: set(str),
  fav: reference(Row, { onDelete: 'nullify' }),
})

const num0 = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const SEEDS = num0('CRAFTER_SEEDS', 100)
const STEPS = num0('CRAFTER_STEPS', 14)
const START = num0('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

const LABELS = ['a', 'b', 'c', 'd']
const TAGS = ['x', 'y', 'z', 'w']
const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const randomRow = (rng: Rng): any => ({ label: rng.pick(LABELS), n: rng.int(3) })
const randomInput = (rng: Rng): any => ({
  name: rng.pick(['n0', 'n1', 'n2']),
  rows: Array.from({ length: rng.range(0, 4) }, () => randomRow(rng)),
  spare: Array.from({ length: rng.range(0, 2) }, () => randomRow(rng)),
  side: rng.bool(0.3) ? randomRow(rng) : null,
  tags: Array.from(new Set(Array.from({ length: rng.range(0, 3) }, () => rng.pick(TAGS)))),
  marks: Array.from(new Set(Array.from({ length: rng.range(0, 3) }, () => rng.pick(TAGS)))),
})

/** id to place of every node the tree holds. */
function placed(root: any): Map<string, string | undefined> {
  const m = new Map<string, string | undefined>()
  const nodes = [...root.rows.toArray(), ...root.spare.toArray()]
  if (root.side !== null) nodes.push(root.side)
  for (const n of nodes) m.set(idOf(n), pathOf(n))
  return m
}

/** A plain write of the run (may be refused: the caller attempts it). */
function plainWrite(rng: Rng, c: any): void {
  const root = c.root
  switch (rng.int(8)) {
    case 0: root.rows.push(c.create(Row, randomRow(rng))); break
    case 1: if (root.rows.length > 0) root.rows.shift(); break
    case 2: if (root.rows.length > 0) root.spare.push(root.rows.at(rng.int(root.rows.length))); break
    case 3: if (root.spare.length > 0) root.rows.push(root.spare.at(0)); break
    case 4: root.name = rng.pick(['n0', 'n1', 'n2', 'n3']); break
    case 5: if (root.rows.length > 0) root.fav = root.rows.at(rng.int(root.rows.length)); break
    case 6: root.tags.push(rng.pick(TAGS)); break
    default: root.side = rng.bool(0.5) ? randomRow(rng) : null
  }
}

interface Met { left: boolean; moved: boolean; reborn: boolean; ref: boolean }

describe('random replay of container.reconcile (RC1 to RC8)', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`24. ${seeds.length} seed(s) of ${STEPS} steps: the root takes the entry, the batches replay, a replica follows`, () => {
    const met: Met = { left: false, moved: false, reborn: false, ref: false }
    let reconciles = 0
    for (const seed of seeds) {
      const where = (what: string): string => `seed ${seed} (CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS}): ${what}`
      const rng = new Rng(seed)
      const c: any = createContainer(Hub, { input: randomInput(rng), origin: 'p', inverse: true } as any)
      const replica: any = createContainer(Hub, { hydration: copyOf(c.getHydration()), origin: 'r' } as any)
      let wireBefore = copyOf(c.getHydration().state)
      let batches: any[] = []
      c.subscribe((b: any) => {
        batches.push(b)
        replica.applyBatch(copyOf(b))
      })
      const savedWires: any[] = []
      const savedSnaps: any[] = []
      const everDead = new Set<string>()
      const attempt = (fn: () => void): void => { try { fn() } catch { /* a refused write: nothing happened */ } }

      for (let step = 0; step < STEPS; step++) {
        // a state to come back to, sometimes
        if (rng.bool(0.4)) savedWires.push(copyOf(c.getHydration().state))
        if (rng.bool(0.3)) savedSnaps.push(copyOf(c.getSnapshot()))

        const before = placed(c.root)
        const doReconcile = rng.bool(0.55)
        let entry: any
        let kind: 'wire' | 'snapshot' | 'other' | 'none' = 'none'
        let alone = false
        if (doReconcile) {
          const pools: Array<'wire' | 'snapshot' | 'other'> = ['other']
          if (savedWires.length > 0) pools.push('wire', 'wire')
          if (savedSnaps.length > 0) pools.push('snapshot')
          kind = rng.pick(pools)
          if (kind === 'wire') entry = copyOf(rng.pick(savedWires))
          else if (kind === 'snapshot') entry = copyOf(rng.pick(savedSnaps))
          else entry = copyOf(createContainer(Hub, { input: randomInput(new Rng(seed * 7919 + step)) } as any).getSnapshot())
          if (kind !== 'wire') entry.fav = null // a $ref of another state names no node of this one
          alone = rng.bool(0.6)
        }
        batches = []
        const wasRef = doReconcile && entry.fav !== null
        try {
          c.transaction(() => {
            if (!alone) for (let i = rng.int(3); i > 0; i--) attempt(() => plainWrite(rng, c))
            if (doReconcile) {
              c.reconcile(entry)
              reconciles++
            }
            if (!alone) for (let i = rng.int(3); i > 0; i--) attempt(() => plainWrite(rng, c))
          })
        } catch (e: any) {
          // a plain write caught inside the function can doom the transaction: it is refused whole
          if (!(e instanceof CrafterError)) throw e
          if (doReconcile && alone) throw new Error(where(`the reconcile of a ${kind} entry failed: ${e && e.code} ${e && e.message}`))
          expect(copyOf(c.getHydration().state)).toEqual(wireBefore)
          continue
        }
        const after = placed(c.root)
        const wireAfter = copyOf(c.getHydration().state)

        // oracles
        if (doReconcile && alone) {
          if (kind === 'wire') {
            // the hydration state is the wire form given (RC5)
            expect([where('the hydration state is not the wire form given'), wireAfter]).toEqual([where('the hydration state is not the wire form given'), entry])
            expect(c.getSnapshot()).toEqual(toUserSnapshot(entry))
          } else {
            expect(c.getSnapshot()).toEqual(entry)
          }
        }
        expect([where('the replica differs'), copyOf(replica.getHydration().state)]).toEqual([where('the replica differs'), wireAfter])
        if (batches.length > 0) {
          expect(batches).toHaveLength(1)
          const b = batches[0]
          expect([where('batch does not replay'), fingerprint(applyPatches(copyOf(wireBefore), copyOf(b.patches)))])
            .toEqual([where('batch does not replay'), fingerprint(wireAfter)])
          expect([where('inverse does not replay'), fingerprint(applyPatches(copyOf(wireAfter), copyOf(b.inverse)))])
            .toEqual([where('inverse does not replay'), fingerprint(wireBefore)])
        } else {
          expect(wireAfter).toEqual(wireBefore)
        }

        // what the reconcile met
        if (doReconcile) {
          for (const [id, place] of before) {
            if (!after.has(id)) {
              everDead.add(id)
              met.left = true
            } else if (after.get(id) !== place) {
              const parent = (p: string | undefined): string => String(p).split('/')[1]
              if (parent(after.get(id)) !== parent(place)) met.moved = true
            }
          }
          for (const id of after.keys()) if (!before.has(id) && everDead.has(id)) met.reborn = true
          if (wasRef) met.ref = true
        } else {
          for (const id of before.keys()) if (!after.has(id)) everDead.add(id)
        }
        wireBefore = wireAfter
      }
    }
    // not vacuous
    expect(reconciles).toBeGreaterThan(0)
    if (seeds.length >= 50) expect(met).toEqual({ left: true, moved: true, reborn: true, ref: true })
  })
})
