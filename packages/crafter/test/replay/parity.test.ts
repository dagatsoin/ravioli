/**
 * Parity between a container with a subscriber and the same container without one (spec/API.md section 3: the
 * patches of a step may be written lazily, but the number advances for every non-empty net change).
 *
 * Per seed, three identical containers get the same random steps:
 *   A  has a subscriber from the start (the reference);
 *   B  never has a subscriber;
 *   C  subscribes and unsubscribes at random between steps, and feeds a replica hydrated at each subscription.
 * After every step, A, B and C must agree on: the outcome (accepted, refused, error code), the batch number, the
 * hydration (number and state), the user snapshot, the wake-ups of their autoruns and computed values, and the errors
 * reported to `onError`. When a batch is emitted, A and C (while subscribed) receive the same one (id, origin,
 * patches, inverse), and the replica of C replays it into the same state.
 *
 * The random steps are written here (the replay tools only run a whole case against one container, so the shared
 * generator cannot drive three containers): same `Rng`, same style of operations as `test/replay/tools/ops.ts`, on a
 * schema with lists, maps, sets, a nullable node, a nullify reference, frozen, opaque and custom fields.
 *
 * Environment: CRAFTER_PARITY_SEEDS (default 150), CRAFTER_PARITY_STEPS (default 40), CRAFTER_PARITY_START (default 1).
 */
import {
  createContainer, CrafterError, custom, frozen, idOf, list, map, model, nullable, num, opaque, reference, set, str,
} from '../../src'
import { applyPatches, fingerprint } from './tools/applier'
import { Counter } from './tools/schema'
import { Rng } from './tools/rng'

const Item = model('Item', { label: str, n: num })
const Hub: any = model('Hub', {
  name: str,
  items: list(Item),
  spare: list(Item),
  slot: nullable(Item),
  marks: list(str),
  byKey: map(Item),
  scores: map(num),
  tags: set(str),
  fav: reference(Item, { onDelete: 'nullify' }),
  meta: frozen({ a: 1 } as { a: number }, { compare: 'content' }),
  ctr: custom('Counter', Counter as any),
  sock: opaque('Sock', (): any => ({ tag: 0 })),
})

const hubInput = (): any => ({
  name: 'hub',
  items: [{ label: 'i0', n: 0 }, { label: 'i1', n: 1 }, { label: 'i2', n: 2 }],
  spare: [{ label: 's0', n: 0 }],
  marks: ['m'],
  ctr: { $custom: 'Counter', state: { n: 0 } },
})

const LABELS = ['a', 'b', 'c', 'd', 'e']
const KEYS = ['k0', 'k1', 'a/b', 'x~y', '~1', '/', '~0']
const META = [{ a: 1 }, { a: 2 }, { a: 1, b: [1, 2] }, { c: { d: null } }]

type OpKind =
  | 'name' | 'label' | 'push' | 'pop' | 'insert' | 'swap' | 'move' | 'splice' | 'setNew' | 'toSpare' | 'fromSpare'
  | 'slot' | 'markPush' | 'markSet' | 'markPop' | 'keySet' | 'keyDelete' | 'scoreSet' | 'scoreDelete' | 'tagAdd'
  | 'tagDelete' | 'favSet' | 'favNull' | 'meta' | 'ctr' | 'sock' | 'pushPop' | 'swapTwice' | 'nestedOk' | 'nestedBad'
  | 'invalid' | 'clearItems' | 'bulk'
  | 'reverse' | 'reverseTwice' | 'sortN' | 'sortNDesc' | 'sortLabel' | 'sortSorted' | 'sortMarks' | 'reverseMarks' | 'sortThrows'

interface Op { k: OpKind; a: number; b: number; c: number }
interface StepSpec { ops: Op[]; throwAfter: number | null }

const WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [
  ['name', 6], ['label', 6], ['push', 6], ['pop', 4], ['insert', 3], ['swap', 4], ['move', 4], ['splice', 4], ['setNew', 3],
  ['toSpare', 4], ['fromSpare', 3], ['slot', 4], ['markPush', 3], ['markSet', 3], ['markPop', 2], ['keySet', 5],
  ['keyDelete', 3], ['scoreSet', 4], ['scoreDelete', 2], ['tagAdd', 3], ['tagDelete', 2], ['favSet', 4], ['favNull', 2],
  ['meta', 3], ['ctr', 4], ['sock', 3], ['pushPop', 3], ['swapTwice', 2], ['nestedOk', 2], ['nestedBad', 2], ['invalid', 1],
  ['clearItems', 1], ['bulk', 2],
]

/** The reorder variant: the same operations plus `reverse` and `sort` (heavily drawn) on a list of nodes and a list of primitives. */
const REORDER_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [
  ...WEIGHTS,
  ['reverse', 6], ['reverseTwice', 3], ['sortN', 5], ['sortNDesc', 4], ['sortLabel', 4], ['sortSorted', 3], ['sortMarks', 3],
  ['reverseMarks', 3], ['sortThrows', 2],
]

function genStep(rng: Rng, reorder = false): StepSpec {
  // some steps are empty on purpose, some are large (a big step followed by a small one is the lazy mode's hard case)
  const r = rng.int(10)
  const n = r === 0 ? 0 : r < 3 ? rng.range(8, 20) : rng.range(1, 4)
  const weights = reorder ? REORDER_WEIGHTS : WEIGHTS
  const ops: Op[] = Array.from({ length: n }, () => ({ k: rng.weighted(weights), a: rng.int(1000000), b: rng.int(1000000), c: rng.int(1000000) }))
  return { ops, throwAfter: rng.bool(0.08) ? rng.int(n + 1) : null }
}

const mk = (c: any, a: number): any => c.create(Item, { label: `n${a % 9}`, n: a % 7 })
const allItems = (root: any): any[] => {
  const out = [...root.items.toArray(), ...root.spare.toArray(), ...Array.from(root.byKey.values())]
  if (root.slot !== null) out.push(root.slot)
  return out
}
const at = <T>(xs: T[], n: number): T | undefined => (xs.length === 0 ? undefined : xs[n % xs.length])

