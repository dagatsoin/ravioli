/**
 * Random replay of forks (spec/API.md, choice 71 as lot 2 reads it; test 62; EP2, EP6, EP9, EP13, EP14, EP16, EP17,
 * EP19). The cases of the generator are run unchanged; between two steps of the executor (`api.betweenSteps`, see
 * tools/exec.ts) the primary is sometimes forked, to the wire state of an earlier pair, to an Input without ids or to the
 * state it has, on a number below, equal and above. The executor's replica is fed the fork batch; a second replica is
 * made from the hydration taken in the middle of the run and fed every batch after it. The hook is called once more after
 * the last step. Oracles:
 *  - every existing oracle of `runCase` holds;
 *  - the fork batch is { id: k, epoch: e + 1, forkFrom: k, base: (e, s) }, it replays on the state of before and its
 *    inverse gives that state back (EP9); and the checks `runCase` makes on the batch of a step, made here on the fork
 *    batch (origin, form of a reorder, user snapshots, identities on both containers), the wake counts of the executor's
 *    autoruns apart, which are not reachable from the hook;
 *  - after each batch, both replicas have the hydration of the primary, pair and `forkFrom` included;
 *  - the pairs the primary's listener receives only grow and are consecutive inside an epoch (EP2);
 *  - after every step and every fork, no id is held by two live nodes: none was minted that a live node has (EP19, EP20).
 * The run fails when no fork removed a node, none kept one, or none landed above its number.
 * Written before the code: red until `fork` exists.
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import * as crafter from '../../src'
import { applyPatches, fingerprint, toUserSnapshot } from './tools/applier'
import { collect, runCase, scanWire } from './tools/exec'
import { genCase } from './tools/ops'
import { Rng } from './tools/rng'

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const SEEDS = num('CRAFTER_SEEDS', 100)
const STEPS = num('CRAFTER_STEPS', 40)
const START = num('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

interface Totals { forks: number; removed: number; kept: number; above: number; late: number }

/** A wire state with no `$id` (an Input), or `undefined` when a reference would then dangle. */
function withoutIds(wire: any): any {
  if (JSON.stringify(wire).includes('"$ref"')) return undefined
  const strip = (v: any): any => {
    if (Array.isArray(v)) return v.map(strip)
    if (v === null || typeof v !== 'object') return v
    if (Array.isArray(v.$list)) return v.$list.map((x: any) => strip(x.value))
    const out: any = {}
    for (const k of Object.keys(v)) if (k !== '$id') out[k] = strip(v[k])
    return out
  }
  return strip(wire)
}

const idsOfWire = (wire: any): string[] => {
  const ids: string[] = []
  scanWire(wire, ids, [], [])
  return ids
}

/** The hydration of `other` against the one of `primary`: pair, forkFrom and state. */
function differs(primary: any, other: any): string | undefined {
  const a = copy(primary.getHydration())
  const b = copy(other.getHydration())
  if (a.batch !== b.batch || a.epoch !== b.epoch || a.forkFrom !== b.forkFrom) {
    return `pairs differ: ${JSON.stringify([a.batch, a.epoch, a.forkFrom])} against ${JSON.stringify([b.batch, b.epoch, b.forkFrom])}`
  }
  if (fingerprint(a.state) !== fingerprint(b.state)) return 'the states differ'
  return undefined
}

/** id to instance of the live tree of a container. */
const tableOf = (schema: any, c: any): Map<string, any> =>
  new Map(collect(schema, c.root).models.map(m => [crafter.idOf(m.inst), m.inst] as [string, any]))

/** An id that stays names the same instance (RC7); the instance of an id that left is dead. */
function identities(before: Map<string, any>, after: Map<string, any>): string | undefined {
  for (const [id, inst] of before) {
    if (after.has(id)) {
      if (after.get(id) !== inst) return `the instance of id ${id} was replaced`
    } else if (crafter.isAlive(inst)) return `id ${id} left the tree but its instance is still alive`
  }
  return undefined
}