function applyOp(c: any, root: any, op: Op): void {
  const { a, b } = op
  const items = root.items
  const spare = root.spare
  switch (op.k) {
    case 'name': root.name = LABELS[a % LABELS.length]; break
    case 'label': { const it = at(allItems(root), a); if (it) it.label = LABELS[b % LABELS.length]; break }
    case 'push': items.push(mk(c, a)); break
    case 'pop': items.pop(); break
    case 'insert': items.insert(b % (items.length + 1), mk(c, a)); break
    case 'swap': if (items.length > 1) items.swap(a % items.length, b % items.length); break
    case 'move': if (items.length > 1) items.move(a % items.length, b % items.length); break
    case 'splice': if (items.length > 0) items.splice(a % items.length, 1); break
    case 'setNew': if (items.length > 0) items.set(a % items.length, mk(c, b)); break
    case 'toSpare': if (items.length > 0) spare.push(items.at(a % items.length)); break
    case 'fromSpare': if (spare.length > 0) items.push(spare.at(a % spare.length)); break
    case 'slot': root.slot = b % 3 === 0 ? null : items.length > 0 && b % 3 === 1 ? items.at(a % items.length) : mk(c, a); break
    case 'markPush': root.marks.push(LABELS[a % LABELS.length]); break
    case 'markSet': if (root.marks.length > 0) root.marks.set(a % root.marks.length, LABELS[b % LABELS.length]); break
    case 'markPop': root.marks.pop(); break
    case 'keySet': root.byKey.set(KEYS[a % KEYS.length], mk(c, b)); break
    case 'keyDelete': root.byKey.delete(KEYS[a % KEYS.length]); break
    case 'scoreSet': root.scores.set(KEYS[a % KEYS.length], b % 5); break
    case 'scoreDelete': root.scores.delete(KEYS[a % KEYS.length]); break
    case 'tagAdd': root.tags.add(LABELS[a % LABELS.length]); break
    case 'tagDelete': root.tags.delete(LABELS[a % LABELS.length]); break
    case 'favSet': { const it = at(allItems(root), a); if (it) root.fav = it; break }
    case 'favNull': root.fav = null; break
    case 'meta': root.meta = JSON.parse(JSON.stringify(META[a % META.length])); break
    case 'ctr': root.ctr.set(a % 4); break
    case 'sock': root.sock = { tag: a % 3 }; break
    case 'pushPop': items.push(mk(c, a)); items.pop(); break
    case 'swapTwice': if (items.length > 1) { items.swap(0, items.length - 1); items.swap(0, items.length - 1) } break
    case 'nestedOk': c.transaction(() => { root.name = LABELS[a % LABELS.length] }); break
    case 'nestedBad':
      try {
        c.transaction(() => { items.push(mk(c, a)); throw new Error('inner') })
      } catch {
        // caught: the push is undone and the root goes on (choice 58); A, B and C must still agree
      }
      break
    case 'invalid': root.name = undefined; break
    case 'clearItems': items.clear(); break
    case 'reverse': items.reverse(); break
    case 'reverseTwice': items.reverse(); items.reverse(); break
    case 'sortN': items.sort((x: any, y: any) => x.n - y.n); break
    case 'sortNDesc': items.sort((x: any, y: any) => y.n - x.n); break
    case 'sortLabel': items.sort((x: any, y: any) => (x.label < y.label ? -1 : x.label > y.label ? 1 : 0)); break
    case 'sortSorted': items.sort((x: any, y: any) => x.n - y.n); items.sort((x: any, y: any) => x.n - y.n); break
    case 'sortMarks': root.marks.sort((x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0)); break
    case 'reverseMarks': root.marks.reverse(); break
    case 'sortThrows':
      // a comparator that throws leaves the list as it was and does not doom the step
      try {
        let calls = 0
        items.sort((x: any, y: any) => { if (++calls > 1 + (a % 3)) throw new Error('cmp'); return x.n - y.n })
      } catch {
        // swallowed
      }
      break
    case 'bulk':
      for (let i = 0; i < 12; i++) { items.push(mk(c, a + i)); root.byKey.set(`b${i}`, mk(c, b + i)); root.scores.set(`b${i}`, i) }
      break
  }
}

const outcomeOf = (e: unknown): string => (e instanceof CrafterError ? e.code : e instanceof Error ? `error:${e.message}` : 'unknown')

interface Rig {
  c: any
  wakes: string[]
  errors: string[]
  /** batches received by the subscriber (A: always; C: while subscribed) */
  got: any[]
}

function makeRig(inverse: boolean): Rig {
  const rig: Rig = { c: null, wakes: [], errors: [], got: [] }
  const c: any = createContainer(Hub, { input: hubInput(), origin: 'o', inverse, onError: (e: unknown) => rig.errors.push(outcomeOf(e)) })
  rig.c = c
  const root = c.root
  c.autorun(() => rig.wakes.push(`name:${root.name}`))
  c.autorun(() => rig.wakes.push(`items:${root.items.toArray().map((x: any) => idOf(x)).join(',')}`))
  c.autorun(() => rig.wakes.push(`sizes:${root.spare.length}/${root.byKey.size}/${root.tags.size}`))
  c.autorun(() => rig.wakes.push(`all:${JSON.stringify(c.getSnapshot())}`))
  const fav = c.computed(() => (root.fav === null ? '-' : root.fav.label))
  c.autorun(() => rig.wakes.push(`fav:${fav.get()}`))
  c.autorun(() => rig.wakes.push(`ctr:${root.ctr.n}`))
  return rig
}

function runStep(rig: Rig, spec: StepSpec): string {
  try {
    rig.c.transaction((root: any) => {
      spec.ops.forEach((op, i) => {
        if (spec.throwAfter === i) throw new Error('boom')
        applyOp(rig.c, root, op)
      })
      if (spec.throwAfter !== null && spec.throwAfter >= spec.ops.length) throw new Error('boom')
    })
    return 'ok'
  } catch (e) {
    return outcomeOf(e)
  }
}

interface Seen {
  outcome: string
  batchId: number
  hydration: string
  snapshot: string
  wakes: string[]
  errors: string[]
}

const seenOf = (rig: Rig, outcome: string, wakesFrom: number): Seen => ({
  outcome,
  batchId: rig.c.batchId,
  hydration: `${rig.c.getHydration().batch}|${fingerprint(rig.c.getHydration().state)}`,
  snapshot: JSON.stringify(rig.c.getSnapshot()),
  wakes: rig.wakes.slice(wakesFrom),
  errors: rig.errors.slice(),
})

/** A short excerpt around the first character where two prints differ. */
function firstDifference(x: string, y: string): string {
  let i = 0
  while (i < x.length && i < y.length && x[i] === y[i]) i++
  return `\n  replica   ...${x.slice(Math.max(0, i - 80), i + 80)}\n  container ...${y.slice(Math.max(0, i - 80), i + 80)}`
}

const num_ =(name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num_('CRAFTER_PARITY_SEEDS', 150)
const STEPS = num_('CRAFTER_PARITY_STEPS', 40)
const START = num_('CRAFTER_PARITY_START', 1)

interface Stats {
  steps: number; batches: number; refused: number; wakes: number; lateSteps: number; subscriptions: number
  /** `reorder` patches in the delivered batches (choice 52): the reference applier and the replicas replay them */
  reorders: number
  /** batches that the reference applier or the replica could not replay: a defect of the emission, not of the parity */
  replay: string[]
}

function runSeed(seed: number, stats: Stats, reorder = false): string | null {
  const rng = new Rng(seed)
  const toggles = new Rng((seed ^ 0x9e3779b9) >>> 0)
  const inverse = seed % 2 === 0
  const steps = Array.from({ length: STEPS }, () => genStep(rng, reorder))
  const A = makeRig(inverse)
  const B = makeRig(inverse)
  const C = makeRig(inverse)
  A.c.subscribe((x: any) => A.got.push(x))

  const sub: { off: (() => void) | null; replica: any; broken: string | null } = { off: null, replica: null, broken: null }
  const subscribeC = (): void => {
    sub.off = C.c.subscribe((x: any) => {
      C.got.push(x)
      try {
        sub.replica.applyBatch(JSON.parse(JSON.stringify(x)))
      } catch (e: any) {
        sub.broken = `${e && e.code}: ${e && e.message}`
      }
    })
    sub.replica = createContainer(Hub, { hydration: JSON.parse(JSON.stringify(C.c.getHydration())), origin: 'r' })
    stats.subscriptions++
  }

  const resync = (): void => {
    if (sub.off) sub.off()
    sub.broken = null
    subscribeC()
  }

  let prev: any = JSON.parse(JSON.stringify(B.c.getHydration().state))
  for (let si = 0; si < steps.length; si++) {
    const at =`seed ${seed}, step ${si}`
    // C toggles its subscription between steps
    if (toggles.int(100) < 25) {
      if (sub.off) { sub.off(); sub.off = null; sub.replica = null } else subscribeC()
    }
    const wa = A.wakes.length
    const wb = B.wakes.length
    const wc = C.wakes.length
    const na = A.got.length
    const nc = C.got.length
    const before = A.c.batchId
    const oa = runStep(A, steps[si])
    const ob = runStep(B, steps[si])
    const oc = runStep(C, steps[si])
    const sa = seenOf(A, oa, wa)
    const sb = seenOf(B, ob, wb)
    const sc = seenOf(C, oc, wc)
    try {
      expect(sb).toEqual(sa)
      expect(sc).toEqual(sa)
    } catch (e: any) {
      return `${at}: a container without a subscriber (B) or with a coming and going one (C) differs from A\n${e.message}`
    }
    stats.steps++
    stats.wakes += sa.wakes.length
    if (oa !== 'ok') stats.refused++

    // the number: advances by one exactly when a batch is delivered to the reference subscriber
    const delivered = A.got.length - na
    if (delivered > 1) return `${at}: ${delivered} batches for one step`
    if (delivered === 1) {
      stats.batches++
      const batch = A.got[A.got.length - 1]
      stats.reorders += batch.patches.filter((p: any) => p.op === 'reorder').length
      if (batch.id !== before + 1 || A.c.batchId !== batch.id) return `${at}: batch id ${batch.id}, number before ${before}, number after ${A.c.batchId}`
      if (oa !== 'ok') return `${at}: a refused step (${oa}) emitted a batch`
      if (batch.origin !== 'o') return `${at}: origin ${batch.origin}`
      if (inverse && !Array.isArray(batch.inverse)) return `${at}: no inverse`
      if (!inverse && batch.inverse !== undefined) return `${at}: an inverse that was not asked for`
    } else if (A.c.batchId !== before) {
      return `${at}: the number moved from ${before} to ${A.c.batchId} without a batch for the subscriber`
    }

    // C: same batch as A while subscribed, nothing while not, and the replica follows
    const replica = sub.replica
    if (sub.off) {
      stats.lateSteps++
      if (C.got.length - nc !== delivered) return `${at}: C received ${C.got.length - nc} batch(es), A ${delivered}`
      if (delivered === 1 && JSON.stringify(C.got[C.got.length - 1]) !== JSON.stringify(A.got[A.got.length - 1])) {
        return `${at}: C and A received different batches\nA: ${JSON.stringify(A.got[A.got.length - 1])}\nC: ${JSON.stringify(C.got[C.got.length - 1])}`
      }
      if (sub.broken !== null) {
        stats.replay.push(`${at}: the replica of C refused a batch (${sub.broken})`)
        resync()
      } else if (replica.batchId !== C.c.batchId) {
        return `${at}: replica number ${replica.batchId}, container ${C.c.batchId}`
      } else if (fingerprint(replica.getHydration().state) !== fingerprint(C.c.getHydration().state)) {
        stats.replay.push(`${at}: the replica of C differs from C${firstDifference(fingerprint(replica.getHydration().state), fingerprint(C.c.getHydration().state))}`)
        resync()
      }
    } else if (C.got.length !== nc) {
      return `${at}: C got a batch with no subscriber`
    }

    // when a batch was delivered, it replays on the state before and its inverse gives that state back
    // (B has the same state as A, and no subscriber)
    const afterWire = JSON.parse(JSON.stringify(B.c.getHydration().state))
    if (delivered === 1) {
      const batch = A.got[A.got.length - 1]
      try {
        const replayed = fingerprint(applyPatches(prev, JSON.parse(JSON.stringify(batch.patches))))
        if (replayed !== fingerprint(afterWire)) {
          stats.replay.push(`${at}: the batch does not replay on the previous state${firstDifference(replayed, fingerprint(afterWire))}\npatches: ${JSON.stringify(batch.patches)}`)
        } else if (inverse && fingerprint(applyPatches(afterWire, JSON.parse(JSON.stringify(batch.inverse)))) !== fingerprint(prev)) {
          stats.replay.push(`${at}: the inverse does not give the previous state back`)
        }
      } catch (e: any) {
        stats.replay.push(`${at}: the reference applier refuses the batch: ${e.message}`)
      }
    } else if (fingerprint(afterWire) !== fingerprint(prev)) {
      return `${at}: the state changed with no batch`
    }
    prev = afterWire
  }
  // a last late subscription on B: its next step is delivered with the right number
  const last = B.c.batchId
  const got: any[] = []
  B.c.subscribe((x: any) => got.push(x))
  B.c.transaction((root: any) => { root.name = `end${seed}` })
  if (got.length !== 1 || got[0].id !== last + 1) return `seed ${seed}: the final late subscriber got ${JSON.stringify(got.map(x => x.id))}, expected [${last + 1}]`
  return null
}

/** One run of all the seeds, shared by the tests below. */
const memos: { [mode: string]: { stats: Stats; failure: string | null } } = {}
function runAll(reorder = false): { stats: Stats; failure: string | null } {
  const mode = reorder ? 'reorder' : 'base'
  if (memos[mode]) return memos[mode]
  const stats: Stats = { steps: 0, batches: 0, refused: 0, wakes: 0, lateSteps: 0, subscriptions: 0, reorders: 0, replay: [] }
  let failure: string | null = null
  for (let seed = START; seed < START + SEEDS && failure === null; seed++) {
    const f = runSeed(seed, stats, reorder)
    if (f !== null) failure = `PARITY FAILURE${reorder ? ' (reorder variant)' : ''} (rerun with CRAFTER_PARITY_START=${seed} CRAFTER_PARITY_SEEDS=1)\n${f}`
  }
  memos[mode] = { stats, failure }
  return memos[mode]
}

describe('parity with reverse and sort: with and without a subscriber', () => {
  it(`${SEEDS} seed(s) of ${STEPS} steps with reverse and sort drawn: same outcome, number, state, wake-ups and errors for the three containers`, () => {
    const { stats, failure } = runAll(true)
    if (failure !== null) throw new Error(failure)
    if (SEEDS >= 20) {
      const detail = JSON.stringify(stats)
      expect({ what: 'batches', ok: stats.batches >= stats.steps * 0.25, detail }).toEqual({ what: 'batches', ok: true, detail })
      expect({ what: 'wakes', ok: stats.wakes > stats.steps, detail }).toEqual({ what: 'wakes', ok: true, detail })
      expect({ what: 'late', ok: stats.lateSteps > stats.steps * 0.2 && stats.subscriptions > SEEDS, detail }).toEqual({ what: 'late', ok: true, detail })
      // reverse and sort of lists of four elements or more are `reorder` patches (choice 52): the run must have seen some
      expect({ what: 'reorders', ok: stats.reorders > 0, detail }).toEqual({ what: 'reorders', ok: true, detail })
    }
  })

  it('with reverse and sort drawn, every delivered batch replays on the previous state, its inverse gives it back, and the replica follows', () => {
    const { stats } = runAll(true)
    expect(stats.replay.slice(0, 3)).toEqual([])
  })
})

describe('parity: with and without a subscriber', () => {
  /**
   * Known defect of the emission on the core at the time of writing (not a parity problem: the container with a
   * subscriber alone is wrong): some batches do not replay on the previous state, e.g. CRAFTER_PARITY_START=66
   * CRAFTER_PARITY_SEEDS=1, step 20 (items taken out into another list and put back at the end of the first, with a
   * new item between). The test is unconditional: it is red until the emission of the core is fixed.
   */
  it(`KNOWN CORE DEFECT (seed 66, step 20): every delivered batch replays on the previous state, its inverse gives it back, and the replica of a late subscriber follows`, () => {
    const { stats } = runAll()
    expect(stats.replay.slice(0, 3)).toEqual([])
  })

  it(`${SEEDS} seed(s) of ${STEPS} steps: same outcome, number, state, wake-ups and errors; late and leaving subscribers get the right batches`, () => {
    const { stats, failure } = runAll()
    if (failure !== null) throw new Error(failure)
    // the run must have exercised something: batches, refusals, wake-ups, late subscribers
    if (SEEDS >= 20) {
      const detail = JSON.stringify(stats)
      expect({ what: 'batches', ok: stats.batches >= stats.steps * 0.25, detail }).toEqual({ what: 'batches', ok: true, detail })
      expect({ what: 'refused', ok: stats.refused > 0 && stats.refused < stats.steps * 0.5, detail }).toEqual({ what: 'refused', ok: true, detail })
      expect({ what: 'wakes', ok: stats.wakes > stats.steps, detail }).toEqual({ what: 'wakes', ok: true, detail })
      expect({ what: 'late', ok: stats.lateSteps > stats.steps * 0.2 && stats.subscriptions > SEEDS, detail }).toEqual({ what: 'late', ok: true, detail })
    }
  })
})