function apiFor(seed: number, schema: any, stepCount: number, totals: Totals): any {
  let primary: any
  let type: any
  let late: any
  let saved: any[] = []
  let batches: any[] = []
  let problems: string[] = []
  let previous: [number, number] = [0, 0]

  const listen = (b: any): void => {
    try {
      const at: [number, number] = [b.epoch ?? 0, b.id]
      if (at[0] === previous[0]) {
        if (at[1] !== previous[1] + 1) problems.push(`not consecutive inside an epoch: ${previous} then ${at} (EP2)`)
      } else if (at[0] < previous[0] || b.forkFrom !== b.id) {
        problems.push(`a new epoch must grow and start with a fork batch: ${previous} then ${at}`)
      }
      previous = at
      batches.push(b)
      if (late !== undefined) {
        late.applyBatch(copy(b))
        const d = differs(primary, late)
        if (d !== undefined) problems.push(`the replica made mid-run: ${d}`)
      }
    } catch (e: any) {
      problems.push(`the listener threw: ${e && e.stack ? e.stack : e}`)
    }
  }

  return {
    ...crafter,
    createContainer: (t: any, options: any) => {
      if (options !== undefined && options.origin === 'p') type = t
      return (crafter as any).createContainer(t, options)
    },
    betweenSteps: (p: any, replica: any, si: number, end?: boolean): string | undefined => {
      if (p !== primary) {
        primary = p
        late = undefined
        saved = []
        batches = []
        problems = []
        previous = [p.epoch, p.batchId]
        p.subscribe(listen)
      }
      if (problems.length > 0) return problems.join('; ')
      const gap = differs(p, replica)
      if (gap !== undefined) return `the replica: ${gap}`
      if (late !== undefined) {
        const d = differs(p, late)
        if (d !== undefined) return `the replica made mid-run: ${d}`
      }
      const held = idsOfWire(p.getHydration().state)
      if (new Set(held).size !== held.length) return 'an id is held by two live nodes (EP19, EP20)'
      if (end === true) return undefined
      saved.push(copy(p.getHydration().state))
      if (si === Math.floor(stepCount / 2)) {
        late = (crafter as any).createContainer(type, { hydration: copy(p.getHydration()), origin: 's' })
        totals.late++
      }
      const rng = new Rng(seed * 1009 + si)
      if (!rng.bool(0.25)) return undefined

      const before = copy(p.getHydration())
      const e: number = p.epoch
      const s: number = p.batchId
      const kind = rng.int(3)
      let entry: any
      if (kind === 0) entry = saved[rng.int(saved.length)]
      else if (kind === 1) entry = withoutIds(saved[rng.int(saved.length)])
      const where = rng.int(3)
      const step = where === 0 && s > 0 ? rng.int(s) : where === 2 ? s + 1 + rng.int(3) : s
      const n = batches.length
      const tableBefore = tableOf(schema, p)
      const replicaBefore = tableOf(schema, replica)
      try {
        p.fork(() => { if (entry !== undefined) p.reconcile(copy(entry)) }, { step })
      } catch (x: any) {
        return `the fork threw: ${x && x.stack ? x.stack : x}`
      }
      if (problems.length > 0) return problems.join('; ')
      if (batches.length !== n + 1) return `${batches.length - n} batches for one fork (EP9)`
      const b = batches[n]
      if (b.id !== step || b.epoch !== e + 1 || b.forkFrom !== step || !b.base || b.base.epoch !== e || b.base.id !== s) {
        return `a fork batch of (${e}, ${s}) to step ${step}: ${JSON.stringify({ id: b.id, epoch: b.epoch, forkFrom: b.forkFrom, base: b.base })}`
      }
      if (p.epoch !== e + 1 || p.batchId !== step || p.forkFrom !== step) return 'the fork did not land on (epoch + 1, step) (EP6)'
      const after = copy(p.getHydration())
      if (fingerprint(applyPatches(before.state, copy(b.patches))) !== fingerprint(after.state)) return 'the fork batch does not replay (EP9)'
      if (fingerprint(applyPatches(after.state, copy(b.inverse))) !== fingerprint(before.state)) return 'the inverse of the fork batch does not give the state of before (EP9)'
      try {
        replica.applyBatch(copy(b))
      } catch (x: any) {
        return `the replica refused the fork batch: ${x && x.message}`
      }
      const d = differs(p, replica)
      if (d !== undefined) return `the replica after the fork: ${d}`
      // the checks the executor makes on the batch of a step
      if (b.origin !== 'p') return `fork batch origin ${b.origin}`
      for (const x of b.patches.concat(b.inverse)) {
        if (x.op === 'reorder' && (!Array.isArray(x.order) || x.order.length < 3 || new Set(x.order).size !== x.order.length || Object.keys(x).sort().join() !== 'op,order,path')) {
          return `a malformed reorder in a fork batch: ${JSON.stringify(x)}`
        }
      }
      const user = fingerprint(toUserSnapshot(after.state))
      if (fingerprint(p.getSnapshot()) !== user) return 'the user snapshot differs from the wire form after a fork'
      if (fingerprint(replica.getSnapshot()) !== user) return 'the user snapshot of the replica differs after a fork'
      const mine = identities(tableBefore, tableOf(schema, p))
      if (mine !== undefined) return `on the primary: ${mine}`
      const theirs = identities(replicaBefore, tableOf(schema, replica))
      if (theirs !== undefined) return `on the replica: ${theirs}`

      const was = idsOfWire(before.state)
      const is = idsOfWire(after.state)
      if (new Set(is).size !== is.length) return 'an id is held by two live nodes (EP20)'
      totals.forks++
      if (was.some(id => !is.includes(id))) totals.removed++
      if (was.slice(1).some(id => is.includes(id))) totals.kept++
      if (step > s) totals.above++
      return undefined
    },
  }
}

describe('random replay of forks', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  for (const transactions of [false, true]) {
    it(`62 [EP2, EP9, EP14, EP17, EP19] ${seeds.length} seed(s) of ${STEPS} steps${transactions ? ' with nested transactions' : ''}: forks between the steps, a replica fed by the batches and one started mid-run`, () => {
      const totals: Totals = { forks: 0, removed: 0, kept: 0, above: 0, late: 0 }
      for (const seed of seeds) {
        const c = genCase(seed, STEPS, { transactions })
        const failure = runCase(c, apiFor(seed, c.schema, STEPS, totals))
        if (failure !== null) {
          throw new Error(`EPOCH FORK REPLAY FAILURE, seed ${seed} (rerun with CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS}): ${failure}`)
        }
      }
      // not vacuous
      expect(totals.forks).toBeGreaterThan(0)
      expect(totals.removed).toBeGreaterThan(0)
      expect(totals.kept).toBeGreaterThan(0)
      expect(totals.above).toBeGreaterThan(0)
      expect(totals.late).toBeGreaterThan(0)
    })
  }
})
